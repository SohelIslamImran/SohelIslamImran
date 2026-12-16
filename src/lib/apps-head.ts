import { appById, type AppId } from "../content/apps";
import { appsOrigin } from "./apps-host";

const catalog = {
	path: "/",
	title: "Apps by Sohel Islam Imran",
	description: "Explore personal apps for iPhone, iPad and Mac by Sohel Islam Imran.",
	theme: "#a4ceff",
	icon: "/favicon.svg",
	image: "/shelf/remac.png",
};

function page(id?: AppId) {
	if (!id) return catalog;
	const app = appById(id);
	const icon = "/shelf/" + id + ".png";
	return { ...app, path: "/" + id, icon, image: icon };
}

export function appsHead(id?: AppId) {
	const { path, title, description, theme, icon, image } = page(id);
	const href = appsOrigin + path;
	return {
		meta: [
			{ title },
			{ name: "description", content: description },
			{ property: "og:title", content: title },
			{ property: "og:description", content: description },
			{ property: "og:url", content: href },
			{ property: "og:image", content: appsOrigin + image },
			{ name: "theme-color", content: theme },
		],
		links: [
			{ rel: "canonical", href },
			{ rel: "icon", href: icon },
		],
	};
}
