import { useRouterState } from "@tanstack/react-router";
import { Component, Suspense, lazy, useEffect, useSyncExternalStore, type ReactNode } from "react";
import {
	DEFAULT_WISP_CLIENT_SETTINGS,
	clientWispSettings,
	isHiddenOn,
	readWispSettings,
	type WispClientSettings,
} from "../../lib/wisp/settings";
import "../../styles/wisp-home.css";

/** A beat after `load`, so Wisp's code never competes with the page for first paint or input. */
const SETTLE_MS = 120;
/** The longest Wisp then waits for an idle moment. */
const IDLE_TIMEOUT_MS = 800;

const HIDDEN: WispClientSettings = { ...DEFAULT_WISP_CLIENT_SETTINGS, enabled: false };

/**
 * Before `head` scripts run nothing is known; this one marks a visitor who
 * tucked Wisp away (the companion then shows its tab, and the full stop
 * stays a full stop).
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
		const response = await fetch("/api/wisp/config", {
			headers: { Accept: "application/json" },
			priority: "low",
		});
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

interface Boot {
	settings: WispClientSettings | null;
}

const SERVER_BOOT: Boot = { settings: null };

/**
 * Wisp's start-up, once per page. Its settings (a few hundred bytes) are asked
 * for as soon as the page has hydrated, so they are back by the time the page
 * has settled (a beat after `load`, then an idle moment); Wisp wakes then, or
 * at once when the visitor pokes the headline's full stop, which is Wisp
 * asleep. Its code is only fetched once the settings say it is on: the full
 * stop stirs (`styles/wisp-home.css`) while it loads, and the companion then
 * takes the dot over and wakes up. A tiny external store: React only
 * subscribes, so the wait starts after hydration and survives remounts.
 */
const boot = (() => {
	let state: Boot = SERVER_BOOT;
	let started = false;
	let woken = false;
	let asked: Promise<WispClientSettings> | undefined;
	const listeners = new Set<() => void>();
	const update = (patch: Partial<Boot>) => {
		state = { ...state, ...patch };
		for (const listener of listeners) listener();
	};
	const stir = (on: boolean) => {
		const root = document.documentElement;
		if (on) root.setAttribute("data-wisp-stirring", "");
		else root.removeAttribute("data-wisp-stirring");
	};
	const ask = () => (asked ??= loadSettings());
	const wake = () => {
		if (woken) return;
		woken = true;
		// The poke only hurries this along: nothing left for it to do.
		document.removeEventListener("pointerdown", onPoke);
		void ask().then((settings) => {
			const away = document.documentElement.hasAttribute("data-wisp-away");
			const here = !isHiddenOn(window.location.pathname, settings.hiddenOn);
			// Wisp sleeps in the headline's full stop (CMS `appearance.home`): it stirs while it loads.
			if (settings.enabled && here && !away && settings.appearance.home !== false) stir(true);
			update({ settings });
		});
	};
	// A poke on the sleeping full stop: no more waiting for an idle moment.
	const onPoke = (event: PointerEvent) => {
		if (event.target instanceof Element && event.target.closest("[data-wisp-home]")) wake();
	};
	const start = () => {
		if (started) return;
		started = true;
		document.addEventListener("pointerdown", onPoke, { passive: true });
		void ask();
		const whenIdle = () => {
			if (typeof window.requestIdleCallback === "function") {
				window.requestIdleCallback(wake, { timeout: IDLE_TIMEOUT_MS });
			} else window.setTimeout(wake, 200);
		};
		const afterLoad = () => window.setTimeout(whenIdle, SETTLE_MS);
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
		/** The companion drew its first frame: the full stop is Wisp now. */
		awake: () => stir(false),
		/** Failed, or kept away from this page: the full stop is just a full stop. */
		rest: () => stir(false),
	};
})();

const WispCompanion = lazy(() => import("./WispCompanion"));

/**
 * Loads Wisp after the page has settled, so the companion never competes with
 * the portfolio for first paint, hydration, or input responsiveness. Its
 * settings come from the CMS: switched off (or on a page it is kept away
 * from), Wisp's code is never even downloaded.
 *
 * Until then Wisp is part of the page itself: the full stop at the end of the
 * headline (the home hero marks it with `data-wisp-home`), server-rendered
 * like any other glyph. The companion starts asleep in exactly that dot and
 * wakes up there.
 */
export function Wisp() {
	const state = useSyncExternalStore(boot.subscribe, boot.get, boot.server);
	const pathname = useRouterState({ select: (s) => s.location.pathname });
	const { settings } = state;
	const away = !settings?.enabled || isHiddenOn(pathname, settings.hiddenOn);
	// Off to a page Wisp stays away from while its code was still loading: stop stirring.
	useEffect(() => {
		if (settings && away) boot.rest();
	}, [settings, away]);
	if (!settings || away) return null;
	return (
		<WispBoundary onError={boot.rest}>
			<Suspense fallback={null}>
				<WispCompanion
					settings={settings}
					awaken={settings.appearance.home !== false}
					onAwake={boot.awake}
				/>
			</Suspense>
		</WispBoundary>
	);
}
