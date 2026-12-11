import { chromium, expect } from "playwright/test";

const url = new URL(process.env.PREVIEW_URL ?? "http://127.0.0.1:4173");
const browser = await chromium.launch();
try {
	const context = await browser.newContext({ reducedMotion: "reduce" });
	const page = await context.newPage();
	const offlineAsset = await page.goto(new URL("/offline", url).href);
	expect(offlineAsset?.headers()).toMatchObject({
		"cache-control": "no-cache",
		"x-robots-tag": "noindex",
	});
	await page.evaluate(async () => {
		await caches.open("portfolio-offline-v1");
		await caches.open("unrelated-cache");
	});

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
	expect(manifest.icons).toEqual(
		expect.arrayContaining([
			expect.objectContaining({ sizes: "192x192", type: "image/png", purpose: "any" }),
			expect.objectContaining({ sizes: "512x512", type: "image/png", purpose: "any" }),
			expect.objectContaining({ sizes: "512x512", type: "image/png", purpose: "maskable" }),
		]),
	);

	const work = page.locator('[data-slot="nav-dock"] a[href^="/work"]').first();
	await work.focus();
	await work.press("Enter");
	await expect(page.locator('[data-page="work"]')).toBeVisible();
	expect(publicQueries).toHaveLength(0);

	const failRefresh = (route) => route.fulfill({ status: 503, body: "Unavailable" });
	await page.route("**/_serverFn/**", failRefresh);
	const failedRefresh = page.waitForResponse(
		(response) => response.url().includes("/_serverFn/") && response.status() === 503,
	);
	await page.evaluate(() => window.dispatchEvent(new Event("online")));
	await failedRefresh;
	await page.evaluate(
		() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))),
	);
	await expect(page.locator('[data-page="work"]')).toBeVisible();
	const home = page.locator('[data-slot="nav-dock"] a[href="/"]').first();
	const failedWarmNavigation = page.waitForResponse(
		(response) => response.url().includes("/_serverFn/") && response.status() === 503,
	);
	await home.click();
	await failedWarmNavigation;
	await page.evaluate(
		() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))),
	);
	await expect(page.locator('[data-page="home"]')).toBeVisible();
	await page.unroute("**/_serverFn/**", failRefresh);
	const queriesAfterFailure = publicQueries.length;
	const recoveredRefresh = page.waitForResponse(
		(response) => response.url().includes("/_serverFn/") && response.ok(),
	);
	await page.evaluate(() =>
		window.dispatchEvent(new PageTransitionEvent("pageshow", { persisted: true })),
	);
	await recoveredRefresh;
	await work.click();
	await expect(page.locator('[data-page="work"]')).toBeVisible();
	expect(publicQueries).toHaveLength(queriesAfterFailure + 1);

	const onlineDocument = await page.goto(new URL("/story", url).href);
	expect(onlineDocument?.status()).toBe(200);
	expect(onlineDocument?.fromServiceWorker()).toBe(true);
	await expect(page.locator("html")).toHaveAttribute("data-portfolio-search-ready", "");

	await context.setOffline(true);
	// Shared chrome already loaded with the page remains usable offline.
	const appearance = page.getByRole("button", { name: /^Appearance:/u });
	const appearanceDialog = page.getByRole("dialog", { name: "Appearance" });
	await appearance.press("Enter");
	await expect(appearanceDialog).toBeVisible();
	await page.keyboard.press("Escape");
	await expect(appearanceDialog).toBeHidden();
	await expect(appearance).toBeFocused();
	const search = page.getByRole("button", { name: /^Search(?: |$)/u });
	await search.press("Enter");
	await expect(page.getByPlaceholder("Find a page, project, or action…")).toBeVisible();
	await page.keyboard.press("Escape");
	await expect(search).toBeFocused();
	await expect(page.locator('[data-page="story"]')).toBeVisible();
	const offlineUrl = new URL("/story/?ref=offline", url).href;
	const offlineDocument = await page.goto(offlineUrl);
	expect(offlineDocument?.status()).toBe(503);
	expect(offlineDocument?.headers()).toMatchObject({
		"cache-control": "no-store",
		"x-robots-tag": "noindex",
		"x-content-type-options": "nosniff",
		"x-frame-options": "DENY",
		"referrer-policy": "no-referrer",
		"content-security-policy": expect.stringContaining("frame-ancestors 'none'"),
	});
	await expect(page).toHaveURL(offlineUrl);
	await expect(page.getByRole("heading", { name: "You’re offline" })).toBeVisible();
	// Wisp's voice and ears keep their own versioned caches (a fast connection may
	// start the voice's download on arrival): those hold only Wisp's own assets,
	// never a page. The offline shell is checked apart from them.
	const storedPaths = await page.evaluate(async () => {
		return Promise.all(
			(await caches.keys()).map(async (name) => [
				name,
				(await (await caches.open(name)).keys()).map((entry) => new URL(entry.url).pathname),
			]),
		);
	});
	const wispCaches = storedPaths.filter(([name]) => name.startsWith("wisp-"));
	for (const [name, paths] of wispCaches) {
		expect(name).toMatch(/^wisp-(voice|ears)-[\w.-]+$/);
		expect(paths.filter((path) => !path.startsWith("/wisp-voice/"))).toEqual([]);
	}
	expect(Object.fromEntries(storedPaths.filter(([name]) => !name.startsWith("wisp-")))).toEqual({
		"portfolio-offline-v2": ["/offline"],
		"unrelated-cache": [],
	});
	const privatePage = await context.newPage();
	await expect(privatePage.goto(new URL("/draft-media/example", url).href)).rejects.toThrow(
		/net::ERR_/,
	);
	await privatePage.close();

	await context.setOffline(false);
	await page.getByRole("link", { name: "Retry on the home page" }).click();
	await expect(page.locator('[data-page="home"]')).toBeVisible();
	await expect(page.locator("html")).toHaveAttribute("data-portfolio-search-ready", "");
	await appearance.focus();
	await page.keyboard.down("Space");
	await expect(appearance).toBeFocused();
	await expect(appearance).toHaveAttribute("aria-expanded", "false");
	await page.keyboard.up("Space");
	await expect(appearanceDialog).toBeVisible();
	await page.keyboard.press("Escape");
	await expect(appearanceDialog).toBeHidden();
	await expect(appearance).toBeFocused();
} finally {
	await browser.close();
}
