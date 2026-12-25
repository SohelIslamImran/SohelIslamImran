import geistLatin from "@fontsource-variable/geist/files/geist-latin-wght-normal.woff2?url";
import geistMonoLatin from "@fontsource-variable/geist-mono/files/geist-mono-latin-wght-normal.woff2?url";
import {
	lazy,
	Suspense,
	useEffect,
	useId,
	useLayoutEffect,
	useRef,
	useState,
	type ReactNode,
} from "react";
import {
	HeadContent,
	Link,
	Outlet,
	Scripts,
	createRootRouteWithContext,
	useRouter,
	useRouterState,
} from "@tanstack/react-router";
import { LazyMotion, MotionConfig } from "motion/react";
import { Wisp, wispBootScript, wispConfigScript } from "../components/wisp/Wisp";
import { Beacon } from "../components/analytics/Beacon";
import { railBootScript } from "../components/cms/shell/rail-preference";
import { accentBootScript, themeColors } from "../components/appearance";
import {
	CommandPaletteProvider,
	useCommandPalette,
} from "../components/chrome/CommandPaletteProvider";
import { NavDock } from "../components/chrome/NavDock";
import { RouteProgress } from "../components/chrome/RouteProgress";
import { registerPublicServiceWorker } from "../components/chrome/service-worker";
import { SiteFooter } from "../components/chrome/SiteFooter";
import { NotFoundPrompt } from "../components/chrome/NotFoundPrompt";
import { suggestDestinations } from "../components/chrome/lost-routes";
import {
	usePublicContent,
	usePublishedContentLifecycle,
} from "../components/chrome/public-content";
import { TraceStack, type TraceStackLayer } from "../components/chrome/StatusScene";
import { buttonVariants } from "../components/ui/button";
import { Kbd } from "../components/ui/portfolio";
import { hasPublicNotes } from "../lib/field-notes";
import { resolveCommittedRouteKey } from "../lib/route-focus";
import { cn } from "../lib/utils";
import type { createPublishedContentCache } from "../server/content";
import "../styles/tailwind.css";

const DevDataToggle = import.meta.env.DEV
	? lazy(() => import("../components/dev/DevDataToggle"))
	: null;

let hasHydratedRootRoute = false;

export const Route = createRootRouteWithContext<{
	publishedContent: ReturnType<typeof createPublishedContentCache>;
}>()({
	head: ({ matches }) =>
		matches.some((match) => match.routeId.startsWith("/apps"))
			? {
					meta: [
						{ charSet: "utf-8" },
						{
							name: "viewport",
							content: "width=device-width, initial-scale=1, viewport-fit=cover",
						},
						{ name: "color-scheme", content: "light" },
					],
					links: [
						{
							rel: "preload",
							as: "font",
							type: "font/woff2",
							href: geistLatin,
							crossOrigin: "anonymous" as const,
						},
					],
				}
			: {
					meta: [
						{ charSet: "utf-8" },
						{
							name: "viewport",
							content:
								"width=device-width, initial-scale=1, viewport-fit=cover, interactive-widget=resizes-content",
						},
						{ title: "Sohel Islam Imran" },
						{
							name: "description",
							content:
								"I'm Sohel, a lead full-stack engineer. I build B2B platforms and mobile apps end to end, from interface to release, secure at every layer.",
						},
						{ name: "application-name", content: "Sohel Islam Imran" },
						{ name: "apple-mobile-web-app-title", content: "Sohel" },
						{ name: "theme-color", content: themeColors.light },
						{ name: "color-scheme", content: "light dark" },
						{ name: "format-detection", content: "telephone=no" },
					],
					links: [
						{ rel: "icon", href: "/favicon.ico", sizes: "32x32" },
						{ rel: "icon", type: "image/svg+xml", href: "/favicon.svg" },
						{ rel: "apple-touch-icon", href: "/icons/apple-touch-icon.png" },
						...(!matches.some((match) => match.routeId.startsWith("/cms"))
							? [
									{ rel: "manifest", href: "/site.webmanifest" },
									...[geistLatin, geistMonoLatin].map((href) => ({
										rel: "preload",
										as: "font",
										type: "font/woff2",
										href,
										crossOrigin: "anonymous" as const,
									})),
								]
							: []),
						{
							rel: "alternate",
							type: "application/rss+xml",
							href: "/rss.xml",
							title: "Sohel Islam Imran — Writing",
						},
					],
				},
	notFoundComponent: NotFoundPage,
	errorComponent: RootErrorPage,
	component: RootComponent,
});

