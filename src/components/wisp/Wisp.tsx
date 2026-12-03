import { useRouterState } from "@tanstack/react-router";
import { Component, Suspense, lazy, useSyncExternalStore, type ReactNode } from "react";
import {
	DEFAULT_WISP_CLIENT_SETTINGS,
	clientWispSettings,
	isHiddenOn,
	readWispSettings,
	type WispClientSettings,
} from "../../lib/wisp/settings";
import { useRoutePublicContent } from "../chrome/public-content";
import { WispSeed, type SeedState } from "./WispSeed";

/** After `load`, so Wisp never competes with the page for first paint or input. */
const SETTLE_MS = 400;
/** How long the ember's bloom takes before it leaves the page to the real Wisp. */
const HANDOFF_MS = 900;

const HIDDEN: WispClientSettings = { ...DEFAULT_WISP_CLIENT_SETTINGS, enabled: false };

/**
 * Before `head` scripts run nothing is known; this one hides the ember at
 * once for a visitor who tucked Wisp away (the companion then shows its tab).
 */
export const wispBootScript =
	'try{localStorage.getItem("wisp:hidden")==="1"&&document.documentElement.setAttribute("data-wisp-away","")}catch{}';

/** Wisp is optional: if it ever throws, it quietly leaves instead of taking the page down. */
class WispBoundary extends Component<
	{ children: ReactNode; onError: () => void },
	{ failed: boolean }
> {
	override state = { failed: false };

	static getDerivedStateFromError() {
		return { failed: true };
	}

	override componentDidCatch() {
		this.props.onError();
	}

	override render() {
		return this.state.failed ? null : this.props.children;
	}
}

/**
 * The CMS settings Wisp runs with. If they can't be read, Wisp stays away:
 * the owner's off switch must hold even when the config request fails.
 */
async function loadSettings(): Promise<WispClientSettings> {
	try {
		const response = await fetch("/api/wisp/config", { headers: { Accept: "application/json" } });
		if (!response.ok) return HIDDEN;
		// Read through the same validator as the CMS, so a bad value can't break the page.
		const body: unknown = await response.json();
		const settings = clientWispSettings(readWispSettings(body));
		const status = body as { resting?: unknown; backupEars?: unknown } | null;
		if (status?.resting !== true) return settings;
		return { ...settings, resting: true, backupEars: status.backupEars === true };
	} catch {
		return HIDDEN;
	}
}

type Milestone = "hydrated" | "loaded" | "config" | "code";

interface Boot {
	settings: WispClientSettings | null;
	/** Milestones reached so far (0–4): the ember's energy. */
	level: number;
	seed: SeedState;
	/** The ember has bloomed and gone; only the companion is left. */
	handedOver: boolean;
}

const SERVER_BOOT: Boot = { settings: null, level: 0, seed: "waking", handedOver: false };

/**
 * Wisp's start-up, loaded once per page: the settings after the page has
 * settled (a beat after `load`, then an idle moment), or at once when the
 * visitor pokes the ember. Its milestones are real, so the ember's waking is
 * the loading itself. A tiny external store: React only subscribes, so the
 * wait starts after hydration and survives remounts.
 */
const boot = (() => {
	let state: Boot = SERVER_BOOT;
	let started = false;
	let fetching = false;
	const reached = new Set<Milestone>();
	const listeners = new Set<() => void>();
	const update = (patch: Partial<Boot>) => {
		state = { ...state, ...patch };
		for (const listener of listeners) listener();
	};
	const reach = (milestone: Milestone) => {
		if (reached.has(milestone)) return;
		reached.add(milestone);
		update({ level: reached.size });
	};
	const fetchSettings = () => {
		if (fetching) return;
		fetching = true;
		void loadSettings().then((settings) => {
			reach("config");
			// Off, or tucked away by the visitor (the companion shows its tab): no waking up.
			const away = document.documentElement.hasAttribute("data-wisp-away");
			update({ settings, ...((!settings.enabled || away) && { seed: "gone" as const }) });
		});
	};
	const start = () => {
		if (started) return;
		started = true;
		reach("hydrated");
		const whenIdle = () => {
			if (typeof window.requestIdleCallback === "function") {
				window.requestIdleCallback(fetchSettings, { timeout: 1500 });
			} else window.setTimeout(fetchSettings, 300);
		};
		const afterLoad = () => {
			reach("loaded");
			window.setTimeout(whenIdle, SETTLE_MS);
		};
		if (document.readyState === "complete") afterLoad();
		else window.addEventListener("load", afterLoad, { once: true });
	};
	return {
		subscribe(listener: () => void) {
			listeners.add(listener);
			start();
			return () => listeners.delete(listener);
		},
		get: () => state,
		server: () => SERVER_BOOT,
		/** The visitor poked the ember: no more waiting for an idle moment. */
		hurry: fetchSettings,
		codeArrived: () => reach("code"),
		/** The companion drew its first frame: the ember blooms and leaves. */
		awake() {
			if (state.seed !== "waking") return;
			update({ seed: "awake" });
			window.setTimeout(() => update({ handedOver: true }), HANDOFF_MS);
		},
		failed: () => update({ seed: "gone" }),
	};
})();

const WispCompanion = lazy(() =>
	import("./WispCompanion").then((module) => {
		boot.codeArrived();
		return module;
	}),
);

/**
 * Loads Wisp after the page has settled, so the companion never competes with
 * the portfolio for first paint, hydration, or input responsiveness. Its
 * settings come from the CMS: switched off (or on a page it is kept away
 * from), Wisp's code is never even downloaded.
 *
 * What does render at once, with the page, is the ember (`WispSeed`), when the
 * page's published content says Wisp is on and welcome here: Wisp waking up
 * while it loads, then handing over to the companion.
 */
export function Wisp() {
	const state = useSyncExternalStore(boot.subscribe, boot.get, boot.server);
	const pathname = useRouterState({ select: (s) => s.location.pathname });
	const published = useRoutePublicContent()?.wisp;
	const { settings } = state;

	// The ember needs the published settings, so it shows only where the page carries them.
	const seeded = !!published && published.enabled && !isHiddenOn(pathname, published.hiddenOn);
	const seed =
		seeded && !state.handedOver && state.seed !== "gone" ? (
			<WispSeed
				level={state.level}
				state={state.seed}
				size={published.appearance.size}
				onPoke={boot.hurry}
			/>
		) : null;

	// Before the settings arrive, only the ember; after, nothing unless Wisp is really here.
	if (!settings) return seed;
	if (!settings.enabled || isHiddenOn(pathname, settings.hiddenOn)) return null;
	return (
		<>
			{seed}
			<WispBoundary onError={boot.failed}>
				<Suspense fallback={null}>
					<WispCompanion
						settings={settings}
						awaken={seeded && state.seed === "waking"}
						onAwake={boot.awake}
					/>
				</Suspense>
			</WispBoundary>
		</>
	);
}
