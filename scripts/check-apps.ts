import { Miniflare } from "miniflare";
import { chromium } from "playwright";
import assert from "node:assert/strict";
import { apps } from "../src/content/apps";
import { appsOrigin } from "../src/lib/apps-host";
const base = ".cloudflare/output/v1/workers/default";
const modules: Record<string, { type: "esm"; contents: string }> = {};
for await (const path of new Bun.Glob("**/*.js").scan(base + "/bundle")) {
	modules[path] = { type: "esm", contents: await Bun.file(base + "/bundle/" + path).text() };
}
const worker = new Miniflare({
	workers: [
		{
			config: {
				name: "portfolio-apps-test",
				compatibilityDate: "2026-12-08",
				manifest: { mainModule: "index.js", modules },
			},
		},
	],
});
const browser = await chromium.launch();
try {
	const server = await worker.getWorker();
	for (const path of ["/", ...apps.map((app) => "/" + app.id)]) {
		const response = await server.fetch(appsOrigin + path);
		assert.equal(response.status, 200);
		const html = await response.text();
		assert(html.includes('rel="canonical" href="' + appsOrigin + path + '"'));
		assert(!html.includes('data-slot="app-frame"'));
		assert(html.includes(path === "/" ? 'href="/remac"' : 'id="faq"'));
		if (path !== "/") assert(html.includes('class="more-apps"'));
	}
	assert.equal((await server.fetch(appsOrigin + "/missing")).status, 404);
	const sitemap = await (await server.fetch(appsOrigin + "/sitemap.xml")).text();
	for (const app of apps) assert(sitemap.includes(appsOrigin + "/" + app.id));
	assert(
		(await (await server.fetch(appsOrigin + "/robots.txt")).text()).includes(
			appsOrigin + "/sitemap.xml",
		),
	);
	for (const [width, height] of [
		[1440, 920],
		[390, 844],
		[768, 1024],
		[320, 690],
	]) {
		const page = await browser.newPage({
			viewport: { width, height },
			reducedMotion: "reduce",
			hasTouch: width < 800,
		});
		page.setDefaultTimeout(3500);
		const errors: string[] = [];
		page.on("pageerror", (error) => errors.push(String(error)));
		page.on("console", (entry) => {
			if (entry.type() === "error") errors.push(entry.text());
		});
		await page.route("**/*", async (route) => {
			const url = new URL(route.request().url());
			if (url.origin !== appsOrigin) {
				errors.push(url.origin);
				return route.abort();
			}
			const file = Bun.file(base + "/assets" + url.pathname);
			if (url.pathname !== "/" && (await file.exists()))
				return route.fulfill({
					body: Buffer.from(await file.arrayBuffer()),
					contentType: file.type,
				});
			const result = await server.fetch(url.href);
			return route.fulfill({
				status: result.status,
				headers: Object.fromEntries(result.headers),
				body: await result.text(),
			});
		});
		await page.goto(appsOrigin + "/", { waitUntil: "networkidle" });
		assert.deepEqual(errors, []);
		assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
		await page.locator('[data-app="sdm"]').click();
		await page.locator("#sdm").waitFor({ state: "visible" });
		await page.keyboard.press("ArrowRight");
		await page.locator("#gphotos").waitFor({ state: "visible" });
		await page.locator('[data-app="remac"]').click();
		await page.getByText("Explore Remac", { exact: true }).click();
		await page.waitForURL("**/remac");
		const pad = page.locator(".pad");
		await pad.click();
		assert.deepEqual(await page.locator("[data-count]").allTextContents(), ["1", "1"]);
		const b = await pad.boundingBox();
		assert(b);
		await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
		await page.mouse.down();
		await page.mouse.move(b.x + b.width * 0.85, b.y + b.height * 0.65, { steps: 10 });
		await page.mouse.up();
		assert.deepEqual(await page.locator("[data-count]").allTextContents(), ["1", "1"]);
		assert(
			await page
				.locator(".demo")
				.evaluate((node) => parseFloat(getComputedStyle(node).getPropertyValue("--x")) > 40),
		);
		const press = async (name: string) => page.getByRole("button", { name, exact: true }).click();
		await page.getByRole("button", { name: /Play 15s tour/u }).click();
		await page.getByRole("button", { name: /Stop tour/u }).waitFor();
		await press("Keyboard");
		await page.getByRole("button", { name: /Play 15s tour/u }).waitFor();
		await page.getByRole("textbox").fill("Design review");
		assert.deepEqual(await page.locator(".live-text").allTextContents(), [
			"Design review",
			"Design review",
		]);
		await press("Slides");
		await press("Next →");
		assert.equal(await page.getByText("The last light", { exact: true }).count(), 2);
		await press("Spaces");
		await press("Terminal");
		assert.equal(await page.locator('[data-scene="Terminal"]').count(), 2);
		const gallery = page.locator(".gesture-gallery img");
		assert.match((await gallery.getAttribute("src")) ?? "", /pad\.jpg$/u);
		await press("Play animation");
		for (const [label, file] of [
			["Drag", "drag"],
			["Zoom", "zoom"],
			["Keys", "modes"],
			["Point", "pad"],
		] as const) {
			await press(label);
			await gallery.evaluate(async (image: HTMLImageElement) => image.decode());
			assert((await gallery.getAttribute("src"))?.endsWith(file + ".gif"));
		}
		await press("Pause animation");
		assert.match((await gallery.getAttribute("src")) ?? "", /pad\.jpg$/u);
		await press("Next slide");
		assert.match(await page.getByLabel("Slide", { exact: true }).innerText(), /02/);
		assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
		await page.locator('.more-apps a[href="/sdm"]').click();
		await page.waitForURL("**/sdm");
		await press("Disk image");
		await page.locator(".relay-versions button").first().click();
		await page.getByRole("button", { name: "Leave the app", exact: true }).click();
		await page.getByText("You left. SDM keeps going.").waitFor();
		await page.getByText("It finished while you were away.").waitFor({ timeout: 12000 });
		await press("Open SDM");
		await page.getByText("Verified · saved to Library").waitFor();
		await page.goto(appsOrigin + "/gphotos", { waitUntil: "networkidle" });
		await page.getByRole("button", { name: "Merge into one timeline", exact: true }).click();
		assert.equal(await page.locator(".merge-stage[data-merged] .tile[data-hidden]").count(), 5);
		await press("Export a photo");
		await press("Save a temporary file");
		await page.getByText("1 backed up · 1 skipped").waitFor({ timeout: 6000 });
		await page.goto(appsOrigin + "/rizq", { waitUntil: "networkidle" });
		await press("Coffee 4.50");
		assert.equal(await page.locator(".moon-readout b").innerText(), "415.50");
		await page.locator(".moon-day input").fill("30");
		assert.equal(await page.locator(".moon-readout b").innerText(), "345.50");
		await press("Remove Coffee");
		assert.equal(await page.locator(".moon-readout b").innerText(), "350.00");
		assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
		await page.goto(appsOrigin + "/remac", { waitUntil: "networkidle" });
		await page.reload({ waitUntil: "networkidle" });
		await page.getByText("All apps", { exact: true }).click();
		await page.waitForURL(appsOrigin + "/");
		assert.deepEqual(errors, []);
		await page.close();
		console.log(width, "passed");
	}
} finally {
	await browser.close();
	await worker.dispose();
}