const loadMotionFeatures = () =>
	import("../components/motion/features").then((module) => module.default);

function RootComponent() {
	const committedMatchId = useRouterState({
		select: (state) => resolveCommittedRouteKey(state.matches, state.location.pathname),
	});
	const focusOnClientNavigation = hasHydratedRootRoute;
	const isResumeEditor = useRouterState({
		select: (state) => state.matches.some((match) => match.routeId === "/resume/edit"),
	});

	const isMeRoute = useRouterState({
		select: (state) => state.matches.some((match) => match.routeId === "/me"),
	});
	const isAppsRoute = useRouterState({
		select: (state) => state.matches.some((match) => match.routeId.startsWith("/apps")),
	});
	const isCmsRoute = useRouterState({
		select: (state) => state.matches.some((match) => match.routeId.startsWith("/cms")),
	});

	useEffect(() => {
		hasHydratedRootRoute = true;
	}, []);
	useRouteViewTransitions();
	usePublishedContentLifecycle(!isCmsRoute && !isAppsRoute);
	if (isAppsRoute)
		return (
			<RootDocument apps>
				<Outlet />
			</RootDocument>
		);

	if (isCmsRoute) {
		return (
			<MotionConfig reducedMotion="user">
				<LazyMotion features={loadMotionFeatures}>
					<RootDocument cms>
						<Outlet />
					</RootDocument>
				</LazyMotion>
			</MotionConfig>
		);
	}

	return (
		<MotionConfig reducedMotion="user">
			<LazyMotion features={loadMotionFeatures}>
				<RootDocument noWisp={isResumeEditor || isMeRoute}>
					<Beacon />
					<CommandPaletteProvider>
						<a
							data-slot="skip-link"
							className="fixed z-(--z-skip) min-h-11 -translate-y-[200%] rounded-full bg-foreground px-4 py-2.5 text-[13px] font-semibold text-background no-underline shadow-float transition-transform duration-200 ease-trace focus-visible:translate-y-0 focus-visible:transition-none"
							href="#main-content"
							aria-controls="main-content"
						>
							Skip to content
						</a>
						<RouteProgress />
						{!isMeRoute && <NavDock />}
						<div data-slot="app-frame" className="grid min-w-0 pt-(--dock-space-top)">
							<RouteOutlet
								key={committedMatchId}
								focusOnClientNavigation={focusOnClientNavigation}
							/>
						</div>
						{!isMeRoute && <SiteFooter />}
						{!isResumeEditor && !isMeRoute && <Wisp />}
						{DevDataToggle && (
							<Suspense>
								<DevDataToggle />
							</Suspense>
						)}
					</CommandPaletteProvider>
				</RootDocument>
			</LazyMotion>
		</MotionConfig>
	);
}

