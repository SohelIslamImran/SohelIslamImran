import { createStartHandler, defaultStreamHandler } from "@tanstack/react-start/server";
import { isCmsHostname, toPublicCmsPath } from "./lib/cms-host";
import { appsOrigin, appsPath, isAppsHost, toPublicAppsPath } from "./lib/apps-host";
import { maintainAnalytics } from "./server/analytics.server";
import { pruneUsage } from "./server/wisp/budget.server";

const startFetch = createStartHandler(defaultStreamHandler);

const PUBLIC_HOST = "sohelislamimran.com";
const WWW_HOST = "www.sohelislamimran.com";
const CMS_HOST = "cms.sohelislamimran.com";
const publicDocumentPath = /^\/(?:work(?:\/[^/]+)?|story|resume|links|field-notes|me)?$/u;

const securityHeaders: Record<string, string> = {
	"Content-Security-Policy":
		"default-src 'self'; base-uri 'self'; object-src 'none'; frame-ancestors 'none'; form-action 'self'; img-src 'self' data: https:; media-src 'self' blob:; style-src 'self' 'unsafe-inline'; script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval' https://static.cloudflareinsights.com; frame-src 'none'; worker-src 'self'; connect-src 'self' https://cloudflareinsights.com; font-src 'self' data:",
	"Permissions-Policy": "camera=(), microphone=(), geolocation=(), payment=()",
	"Referrer-Policy": "strict-origin-when-cross-origin",
	"Strict-Transport-Security": "max-age=31536000; includeSubDomains",
	"X-Content-Type-Options": "nosniff",
	"X-Frame-Options": "DENY",
	"Cross-Origin-Opener-Policy": "same-origin",
	"Cross-Origin-Resource-Policy": "same-origin",
};

export async function scheduled(controller: ScheduledController, env: Env) {
	await Promise.all([
		maintainAnalytics(env.DB, controller.scheduledTime),
		pruneUsage(env.DB, controller.scheduledTime),
	]);
}

export default {
	scheduled,
	async fetch(request: Request, env: Env): Promise<Response> {
		const incoming = new URL(request.url);
		const host = incoming.hostname.toLowerCase();
		if (isAppsHost(host)) {
			if (!["HEAD", "GET"].includes(request.method))
				return withSecurityHeaders(
					new Response(null, { status: 405, headers: { Allow: "GET, HEAD" } }),
				);
			if (/.\/$/u.test(incoming.pathname))
				return withSecurityHeaders(
					Response.redirect(
						appsOrigin + incoming.pathname.replace(/\/+$/u, "") + incoming.search,
						308,
					),
				);
			if (
				appsPath(incoming.pathname) ||
				/^\/(?:api|cms|_serverFn|__tsr|resume|draft-media)(?:\/|$)/u.test(incoming.pathname)
			)
				return withSecurityHeaders(new Response(null, { status: 404 }));
			const page = await startFetch(
				request.method === "HEAD" ? new Request(request, { method: "GET" }) : request,
			);
			const response = withSecurityHeaders(page, { request });
			response.headers.set("Permissions-Policy", securityHeaders["Permissions-Policy"]);
			if (request.method === "HEAD") return new Response(null, response);
			return response;
		}
		if (appsPath(incoming.pathname))
			return withSecurityHeaders(
				Response.redirect(appsOrigin + toPublicAppsPath(incoming.pathname) + incoming.search, 308),
			);
		const appOrigin = env.APP_ORIGIN || `https://${PUBLIC_HOST}`;
		const cmsOrigin = env.CMS_ORIGIN || `https://${CMS_HOST}`;
		const publicHost = hostnameFromOrigin(appOrigin, PUBLIC_HOST);
		const cmsHost = hostnameFromOrigin(cmsOrigin, CMS_HOST);
		const wwwHost = publicHost === PUBLIC_HOST ? WWW_HOST : `www.${publicHost}`;
		const splitCmsHost = cmsHost !== publicHost;

		if (host === wwwHost) {
			return withSecurityHeaders(
				Response.redirect(`${appOrigin}${incoming.pathname}${incoming.search}`, 308),
			);
		}

		if (splitCmsHost && host === publicHost && isLegacyCmsPath(incoming.pathname)) {
			return withSecurityHeaders(
				Response.redirect(`${cmsOrigin}${publicCmsPath(incoming.pathname)}${incoming.search}`, 308),
			);
		}

		if (splitCmsHost && host === cmsHost) {
			if (/^\/cms(?:\/|$)/u.test(incoming.pathname)) {
				return withSecurityHeaders(
					Response.redirect(
						`${cmsOrigin}${toPublicCmsPath(incoming.pathname)}${incoming.search}`,
						308,
					),
					{ cms: true },
				);
			}
			if (incoming.pathname === "/robots.txt") {
				return withSecurityHeaders(
					new Response("User-agent: *\nDisallow: /\n", {
						headers: { "Content-Type": "text/plain; charset=utf-8" },
					}),
					{ cms: true },
				);
			}
		}

		const response = await startFetch(request);
		const cmsRequest = (splitCmsHost && host === cmsHost) || isCmsHostname(host);
		return withSecurityHeaders(response, { request, cms: cmsRequest });
	},
} satisfies ExportedHandler<Env>;

function hostnameFromOrigin(origin: string, fallback: string) {
	try {
		return new URL(origin).hostname.toLowerCase();
	} catch {
		return fallback;
	}
}

function isLegacyCmsPath(pathname: string): boolean {
	return /^\/cms(?:\/|$)/u.test(pathname) || /^\/resume\/edit(?:\/|$)/u.test(pathname);
}

function publicCmsPath(pathname: string): string {
	return pathname.startsWith("/resume/edit") ? "/" : toPublicCmsPath(pathname);
}

function withSecurityHeaders(
	response: Response,
	options?: { request?: Request; cms?: boolean },
): Response {
	const headers = new Headers(response.headers);
	for (const [name, value] of Object.entries(securityHeaders)) headers.set(name, value);

	const request = options?.request;
	const url = request ? new URL(request.url) : null;
	const privateRoute =
		options?.cms ||
		(url ? /^\/cms(?:\/|$)/u.test(url.pathname) : false) ||
		url?.pathname.startsWith("/links/") ||
		url?.pathname.startsWith("/resume/edit");
	const html = (response.headers.get("content-type") ?? "").includes("text/html");
	if (privateRoute) {
		headers.set("Cache-Control", "private, no-store");
		headers.set("X-Robots-Tag", "noindex, nofollow, noarchive");
		headers.set("Referrer-Policy", "no-referrer");
	} else if (request && html) {
		headers.set("Permissions-Policy", "camera=(), microphone=(self), geolocation=(), payment=()");
		headers.set("Cross-Origin-Embedder-Policy", "credentialless");
	}
	if (
		!privateRoute &&
		request &&
		url &&
		publicDocumentPath.test(url.pathname) &&
		!["Authorization", "Cookie", "Cf-Access-Jwt-Assertion"].some((header) =>
			request.headers.has(header),
		) &&
		(request.method === "GET" || request.method === "HEAD") &&
		response.ok &&
		html &&
		!response.headers.has("Set-Cookie") &&
		!response.headers.has("X-Robots-Tag") &&
		!response.headers.has("Cache-Control")
	) {
		headers.set("Cache-Control", "public, max-age=0, s-maxage=30, must-revalidate");
	}

	return new Response(response.body, {
		status: response.status,
		statusText: response.statusText,
		headers,
	});
}
