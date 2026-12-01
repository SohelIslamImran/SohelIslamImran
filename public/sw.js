const offlinePage = "/offline.html";
const cacheName = "portfolio-offline-v1";
const publicPage = /^\/(?:work(?:\/[^/]+)?|story|resume|links|field-notes)?$/u;

self.addEventListener("install", (event) => {
	event.waitUntil(caches.open(cacheName).then((cache) => cache.add(offlinePage)));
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
			self.clients.claim(),
		]),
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
				return fallback
					? new Response(fallback.body, {
							status: 503,
							headers: {
								"Content-Type": "text/html; charset=utf-8",
								"Cache-Control": "no-store",
								"X-Robots-Tag": "noindex",
							},
						})
					: Response.error();
			}
		})(),
	);
});
