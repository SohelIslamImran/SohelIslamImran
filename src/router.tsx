import "./lib/zod-config";
import { createRouter } from "@tanstack/react-router";
import { siteRewrite } from "./lib/apps-host";
import { routeTree } from "./routeTree.gen";
import { createPublishedContentCache } from "./server/content";

export function getRouter() {
	return createRouter({
		routeTree,
		context: { publishedContent: createPublishedContentCache() },
		defaultPreload: "intent",
		defaultPreloadDelay: 50,
		defaultPreloadStaleTime: 0,
		scrollRestoration: true,
		scrollRestorationBehavior: "instant",
		defaultViewTransition: false,
		rewrite: siteRewrite,
	});
}

export type AppRouter = ReturnType<typeof getRouter>;

declare module "@tanstack/react-router" {
	interface Register {
		router: AppRouter;
	}
}