function useRouteViewTransitions() {
	const router = useRouter();
	useEffect(() => {
		const root = document.documentElement;
		const supported = typeof document.startViewTransition === "function";
		const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
		let clearTimer: number | undefined;
		let cmsTransition:
			{ view: ViewTransition; skipped: boolean; outgoing: HTMLElement | null } | undefined;
		const startRouterTransition = router.startViewTransition;
		const skipCmsTransition = () => {
			if (!cmsTransition) return;
			cmsTransition.skipped = true;
			cmsTransition.view.skipTransition();
		};
		const sectionSelector = '[data-slot="cms-section"]';
		const cmsOverlaySelector =
			'[data-slot="cms-mobile-drawer"], [data-slot="cms-command-bar"], [data-slot="cms-publish-dialog"], [data-slot="cms-conflict-dialog"], .cms-issues-popover, .appearance-pop';
		let navigateWithOverlay = false;
		const isCmsPath = (path?: string) => path === "/cms" || path?.startsWith("/cms/");
		const indexOf = (state: unknown) =>
			typeof (state as { __TSR_index?: unknown } | undefined)?.__TSR_index === "number"
				? (state as { __TSR_index: number }).__TSR_index
				: null;
		const direction = (fromState: unknown, toState: unknown) => {
			const from = indexOf(fromState);
			const to = indexOf(toState);
			return from !== null && to !== null && to < from ? "back" : "forward";
		};
		const onMotionChange = () => {
			if (reduced.matches) skipCmsTransition();
		};
		reduced.addEventListener("change", onMotionChange);

		router.startViewTransition = async (update) => {
			const from = router.stores.resolvedLocation.get();
			const to = router.latestLocation;
			if (!isCmsPath(from?.pathname) || !isCmsPath(to.pathname)) {
				return startRouterTransition(update);
			}
			const requested = router.shouldViewTransition ?? true;
			router.shouldViewTransition = undefined;
			if (reduced.matches || from?.pathname === to.pathname) {
				return update();
			}
			const outgoing = document.querySelector<HTMLElement>(sectionSelector);
			if (!requested || navigateWithOverlay || document.querySelector(cmsOverlaySelector)) {
				await update();
				if (router.stores.resolvedLocation.get()?.pathname === to.pathname) {
					const incoming = document.querySelector<HTMLElement>(sectionSelector);
					if (incoming && incoming !== outgoing) incoming.dataset.cmsFade = "";
				}
				return;
			}
			if (!supported) return update();
			const types =
				typeof requested === "object" &&
				window.CSS?.supports?.("selector(:active-view-transition-type(a))")
					? typeof requested.types === "function"
						? requested.types({
								fromLocation: from,
								toLocation: to,
								pathChanged: from?.pathname !== to.pathname,
								hrefChanged: from?.href !== to.href,
								hashChanged: from?.hash !== to.hash,
							})
						: requested.types
					: undefined;
			if (types === false) return update();

			root.dataset.routeVt = direction(from?.state, to.state);
			if (outgoing) outgoing.style.viewTransitionName = "cms-section-out";
			let entering: MutationObserver | undefined;
			const commit = async () => {
				await update();
				const incoming = document.querySelector<HTMLElement>(sectionSelector);
				if (!incoming || incoming === outgoing) return;
				const tag = (scope: Element) => {
					for (const element of scope.querySelectorAll<HTMLElement>(".cms-enter")) {
						element.dataset.cmsVtEnter = "";
					}
					if (scope instanceof HTMLElement && scope.classList.contains("cms-enter")) {
						scope.dataset.cmsVtEnter = "";
					}
				};
				tag(incoming);
				entering = new MutationObserver((records) => {
					for (const record of records) {
						for (const node of record.addedNodes) if (node instanceof Element) tag(node);
					}
				});
				entering.observe(incoming, { childList: true, subtree: true });
			};
			const view = document.startViewTransition(types ? { update: commit, types } : commit);
			const transition = { view, skipped: false, outgoing };
			cmsTransition = transition;
			const reportTransitionError = (error: unknown) => {
				if (
					error instanceof DOMException &&
					(error.name === "AbortError" ||
						(transition.skipped && error.name === "InvalidStateError"))
				) {
					return;
				}
				if (import.meta.env.DEV) console.error("CMS view transition failed", error);
			};
			void view.ready.catch(reportTransitionError);
			const finish = () => {
				entering?.disconnect();
				if (cmsTransition === transition || cmsTransition?.outgoing !== outgoing) {
					outgoing?.style.removeProperty("view-transition-name");
				}
				if (cmsTransition !== transition) return;
				cmsTransition = undefined;
				delete root.dataset.routeVt;
			};
			void view.finished.then(finish, (error: unknown) => {
				finish();
				reportTransitionError(error);
			});
			await view.updateCallbackDone;
		};
		const unsubscribeStart = router.subscribe("onBeforeNavigate", (event) => {
			if (isCmsPath(event.fromLocation?.pathname) && isCmsPath(event.toLocation.pathname)) {
				if (event.pathChanged) {
					navigateWithOverlay = document.querySelector(cmsOverlaySelector) !== null;
					skipCmsTransition();
					window.clearTimeout(clearTimer);
					if (!cmsTransition) delete root.dataset.routeVt;
				}
				return;
			}
			skipCmsTransition();
			cmsTransition = undefined;
			const animate = supported && !reduced.matches && event.pathChanged;
			router.options.defaultViewTransition = animate;
			window.clearTimeout(clearTimer);
			routeViewTransitionPending = animate;
			if (animate) {
				root.dataset.routeVt = direction(event.fromLocation?.state, event.toLocation.state);
			} else {
				delete root.dataset.routeVt;
			}
		});
		const unsubscribeEnd = router.subscribe("onResolved", (event) => {
			routeViewTransitionPending = false;
			if (isCmsPath(event.fromLocation?.pathname) && isCmsPath(event.toLocation.pathname)) {
				return;
			}
			window.clearTimeout(clearTimer);
			clearTimer = window.setTimeout(() => delete root.dataset.routeVt, 700);
		});
		return () => {
			skipCmsTransition();
			reduced.removeEventListener("change", onMotionChange);
			router.startViewTransition = startRouterTransition;
			unsubscribeStart();
			unsubscribeEnd();
			window.clearTimeout(clearTimer);
			delete root.dataset.routeVt;
			router.options.defaultViewTransition = false;
		};
	}, [router]);
}

