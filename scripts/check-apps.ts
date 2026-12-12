import { chromium } from "playwright";
import { appSite } from "../src/server/apps/catalog.server";
import assert from "node:assert/strict";
const browser = await chromium.launch({ headless: true });
try {
	for (const [width, height] of [
		[1440, 920],
		[390, 844],
		[768, 1024],
		[320, 690],
	]) {
		const p = await browser.newPage({ viewport: { width, height }, reducedMotion: "reduce" });
		const errors: string[] = [];
		p.on("pageerror", (err) => errors.push(String(err)));
		await p.route("**/*", async (route) => {
			const url = new URL(route.request().url());
			if (url.pathname === "/" || url.pathname === "/remac") {
				const response = appSite(url, "GET");
				return route.fulfill({
					status: response.status,
					body: await response.text(),
					contentType: "text/html",
				});
			}
			const file = Bun.file("public" + url.pathname);
			if (await file.exists())
				return route.fulfill({
					body: Buffer.from(await file.arrayBuffer()),
					contentType: file.type,
				});
			errors.push(url.pathname);
			return route.abort();
		});
		await p.goto("https://apps.sohelislamimran.com/");
		assert(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
		await p.getByText("SDM", { exact: true }).click();
		assert(await p.locator("#sdm").isVisible());
		await p.keyboard.press("ArrowRight");
		assert(await p.locator("#gphotos").isVisible());
		await p.locator('[data-app="remac"]').click();
		await p.getByText("Explore Remac", { exact: true }).click();
		await p.waitForURL("**/remac");
		assert(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
		const pad = p.locator(".pad");
		await pad.click();
		assert.deepEqual(await p.locator("[data-count]").allTextContents(), ["1", "1"]);
		await p.keyboard.press("ArrowRight");
		const b = await pad.boundingBox();
		assert(b);
		await p.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
		await p.mouse.down();
		await p.mouse.move(b.x + b.width * 0.85, b.y + b.height * 0.65, { steps: 10 });
		await p.mouse.up();
		assert.deepEqual(await p.locator("[data-count]").allTextContents(), ["1", "1"]);
		const pos = await p
			.locator(".desktop")
			.evaluateAll((nodes) =>
				nodes.map((n) => (n instanceof HTMLElement ? n.style.getPropertyValue("--x") : "")),
			);
		assert(pos[0] && pos[0] === pos[1] && parseFloat(pos[0]) > 40);
		assert.deepEqual(errors, []);
		console.log(width, "passed");
		await p.close();
	}
} finally {
	await browser.close();
}
