import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { promisify } from "node:util";
import { brotliCompress, constants } from "node:zlib";
import { chromium, expect } from "playwright/test";

const origin = process.env.PREVIEW_URL ?? "http://127.0.0.1:4173";
const directory = process.env.CLIENT_DIST ?? "dist/client";
const baseline = process.env.PERF_BASELINE === "1";
const runs = Number(process.env.PERF_RUNS ?? 5);
const manifest = baseline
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
			const trace = process.env.PERF_TRACE && route === "/" && run === 0;
			if (trace) await context.tracing.start({ screenshots: true, snapshots: true });
			const page = await context.newPage();
			if (route === "/") {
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
			await page.evaluate(() => document.fonts.ready.then(() => undefined));
			if (!baseline)
				await expect(page.locator("html")).toHaveAttribute("data-portfolio-search-ready", "");
			const startupRequests = new Set(files);
			if (trace) await context.tracing.stop({ path: process.env.PERF_TRACE });
			const input = page.getByPlaceholder("Find a page, project, or action…");
			const search = page.getByRole("button", { name: "Search", exact: true });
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
			if (run === 0) {
				const size = await bytes(startupFiles);
				if (inline) size.css += (await compress(inline, brotliOptions)).length;
				console.log(
					route,
					baseline ? { ...size, routeJs: null } : size,
					`(${startupRequests.size} browser/HTML assets)`,
				);
				if (!baseline && (size.js > 150_000 || size.routeJs > 50_000 || size.css > 20_000)) {
					console.error(
						`Asset budgets exceeded on ${route} (limits: 150000 JS, 50000 route JS, 20000 CSS)`,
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
			if (errors.length) throw new Error(errors.join("\n"));
			await context.close();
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
	if (samples.length === 1) {
		console.log("Single sample (ms)", samples[0]);
	} else if (samples.length > 1) {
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