let routeViewTransitionPending = false;

function RouteOutlet({ focusOnClientNavigation }: { focusOnClientNavigation: boolean }) {
	const routeRef = useRef<HTMLDivElement>(null);
	const [animateIn] = useState(() => focusOnClientNavigation && !routeViewTransitionPending);
	useLayoutEffect(() => {
		if (!focusOnClientNavigation) return;
		routeRef.current
			?.querySelector<HTMLElement>("main#main-content")
			?.focus({ preventScroll: true });
	}, [focusOnClientNavigation]);
	return (
		<div
			ref={routeRef}
			data-slot="route-outlet"
			className="col-start-1 row-start-1 min-w-0"
			data-route-enter={animateIn || undefined}
		>
			<Outlet />
		</div>
	);
}

function RootDocument({
	children,
	apps,
	cms,
	noWisp,
}: Readonly<{ children: ReactNode; apps?: boolean; cms?: boolean; noWisp?: boolean }>) {
	const wisp = !apps && !cms && !noWisp;
	useEffect(() => {
		if (!cms && !apps) return registerPublicServiceWorker();
	}, [cms, apps]);
	return (
		<html lang="en" suppressHydrationWarning>
			<head>
				{wisp && <script dangerouslySetInnerHTML={{ __html: wispConfigScript }} />}
				<HeadContent />
				{!apps && <script dangerouslySetInnerHTML={{ __html: accentBootScript }} />}
				{cms && <script dangerouslySetInnerHTML={{ __html: railBootScript }} />}
				{wisp && <script dangerouslySetInnerHTML={{ __html: wispBootScript }} />}
			</head>
			<body className="bg-background font-sans text-foreground">
				{children}
				<Scripts />
			</body>
		</html>
	);
}

function useFocusOnMount<T extends HTMLElement>() {
	const ref = useRef<T>(null);
	useLayoutEffect(() => {
		if (hasHydratedRootRoute) ref.current?.focus({ preventScroll: true });
	}, []);
	return ref;
}

interface TraceLogLine {
	mark: string;
	layer: string;
	text: string;
	tone?: "ok" | "error" | "accent";
}

