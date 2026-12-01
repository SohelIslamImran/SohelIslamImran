import type { PortfolioContent, ProfileLinkContent } from "../types/content";
import { getPublishedContent as getPublishedFromServer } from "./cms.functions";

export const publicContentFreshnessMs = 30_000;
export const publicContentRouteIds: ReadonlySet<string> = new Set([
	"/",
	"/work",
	"/work_/$slug",
	"/story",
	"/resume",
	"/links",
	"/field-notes",
]);

let browserContent: { expires: number; promise: Promise<PortfolioContent> } | undefined;

export function seedPublishedContent(content: PortfolioContent) {
	browserContent ??= {
		expires: Date.now() + publicContentFreshnessMs,
		promise: Promise.resolve(content),
	};
}

export function isPublishedContentFresh() {
	return browserContent !== undefined && browserContent.expires > Date.now();
}

export function clearPublishedContent() {
	browserContent = undefined;
}

/** Public content crosses the typed server-function boundary; draft content never does. */
export async function getPublishedContent(): Promise<PortfolioContent> {
	if (typeof window === "undefined") return getPublishedFromServer();
	if (browserContent && browserContent.expires > Date.now()) return browserContent.promise;
	const promise = getPublishedFromServer().catch((error: unknown) => {
		if (browserContent?.promise === promise) browserContent = undefined;
		throw error;
	});
	browserContent = { expires: Date.now() + publicContentFreshnessMs, promise };
	return promise;
}

export async function getPublicProfileLink(id: string): Promise<ProfileLinkContent | undefined> {
	const content = await getPublishedContent();
	return content.profileLinks.find((link) => link.id === id);
}
