import { appsOrigin } from "./apps-host";
export function appsHead(path: "/" | "/remac", title: string, description: string) {
	const href = appsOrigin + path;
	const icon = path === "/" ? "/favicon.svg" : "/shelf/remac.png";
	return {
		meta: [
			{ title },
			{ name: "description", content: description },
			{ property: "og:title", content: title },
			{ property: "og:description", content: description },
			{ property: "og:url", content: href },
			{ property: "og:image", content: appsOrigin + "/shelf/remac.png" },
			{ name: "theme-color", content: path === "/" ? "#a4ceff" : "#fffaf7" },
		],
		links: [
			{ rel: "canonical", href },
			{ rel: "icon", href: icon },
		],
	};
}