function StatusPage({
	documentTitle,
	eyebrow,
	title,
	body,
	layers,
	lostAt,
	pausedAt,
	log,
	rerouting = false,
	children,
	aside,
	prompt,
}: {
	documentTitle: string;
	eyebrow: string;
	title: string;
	body: string;
	layers: readonly TraceStackLayer[];
	lostAt?: number;
	pausedAt?: number;
	log: readonly TraceLogLine[];
	rerouting?: boolean;
	children: ReactNode;
	aside?: ReactNode;
	prompt?: ReactNode;
}) {
	const mainRef = useFocusOnMount<HTMLElement>();
	const titleId = useId();
	const pathname = useRouterState({ select: (state) => state.location.pathname });
	return (
		<>
			<title>{documentTitle}</title>
			<meta name="robots" content="noindex, nofollow" />
			<main
				ref={mainRef}
				id="main-content"
				tabIndex={-1}
				aria-labelledby={titleId}
				data-slot="page-shell"
				data-page="status"
				className="shell grid min-h-[calc(100svh-var(--dock-space-top)-var(--dock-space-bottom))] content-center items-center gap-x-[clamp(32px,6vw,96px)] gap-y-6 py-[clamp(40px,8vw,112px)] md:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)]"
			>
				<div className="min-w-0">
					<p className="mono-label m-0 mb-5 text-primary-text">{eyebrow}</p>
					<h1 id={titleId} className="m-0 max-w-[14ch] text-display text-balance">
						{title}
					</h1>
					<p className="mt-6 mb-0 max-w-[46ch] text-lead text-muted-foreground">{body}</p>
					<div className="mt-9 flex w-full min-w-0 flex-wrap gap-3">{children}</div>
					{aside}
				</div>
				<div className="min-w-0 overflow-x-clip">
					<TraceStack
						layers={layers}
						lostAt={lostAt}
						pausedAt={pausedAt}
						rerouting={rerouting}
						open={rerouting}
						className="trace-stack--status h-[220px] w-full sm:h-[260px] md:h-[400px]"
					/>
					<div
						data-slot="status-trace-log"
						className="mx-auto mt-2 w-full max-w-[400px] rounded-inner border border-line bg-surface-solid px-4 py-3.5 font-mono text-[12px] leading-[1.7] shadow-raised"
					>
						<p className="m-0 truncate text-foreground">
							<span className="text-primary-text">GET</span> {pathname}
						</p>
						{log.map((line) => (
							<p key={line.layer} className="m-0 flex min-w-0 gap-3">
								<span
									aria-hidden="true"
									className={cn(
										"w-3 shrink-0",
										line.tone === "ok" && "text-success",
										line.tone === "error" && "text-destructive",
										line.tone === "accent" && "text-primary-text",
									)}
								>
									{line.mark}
								</span>
								<span className="w-[9ch] shrink-0 text-muted-foreground">{line.layer}</span>
								<span className="min-w-0 wrap-anywhere text-ink-soft">{line.text}</span>
							</p>
						))}
						{prompt}
					</div>
				</div>
			</main>
		</>
	);
}

function SearchSiteButton() {
	const palette = useCommandPalette();
	if (!palette) return null;
	return (
		<button
			type="button"
			className={cn(buttonVariants({ variant: "ghost", size: "lg" }), "gap-3")}
			onClick={() => palette.open()}
		>
			Search the site
			<Kbd aria-hidden="true">/</Kbd>
		</button>
	);
}

