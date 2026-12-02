import { useEffect, useState } from "react";
import { useRouter, useRouterState } from "@tanstack/react-router";
import {
	getPublishedContent,
	publicContentRouteIds,
	publishedContentQuery,
} from "../../server/content";
import type { PortfolioContent } from "../../types/content";

/**
 * Public routes whose loader returns published `PortfolioContent`. The chrome
 * reads loader data only from these ids, so owner-only data (the CMS loader
 * returns drafts) can never leak into the nav, footer, or command palette.
 */
function isPortfolioContent(value: unknown): value is PortfolioContent {
	if (!value || typeof value !== "object") return false;
	const candidate = value as Partial<PortfolioContent>;
	return (
		typeof candidate.identity === "object" &&
		Array.isArray(candidate.projects) &&
		Array.isArray(candidate.profileLinks)
	);
}

/**
 * Published content already loaded by the current public route, or null.
 * SSR-safe: server and client read the same dehydrated router state.
 */
export function useRoutePublicContent(): PortfolioContent | null {
	return useRouterState({
		select: (state) => {
			for (const match of state.matches) {
				if (publicContentRouteIds.has(match.routeId) && isPortfolioContent(match.loaderData)) {
					return match.loaderData;
				}
			}
			return null;
		},
	});
}

export function usePublishedContentLifecycle(enabled: boolean) {
	const router = useRouter();
	const { queryClient } = router.options.context;
	useEffect(() => {
		if (!enabled) return;
		for (const match of router.state.matches) {
			if (publicContentRouteIds.has(match.routeId) && isPortfolioContent(match.loaderData)) {
				if (!queryClient.getQueryState(publishedContentQuery.queryKey)) {
					queryClient.setQueryData(publishedContentQuery.queryKey, match.loaderData, {
						updatedAt: match.updatedAt,
					});
				}
				break;
			}
		}

		let disposed = false;
		let refreshing = false;
		const revalidate = () => {
			if (!navigator.onLine || refreshing) return;
			void queryClient.invalidateQueries({
				queryKey: publishedContentQuery.queryKey,
				exact: true,
				refetchType: "none",
			});
			if (document.visibilityState === "hidden") return;

			refreshing = true;
			// A rejected loader can replace the current match with an error page.
			// Fetch successfully before asking the router to adopt the new snapshot.
			void getPublishedContent(queryClient)
				.then(() => {
					if (!disposed)
						return router.invalidate({
							filter: (match) => publicContentRouteIds.has(match.routeId),
						});
				})
				.catch(() => {})
				.finally(() => {
					refreshing = false;
				});
		};
		const revalidateIfStale = () => {
			const state = queryClient.getQueryState(publishedContentQuery.queryKey);
			if (
				!state ||
				state.isInvalidated ||
				Date.now() - state.dataUpdatedAt >= publishedContentQuery.staleTime
			)
				revalidate();
		};
		const onPageShow = (event: PageTransitionEvent) => {
			if (event.persisted) revalidateIfStale();
		};

		window.addEventListener("online", revalidate);
		window.addEventListener("pageshow", onPageShow);
		document.addEventListener("visibilitychange", revalidateIfStale);
		return () => {
			disposed = true;
			window.removeEventListener("online", revalidate);
			window.removeEventListener("pageshow", onPageShow);
			document.removeEventListener("visibilitychange", revalidateIfStale);
		};
	}, [enabled, queryClient, router]);
}

/**
 * Route content when available; otherwise fetches lazily once `enabled` turns
 * true (e.g. the palette opens on a page without public content).
 */
export function usePublicContent(enabled: boolean): {
	content: PortfolioContent | null;
	status: "ready" | "loading" | "error" | "idle";
} {
	const routeContent = useRoutePublicContent();
	const { queryClient } = useRouter().options.context;
	const [fetched, setFetched] = useState<PortfolioContent | null>(null);
	const [status, setStatus] = useState<"loading" | "error" | "idle">("idle");

	useEffect(() => {
		if (!enabled || routeContent) return;
		let cancelled = false;
		setStatus("loading");
		getPublishedContent(queryClient).then(
			(content) => {
				if (cancelled) return;
				setFetched(content);
				setStatus("idle");
			},
			() => {
				if (!cancelled) setStatus("error");
			},
		);
		return () => {
			cancelled = true;
		};
	}, [enabled, queryClient, routeContent]);

	const content = routeContent ?? fetched;
	return { content, status: content ? "ready" : status };
}
