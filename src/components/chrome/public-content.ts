import { useEffect, useState } from "react";
import { useRouter, useRouterState } from "@tanstack/react-router";
import { publicContentRouteIds } from "../../server/content";
import type { PortfolioContent } from "../../types/content";

function isPortfolioContent(value: unknown): value is PortfolioContent {
	if (!value || typeof value !== "object") return false;
	const candidate = value as Partial<PortfolioContent>;
	return (
		typeof candidate.identity === "object" &&
		Array.isArray(candidate.projects) &&
		Array.isArray(candidate.profileLinks)
	);
}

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
	const { publishedContent } = router.options.context;
	useEffect(() => {
		if (!enabled) return;
		for (const match of router.state.matches) {
			if (publicContentRouteIds.has(match.routeId) && isPortfolioContent(match.loaderData)) {
				publishedContent.seed(match.loaderData, match.updatedAt);
				break;
			}
		}

		let disposed = false;
		let refreshing = false;
		const revalidate = () => {
			if (!navigator.onLine || refreshing) return;
			publishedContent.invalidate();
			if (document.visibilityState === "hidden") return;

			refreshing = true;
			void publishedContent
				.read({ keepStaleOnError: false })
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
			if (!publishedContent.isFresh()) revalidate();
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
	}, [enabled, publishedContent, router]);
}

export function usePublicContent(enabled: boolean): {
	content: PortfolioContent | null;
	status: "ready" | "loading" | "error" | "idle";
} {
	const routeContent = useRoutePublicContent();
	const { publishedContent } = useRouter().options.context;
	const [fetched, setFetched] = useState<PortfolioContent | null>(null);
	const [status, setStatus] = useState<"loading" | "error" | "idle">("idle");

	useEffect(() => {
		if (!enabled || routeContent) return;
		let cancelled = false;
		setStatus("loading");
		publishedContent.read().then(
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
	}, [enabled, publishedContent, routeContent]);

	const content = routeContent ?? fetched;
	return { content, status: content ? "ready" : status };
}