function NotFoundPage() {
	const pathname = useRouterState({ select: (state) => state.location.pathname });
	const { content } = usePublicContent(true);
	const [target, setTarget] = useState<string | null>(null);
	const destinations = suggestDestinations(
		pathname,
		(content?.projects ?? []).map((project) => ({ slug: project.slug, title: project.title })),
		hasPublicNotes(content),
	);
	const suggestions = destinations.filter(({ path }) => path !== "/" && path !== "/work");
	const listId = useId();
	const router = useRouter();
	const rerouteTimer = useRef<number | undefined>(undefined);
	useEffect(() => () => window.clearTimeout(rerouteTimer.current), []);
	const reroute = (path: string) => {
		setTarget(path);
		window.clearTimeout(rerouteTimer.current);
		rerouteTimer.current = window.setTimeout(
			() => router.history.push(path),
			window.matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 360,
		);
	};
	return (
		<StatusPage
			documentTitle="Page not found — Sohel Islam Imran"
			eyebrow="404 — Route not found"
			title="This trail ends here."
			body="I couldn't find that page. The request got past the interface, but the router had nowhere to send it. Try one of these instead."
			layers={[
				{ label: "Interface", note: "200" },
				{ label: "Router", note: "404", tone: "error" },
				{ label: "API", tone: "muted" },
				{ label: "Data", tone: "muted" },
			]}
			lostAt={1}
			rerouting={target !== null}
			log={[
				{ mark: "✓", layer: "interface", text: "rendered", tone: "ok" },
				{ mark: "✗", layer: "router", text: "no route matches this path", tone: "error" },
				target
					? { mark: "→", layer: "reroute", text: target, tone: "accent" }
					: { mark: "…", layer: "reroute", text: "waiting for a destination" },
			]}
			prompt={<NotFoundPrompt destinations={destinations} onReroute={reroute} />}
			aside={
				suggestions.length ? (
					<nav aria-labelledby={listId} className="mt-10 max-w-[440px]">
						<p id={listId} className="mono-label m-0 mb-2 text-muted-foreground">
							Reroute to
						</p>
						<ul className="m-0 grid list-none gap-1 p-0">
							{suggestions.map((destination) => (
								<li key={destination.path}>
									<a
										href={destination.path}
										onClick={(event) => {
											if (
												event.defaultPrevented ||
												event.button !== 0 ||
												event.metaKey ||
												event.ctrlKey ||
												event.shiftKey ||
												event.altKey
											) {
												return;
											}
											event.preventDefault();
											reroute(destination.path);
										}}
										onPointerEnter={() => setTarget(destination.path)}
										onPointerLeave={() => setTarget(null)}
										onFocus={() => setTarget(destination.path)}
										onBlur={() => setTarget(null)}
										className="group/route pressable -mx-3 flex min-h-11 flex-wrap items-center justify-between gap-x-4 gap-y-1 wrap-anywhere rounded-xl px-3 text-[15px] text-ink-soft no-underline hover:bg-ink/5 hover:text-foreground focus-visible:text-foreground"
									>
										<span className="font-medium">{destination.label}</span>
										<span className="flex items-center gap-2 font-mono text-[12px] text-muted-foreground">
											{destination.path}
											<span
												aria-hidden="true"
												className="text-primary-text transition-transform duration-200 ease-trace group-hover/route:translate-x-0.5"
											>
												→
											</span>
										</span>
									</a>
								</li>
							))}
						</ul>
					</nav>
				) : null
			}
		>
			<Link className={buttonVariants({ size: "lg" })} to="/">
				Return home
			</Link>
			<Link
				className={buttonVariants({ variant: "outline", size: "lg" })}
				to="/work"
				search={{ group: "all" }}
			>
				See the work
			</Link>
			<SearchSiteButton />
		</StatusPage>
	);
}

function RootErrorPage() {
	return (
		<StatusPage
			documentTitle="Something went wrong — Sohel Islam Imran"
			eyebrow="Trace paused"
			title="The page needs another try."
			body="Something stopped this page from loading. Try again, or head home."
			layers={[
				{ label: "Interface", note: "200" },
				{ label: "Router", note: "200" },
				{ label: "Loader", note: "paused", tone: "accent" },
				{ label: "Data", tone: "muted" },
			]}
			pausedAt={2}
			log={[
				{ mark: "✓", layer: "interface", text: "rendered", tone: "ok" },
				{ mark: "✓", layer: "router", text: "route matched", tone: "ok" },
				{ mark: "‖", layer: "loader", text: "paused before it finished", tone: "accent" },
			]}
		>
			<button
				type="button"
				className={buttonVariants({ size: "lg" })}
				onClick={() => window.location.reload()}
			>
				Try again
			</button>
			<Link className={buttonVariants({ variant: "outline", size: "lg" })} to="/">
				Return home
			</Link>
		</StatusPage>
	);
}
