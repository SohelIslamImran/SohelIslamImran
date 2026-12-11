import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { promisify } from "node:util";
import { brotliCompress, constants } from "node:zlib";
import { chromium, expect } from "playwright/test";

const origin = process.env.PREVIEW_URL ?? "http://127.0.0.1:4173";
const directory = process.env.CLIENT_DIST ?? ".cloudflare/output/v1/workers/default/assets";
const baseline = process.env.PERF_BASELINE === "1";
const smoke = process.argv.includes("--smoke");
const runs = smoke ? 1 : Number(process.env.PERF_RUNS ?? 5);
// Targets remain the default for new routes. Existing over-target routes use
// the measured payload plus 1%, rounded up to the next decimal kilobyte.
// This baseline includes complete utility CSS and offline-capable shared controls.
const target = { js: 150_000, routeJs: 50_000, css: 20_000 };
// Motion 15 split its layout features into more chunks (gestures, MeasureLayout,
// drag): the routes that use them were measured again after that upgrade.
const budgets = {
	"/": { js: 298_000, routeJs: 96_000, css: 44_000 },
	"/work": { js: 266_000, routeJs: 67_000, css: 37_000 },
	"/work/kuno": { js: 266_000, routeJs: 67_000, css: 39_000 },
	"/story": { js: 255_000, routeJs: 55_000, css: 36_000 },
	// Same raw bytes as /links; content hashes alone move its brotli size by ~100 B.
	"/resume": { js: 257_000, routeJs: 59_000, css: 38_000 },
	"/links": { js: 257_000, routeJs: 59_000, css: 38_000 },
	"/field-notes": { js: 244_000, routeJs: target.routeJs, css: 36_000 },
};
const manifest =
	baseline || smoke
		? null
		: JSON.parse(await readFile(join(directory, ".vite/manifest.json"), "utf8"));
const entry = manifest && Object.values(manifest).find((asset) => asset.isEntry);
if (manifest && !entry) throw new Error("Client manifest has no entry");

const shared = new Set();
function include(asset, files) {
	if (!asset || files.has(asset.file)) return;
	files.add(asset.file);
	for (const css of asset.css ?? []) files.add(css);
	for (const key of asset.imports ?? []) include(manifest[key], files);
}
if (entry) include(entry, shared);
// LazyMotion requests these on every root mount, even when fonts finish first.
const rootMotion = new Set();
include(manifest?.["src/components/motion/features.ts"], rootMotion);
// Wisp loads on purpose once the page has hydrated (`components/wisp/Wisp.tsx`),
// so it starts inside the window measured here. Its code has its own budget,
// apart from what the page itself needs. Only what nothing else loads counts as
// Wisp's: a chunk it shares with a page's lazy code stays that page's.
const isWisp = (key) => /^src\/(components|lib)\/wisp\//u.test(key);
const wispReach = new Set();
const otherReach = new Set(shared);
for (const [key, asset] of Object.entries(manifest ?? {})) {
	if (asset.isDynamicEntry) include(asset, isWisp(key) ? wispReach : otherReach);
}
const wispCode = new Set([...wispReach].filter((file) => !otherReach.has(file)));
/** Wisp's companion (what a page fetches to show it), measured from the build itself. */
const wispBudget = 76_000;

const brotliSizes = new Map();
const assets = new Map(Object.values(manifest ?? {}).map((asset) => [asset.file, asset]));

function assetPath(url) {
	const parsed = new URL(url, origin);
	return parsed.origin === origin && /\.(js|css)$/u.test(parsed.pathname)
		? parsed.pathname.slice(1)
		: null;
}

const compress = promisify(brotliCompress);
const brotliOptions = { params: { [constants.BROTLI_PARAM_QUALITY]: 11 } };

function assetBytes(file) {
	if (!brotliSizes.has(file)) {
		brotliSizes.set(
			file,
			readFile(join(directory, file))
				.then((data) => compress(data, brotliOptions))
				.then((data) => data.length),
		);
	}
	return brotliSizes.get(file);
}

async function bytes(files) {
	const assets = await Promise.all([...files].map(async (file) => [file, await assetBytes(file)]));
	const totals = { js: 0, routeJs: 0, css: 0 };
	for (const [file, size] of assets) {
		if (file.endsWith(".css")) totals.css += size;
		else {
			totals.js += size;
			if (!shared.has(file)) totals.routeJs += size;
		}
	}
	return totals;
}

