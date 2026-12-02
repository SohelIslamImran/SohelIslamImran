const offlinePage = "/offline";
const cacheName = "portfolio-offline-v2";
const publicPage = /^\/(?:(?:work(?:\/[^/]+)?|story|resume|links|field-notes)\/?)?$/u;

self.addEventListener("install", (event) => {
	event.waitUntil(
		(async () => {
			const response = await fetch(offlinePage, {
				cache: "reload",
				credentials: "omit",
				redirect: "error",
			});
			if (!response.ok || response.headers.get("X-Portfolio-Offline-Fallback") !== "1") {
				throw new Error("Offline fallback unavailable");
			}
			const cache = await caches.open(cacheName);
			await cache.put(offlinePage, response);
		})(),
	);
});

self.addEventListener("activate", (event) => {
	event.waitUntil(
		Promise.all([
			self.registration.navigationPreload?.enable().catch(() => {}),
			caches
				.keys()
				.then((keys) =>
					Promise.all(
						keys
							.filter((key) => key.startsWith("portfolio-offline-") && key !== cacheName)
							.map((key) => caches.delete(key)),
					),
				),
		]).then(() => self.clients.claim()),
	);
});

self.addEventListener("fetch", (event) => {
	const request = event.request;
	const url = new URL(request.url);
	if (
		request.method !== "GET" ||
		request.mode !== "navigate" ||
		url.origin !== self.location.origin ||
		!publicPage.test(url.pathname) ||
		url.hostname.startsWith("cms.")
	)
		return;

	event.respondWith(
		(async () => {
			try {
				return (await event.preloadResponse) ?? (await fetch(request));
			} catch {
				const cache = await caches.open(cacheName);
				const fallback = await cache.match(offlinePage);
				// Keep the requested URL in the address bar.
				return fallback
					? new Response(fallback.body, {
							status: 503,
							headers: {
								"Content-Type": "text/html; charset=utf-8",
								"Cache-Control": "no-store",
								"X-Robots-Tag": "noindex",
								"X-Content-Type-Options": "nosniff",
								"X-Frame-Options": "DENY",
								"Referrer-Policy": "no-referrer",
								"Content-Security-Policy":
									"default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; frame-ancestors 'none'",
							},
						})
					: Response.error();
			}
		})(),
	);
});
