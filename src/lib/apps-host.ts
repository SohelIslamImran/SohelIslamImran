import { cmsHostRewrite } from "./cms-host";

export const appsOrigin = "https://apps.sohelislamimran.com";
const appsHost = new URL(appsOrigin).hostname;
const prefix = "/apps";
export function isAppsHost(host: string) {
	return host === appsHost || host === "apps.localhost";
}
export function appsPath(path: string) {
	return path === prefix || path.startsWith(prefix + "/");
}
function changePath(url: URL, path: string) {
	const next = new URL(url);
	next.pathname = path;
	return next;
}
export const siteRewrite = {
	input: ({ url }: { url: URL }) => {
		if (!isAppsHost(url.hostname)) return cmsHostRewrite.input({ url });
		if (
			appsPath(url.pathname) ||
			/^\/(?:assets\/|shelf\/|images\/|icons\/|favicon|robots\.txt$|sitemap\.xml$)/u.test(
				url.pathname,
			)
		)
			return undefined;
		return changePath(url, url.pathname === "/" ? prefix : prefix + url.pathname);
	},
	output: ({ url }: { url: URL }) => {
		if (!isAppsHost(url.hostname)) return cmsHostRewrite.output({ url });
		if (appsPath(url.pathname)) return changePath(url, url.pathname.slice(prefix.length) || "/");
		return undefined;
	},
};
