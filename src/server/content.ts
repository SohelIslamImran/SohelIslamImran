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

/** One published snapshot shared by the public loaders of a single router. */
export function createPublishedContentCache() {
	let snapshot: { content: PortfolioContent; updatedAt: number } | undefined;
	let pending: Promise<PortfolioContent> | undefined;
	let invalidated = false;

	function isFresh() {
		return !invalidated && !!snapshot && Date.now() - snapshot.updatedAt < publicContentFreshnessMs;
	}

	return {
		isFresh,
		seed(content: PortfolioContent, updatedAt: number) {
			snapshot ??= { content, updatedAt };
		},
		invalidate() {
			invalidated = true;
			pending = undefined;
		},
		read({ keepStaleOnError = true } = {}): Promise<PortfolioContent> {
			if (snapshot && (isFresh() || globalThis.navigator?.onLine === false)) {
				return Promise.resolve(snapshot.content);
			}
			if (!pending) {
				const request: Promise<PortfolioContent> = getPublishedFromServer()
					.then((content) => {
						if (pending === request) {
							snapshot = { content, updatedAt: Date.now() };
							invalidated = false;
						}
						return content;
					})
					.finally(() => {
						if (pending === request) pending = undefined;
					});
				pending = request;
			}
			const stale = snapshot?.content;
			// Warm navigation can reload a match in the background. Keep its
			// published data available when that refresh fails.
			return keepStaleOnError && stale ? pending.catch(() => stale) : pending;
		},
	};
}

/** Redirects must resolve the current destination without speculative reads. */
export async function getPublicProfileLink(id: string): Promise<ProfileLinkContent | undefined> {
	const content = await getPublishedFromServer();
	return content.profileLinks.find((link) => link.id === id);
}
