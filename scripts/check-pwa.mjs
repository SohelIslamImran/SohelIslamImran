import { chromium, expect } from "playwright/test";

const url = new URL(process.env.PREVIEW_URL ?? "http://127.0.0.1:4173");
const browser = await chromium.launch();
try {
	const context = await browser.newContext({ reducedMotion: "reduce" });
	const page = await context.newPage();
	const publicQueries = [];
	page.on("request", (request) => {
		if (new URL(request.url()).pathname.startsWith("/_serverFn/"))
			publicQueries.push(request.url());
	});
	const response = await page.goto(new URL("/?analytics=off", url).href);
	expect(response.headers()["cache-control"]).toContain("s-maxage=30");
	await page.waitForFunction(() => navigator.serviceWorker.controller !== null);
	const manifest = await (await context.request.get(new URL("/site.webmanifest", url).href)).json();
	expect(manifest).toMatchObject({ id: "/", start_url: "/", scope: "/", display: "standalone" });

	const work = page.locator('[data-slot="nav-dock"] a[href^="/work"]').first();
	await work.focus();
	await work.press("Enter");
	await expect(page.locator('[data-page="work"]')).toBeVisible();
	expect(publicQueries).toHaveLength(0);

	await context.setOffline(true);
	await page.goto(new URL("/story", url).href);
	await expect(page.getByRole("heading", { name: "You’re offline" })).toBeVisible();
	const storedPaths = await page.evaluate(async () => {
		const names = (await caches.keys()).filter((name) => name.startsWith("portfolio-offline-"));
		return Promise.all(
			names.map(async (name) =>
				(await (await caches.open(name)).keys()).map((entry) => new URL(entry.url).pathname),
			),
		);
	});
	expect(storedPaths).toEqual([["/offline.html"]]);
	await context.setOffline(false);
	await page.getByRole("link", { name: "Retry on the home page" }).click();
	await expect(page.locator('[data-page="home"]')).toBeVisible();
} finally {
	await browser.close();
}
