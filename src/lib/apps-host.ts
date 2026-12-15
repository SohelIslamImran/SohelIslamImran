import { cmsHostRewrite } from "./cms-host";

export const appsOrigin = "https://apps.sohelislamimran.com";
export const APPS_ROUTE_PREFIX = "/apps";
const appsHost = new URL(appsOrigin).hostname;
const passthrough = /^\/(?:assets\/|shelf\/|images\/|icons\/|favicon|robots\.txt$|sitemap\.xml$)/u;

export function isAppsHost(host: string) {
	return host === appsHost || host === "apps.localhost";
}

export function appsPath(path: string) {
	return path === APPS_ROUTE_PREFIX || path.startsWith(APPS_ROUTE_PREFIX + "/");
}

export function toInternalAppsPath(path: string) {
	if (appsPath(path) || passthrough.test(path)) return path;
	return path === "/" ? APPS_ROUTE_PREFIX : APPS_ROUTE_PREFIX + path;
}

export function toPublicAppsPath(path: string) {
	if (!appsPath(path)) return path;
	return path.slice(APPS_ROUTE_PREFIX.length) || "/";
}

function withPath(url: URL, path: string) {
	if (path === url.pathname) return undefined;
	const next = new URL(url);
	next.pathname = path;
	return next;
}

export const siteRewrite = {
	input: ({ url }: { url: URL }) =>
		isAppsHost(url.hostname)
			? withPath(url, toInternalAppsPath(url.pathname))
			: cmsHostRewrite.input({ url }),
	output: ({ url }: { url: URL }) =>
		isAppsHost(url.hostname)
			? withPath(url, toPublicAppsPath(url.pathname))
			: cmsHostRewrite.output({ url }),
};