if (manifest) {
	// What showing Wisp costs on any page: the companion and everything it imports
	// that the app's entry doesn't already bring.
	const companion = new Set();
	include(manifest["src/components/wisp/WispCompanion.tsx"], companion);
	for (const file of shared) companion.delete(file);
	const size = await bytes(companion);
	console.log("wisp companion", { js: size.js, css: size.css });
	if (!companion.size || size.js + size.css > wispBudget) {
		console.error(`Wisp's companion exceeded its budget (limit: ${wispBudget})`);
		process.exitCode = 1;
	}
}

const browser = await chromium.launch();
try {
	const paths = (
		process.env.PERF_PATHS ?? "/,/work,/work/kuno,/story,/resume,/links,/field-notes"
	).split(",");
	const samples = [];
	async function checkRoute(route) {
		for (let run = 0; run < (route === "/" ? runs : 1); run++) {
			const context = await browser.newContext({
				viewport: { width: 1280, height: 800 },
				reducedMotion: process.env.PERF_REDUCED_MOTION === "1" ? "reduce" : "no-preference",
			});
			const trace = !smoke && process.env.PERF_TRACE && route === "/" && run === 0;
			if (trace) await context.tracing.start({ screenshots: true, snapshots: true });
			const page = await context.newPage();
			if (!smoke && route === "/") {
				const cdp = await context.newCDPSession(page);
				await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });
			}
			const files = new Set();
			const errors = [];
			page.on("pageerror", (error) => errors.push(error.message));
			page.on("request", (request) => {
				const file = assetPath(request.url());
				if (file) files.add(file);
			});
			await page.addInitScript(() => {
				localStorage.setItem("portfolio.analytics.off", "1");
				window.perfSample = { lcp: 0, input: [] };
				new PerformanceObserver((list) => {
					window.perfSample.lcp = list.getEntries().at(-1).startTime;
				}).observe({ type: "largest-contentful-paint", buffered: true });
				new PerformanceObserver((list) => {
					for (const event of list.getEntries()) {
						if (event.name === "keydown" && event.interactionId && window.perfSample.typing) {
							window.perfSample.input.push(event.duration);
						}
					}
				}).observe({ type: "event", buffered: true, durationThreshold: 16 });
			});
			const response = await page.goto(new URL(route, origin).href);
			if (response?.status() !== 200) throw new Error(`Failed to load ${route}`);
			await expect(page.locator("main h1").first()).toBeVisible();
			if (smoke && route === "/") {
				await expect(page.locator('[data-slot="home-hero"] > .grid')).toHaveCSS(
					"grid-template-columns",
					/^\d+(?:\.\d+)?px \d+(?:\.\d+)?px$/u,
				);
			}
			await page.evaluate(() => document.fonts.ready.then(() => undefined));
			if (!baseline)
				await expect(page.locator("html")).toHaveAttribute("data-portfolio-search-ready", "");
			const startupRequests = new Set(files);
			if (trace) await context.tracing.stop({ path: process.env.PERF_TRACE });
			const input = page.getByPlaceholder("Find a page, project, or action…");
			const search = page.getByRole("button", { name: /^Search(?: |$)/u });
			if (baseline) {
				const deadline = Date.now() + 10_000;
				while (!(await input.isVisible()) && Date.now() < deadline) {
					if ((await search.getAttribute("aria-expanded")) === "false") await search.click();
					await page.waitForTimeout(50);
				}
			} else {
				await search.click();
			}
			await expect(input).toBeVisible();
			const usable = await page.evaluate(() => performance.now());
			if (!smoke && run === 0) {
				const html = await response.text();
				const inline = [...html.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style>/giu)]
					.map((match) => match[1])
					.join("\n");
				for (const tag of html.matchAll(/<(?:link|script)\b[^>]*>/giu)) {
					const url = /\b(?:href|src)="([^"]+)"/iu.exec(tag[0])?.[1];
					const file = url && assetPath(url);
					if (file) startupRequests.add(file);
				}
				const startupFiles = new Set([...startupRequests, ...rootMotion]);
				for (const file of startupRequests) {
					const closure = new Set();
					include(assets.get(file), closure);
					for (const dependency of closure) startupFiles.add(dependency);
				}
				// What the page's own HTML and entry need is the page's, even if Wisp uses it too.
				const pageFiles = new Set([...shared, ...rootMotion]);
				for (const tag of html.matchAll(/<(?:link|script)\b[^>]*>/giu)) {
					const url = /\b(?:href|src)="([^"]+)"/iu.exec(tag[0])?.[1];
					const file = url && assetPath(url);
					if (file) include(assets.get(file) ?? { file }, pageFiles);
				}
				const wispFiles = new Set(
					[...startupFiles].filter((file) => wispCode.has(file) && !pageFiles.has(file)),
				);
				for (const file of wispFiles) startupFiles.delete(file);
				const size = await bytes(startupFiles);
				const wisp = await bytes(wispFiles);
				if (wispFiles.size) console.log(route, "wisp", { js: wisp.js, css: wisp.css });
				if (wisp.js + wisp.css > wispBudget) {
					console.error(`Wisp's code exceeded its budget on ${route} (limit: ${wispBudget})`);
					process.exitCode = 1;
				}
				if (inline) size.css += (await compress(inline, brotliOptions)).length;
				console.log(
					route,
					baseline ? { ...size, routeJs: null } : size,
					`(${startupRequests.size} browser/HTML assets)`,
				);
				const budget = budgets[route] ?? target;
				if (
					!baseline &&
					(size.js > budget.js || size.routeJs > budget.routeJs || size.css > budget.css)
				) {
					console.error(
						`Asset budgets exceeded on ${route} (limits: ${budget.js} JS, ${budget.routeJs} route JS, ${budget.css} CSS)`,
					);
					process.exitCode = 1;
				}
			}
			if (route === "/") {
				await page.evaluate(() => {
					window.perfSample.typing = true;
				});
				await input.pressSequentially("expo", { delay: 35 });
				await expect(
					page
						.getByRole("dialog")
						.getByRole("option", { name: /expo-in-app-updates/i })
						.first(),
				).toBeVisible();
				await page.waitForTimeout(100);
				await page.evaluate(() => {
					window.perfSample.typing = false;
				});
				await page.keyboard.press("Escape");
				await page.keyboard.press("Escape");
				await expect(input).toBeHidden();
				const work = page.locator('[data-slot="nav-dock"] a[href^="/work"]').first();
				await work.hover();
				await page.waitForTimeout(350);
				await work.click();
				await expect(page.locator('[data-page="work"]')).toBeVisible();
				await page.goBack();
				await expect(page.locator('[data-page="home"]')).toBeVisible();
				await work.hover();
				await page.waitForTimeout(350);
				await work.evaluate((link) =>
					link.addEventListener(
						"click",
						() => {
							const started = performance.now();
							const measureFrame = (time) => {
								const route = document.querySelector('[data-page="work"]');
								if (
									!route?.getClientRects().length ||
									getComputedStyle(route).visibility !== "visible"
								) {
									requestAnimationFrame(measureFrame);
									return;
								}
								window.perfSample.navigation = time - started;
							};
							requestAnimationFrame(measureFrame);
						},
						{ capture: true, once: true },
					),
				);
				await work.click();
				await expect(page.locator('[data-page="work"]')).toBeVisible();
				await page.waitForFunction(() => Number.isFinite(window.perfSample.navigation));
				const metrics = await page.evaluate(() => window.perfSample);
				samples.push({
					usable: Math.round(usable),
					lcp: Math.round(metrics.lcp),
					input: Math.max(0, ...metrics.input),
					navigation: Math.round(metrics.navigation),
				});
			}
			if (smoke && route === "/field-notes") {
				await page.setViewportSize({ width: 375, height: 800 });
				await expect
					.poll(() => page.evaluate(() => document.documentElement.scrollWidth - innerWidth))
					.toBe(0);
			}
			if (errors.length) throw new Error(errors.join("\n"));
			await context.close();
			if (smoke) console.log(`Browser smoke passed: ${route}`);
		}
	}
	// Keep the throttled Home replay isolated from the other browser contexts.
	if (paths.includes("/")) await checkRoute("/");
	const secondary = paths.filter((path) => path !== "/");
	for (let index = 0; index < secondary.length; index += 2) {
		const results = await Promise.allSettled(secondary.slice(index, index + 2).map(checkRoute));
		for (const result of results) {
			if (result.status === "rejected") {
				console.error(result.reason);
				process.exitCode = 1;
			}
		}
	}
	if (!smoke && samples.length === 1) {
		console.log("Single sample (ms)", samples[0]);
	} else if (!smoke && samples.length > 1) {
		console.log("Samples (ms)", samples);
		console.log(
			"p75 (ms)",
			Object.fromEntries(
				Object.keys(samples[0]).map((key) => [
					key,
					samples.map((sample) => sample[key]).sort((a, b) => a - b)[
						Math.ceil(samples.length * 0.75) - 1
					],
				]),
			),
		);
	}
} finally {
	await browser.close();
}
