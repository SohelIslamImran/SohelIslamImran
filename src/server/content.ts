import type { QueryClient } from "@tanstack/query-core";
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

export const publishedContentQuery = {
	queryKey: ["portfolio", "published"] as const,
	queryFn: ({ signal }: { signal: AbortSignal }) => getPublishedFromServer({ signal }),
	staleTime: publicContentFreshnessMs,
	networkMode: "always" as const,
	retry: false,
};

export function getPublishedContent(queryClient: QueryClient): Promise<PortfolioContent> {
	const cached = queryClient.getQueryData<PortfolioContent>(publishedContentQuery.queryKey);
	if (cached && typeof navigator !== "undefined" && navigator.onLine === false) {
		return Promise.resolve(cached);
	}
	return queryClient.fetchQuery(publishedContentQuery);
}

/** Redirects must resolve the current destination without speculative reads. */
export async function getPublicProfileLink(id: string): Promise<ProfileLinkContent | undefined> {
	const content = await getPublishedFromServer();
	return content.profileLinks.find((link) => link.id === id);
}
