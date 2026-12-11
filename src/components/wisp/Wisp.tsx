import { useRouterState } from "@tanstack/react-router";
import { Component, useEffect, useSyncExternalStore, type ReactNode } from "react";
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
/** After hydration, the longest Wisp waits for `load` (images still arriving don't hold it back). */
const HYDRATED_MS = 900;
/** The longest Wisp then waits for an idle moment. */
const IDLE_TIMEOUT_MS = 300;
/** Where the head script leaves the settings request it started (`wispBootScript`). */
const EARLY_CONFIG = "__wispConfig";
/** Set on the root while Wisp's code loads: the headline's dot gathers itself (`wisp-home.css`). */
const STIRRING = "data-wisp-stirring";
/** One breath of the dot's halo, as `wisp-home.css` animates it. */
const INHALE_MS = 1600;
/** Set once Wisp has drawn itself (or knows it won't): the full stop has stopped waiting. */
const SETTLED = "__wispSettled";
/**
 * The head script's stirring stops by itself if Wisp hasn't settled by then
 * (its scripts failed, or it hit an error). Long enough for a slow phone.
 */
const STIR_LIMIT_MS = 20_000;

const HIDDEN: WispClientSettings = { ...DEFAULT_WISP_CLIENT_SETTINGS, enabled: false };

/**
 * The first thing in the document's head (before the stylesheets, which hold
 * back any script after them): asks for Wisp's settings, a few hundred bytes,
 * so a slow phone's styles, scripts and images don't hold them back.
 */
export const wispConfigScript = `try{window.${EARLY_CONFIG}=fetch("/api/wisp/config",{headers:{Accept:"application/json"},priority:"high"})}catch{}`;

/**
 * Runs in the document's head, once the styles are in. It marks a visitor
 * who tucked Wisp away (the companion then shows its tab, and the full stop
 * stays a full stop) and reads the settings `wispConfigScript` asked for. As
 * soon as they say Wisp sleeps here, the full stop starts gathering itself
 * (`STIRRING`), often from the first paint: Wisp is alive from the moment the
 * page shows, long before its code arrives. The companion checks the
 * settings properly and stops the stirring if they were read wrong; if the
 * app never starts (its scripts failed), the stirring stops by itself.
 */
export const wispBootScript =
	'try{localStorage.getItem("wisp:hidden")==="1"&&document.documentElement.setAttribute("data-wisp-away","")}catch{}' +
	`try{var w=window,q=w.${EARLY_CONFIG};q&&(w.${EARLY_CONFIG}=q` +
	".then(function(r){return r.ok?r.json().then(function(b){return{ok:!0,body:b}}):{ok:!1}})" +
	// A failed request (offline, or aborted as the page was left) is read again later.
	".catch(function(){return null})" +
	".then(function(c){var b=c&&c.body,h=document.documentElement,p=location.pathname;" +
	'if(c&&c.ok&&b&&b.enabled===!0&&!(b.appearance&&b.appearance.home===!1)&&!h.hasAttribute("data-wisp-away")' +
	'&&!(b.hiddenOn||[]).some(function(x){x=String(x).replace(/\\/+$/,"")||"/";return x==="/"?p==="/":p===x||p.indexOf(x+"/")===0}))' +
	`{h.setAttribute("${STIRRING}","");setTimeout(function(){w.${SETTLED}||h.removeAttribute("${STIRRING}")},${STIR_LIMIT_MS})}` +
	"return c}))}catch{}";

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
		// The head script's request when there is one (taken once).
		const early = (
			window as unknown as Record<string, Promise<EarlyConfig | Response> | undefined>
		)[EARLY_CONFIG];
		(window as unknown as Record<string, unknown>)[EARLY_CONFIG] = undefined;
		const read = async (response: Response): Promise<EarlyConfig> =>
			response.ok ? { ok: true, body: await response.json() } : { ok: false };
		const taken = await (early?.catch(() => null) ?? null);
		let config: EarlyConfig;
		// The head's second script never ran: the request is there, unread.
		if (taken instanceof Response) config = await read(taken);
		else if (taken) config = taken;
		else
			config = await fetch("/api/wisp/config", { headers: { Accept: "application/json" } }).then(
				read,
			);
		if (!config.ok) return HIDDEN;
		// Read through the same validator as the CMS, so a bad value can't break the page.
		const body: unknown = config.body;
		const settings = clientWispSettings(readWispSettings(body));
		const status = body as { resting?: unknown; backupEars?: unknown } | null;
		if (status?.resting !== true) return settings;
		return { ...settings, resting: true, backupEars: status.backupEars === true };
	} catch {
		return HIDDEN;
	}
}

/** What the head script leaves: the settings, read. */
interface EarlyConfig {
	ok: boolean;
	body?: unknown;
}

type CompanionModule = typeof import("./WispCompanion");

interface Boot {
	settings: WispClientSettings | null;
	/** Wisp's code, once it has arrived. */
	Companion: CompanionModule["default"] | null;
}

const SERVER_BOOT: Boot = { settings: null, Companion: null };

/**
 * Wisp's start-up, once per page. Its settings (a few hundred bytes) are asked
 * for as soon as the page has hydrated, so they are back by the time the page
 * has settled (a beat after `load`, or 0.9 s after hydration if images are
 * still loading, then an idle moment); Wisp wakes then, or
 * at once when the visitor pokes the headline's full stop, which is Wisp
 * asleep. Its code is only fetched once the settings say it is on: the full
 * stop stirs (`styles/wisp-home.css`) while it loads, and the companion then
 * takes the dot over and wakes up. A tiny external store: React only
 * subscribes, so the wait starts after hydration and survives remounts.
 *
 * The code is imported directly, not through `lazy` and `Suspense`: React
 * holds back revealing a suspended boundary by up to 300 ms, a delay Wisp's
 * first frame has no need of. It is asked for as soon as the settings say
 * Wisp is on (fetching and evaluating it costs a couple of milliseconds of
 * main thread), and rendered once the page has settled.
 */
const boot = (() => {
	let state: Boot = SERVER_BOOT;
	let started = false;
	let woken = false;
	let asked: Promise<WispClientSettings> | undefined;
	let code: Promise<CompanionModule | null> | undefined;
	const listeners = new Set<() => void>();
	const update = (patch: Partial<Boot>) => {
		state = { ...state, ...patch };
		for (const listener of listeners) listener();
	};
	let stirEnd = 0;
	const stir = (on: boolean) => {
		const root = document.documentElement;
		window.clearTimeout(stirEnd);
		if (on) {
			root.setAttribute(STIRRING, "");
			return;
		}
		// Drawn, or never will be here: the head script's fail-safe has nothing to do.
		(window as unknown as Record<string, unknown>)[SETTLED] = true;
		if (!root.hasAttribute(STIRRING)) return;
		// The halo finishes the breath it is in (each ends drawn into the dot, faint),
		// so it never blinks out while Wisp's own light takes over.
		const breath = document
			.getAnimations?.()
			.find((a) => a instanceof CSSAnimation && a.animationName === "wisp-inhale");
		const at = Number(breath?.currentTime ?? 0);
		const left = breath && at > 0 ? INHALE_MS - (at % INHALE_MS) : 0;
		stirEnd = window.setTimeout(() => root.removeAttribute(STIRRING), left);
	};
	// Settings that couldn't be read (offline, or the request died with the page) are asked
	// for again next time rather than keeping Wisp away for the rest of the visit.
	const ask = () =>
		(asked ??= loadSettings().then((settings) => {
			if (settings === HIDDEN) asked = undefined;
			return settings;
		}));
	const fetchCode = () =>
		(code ??= import("./WispCompanion").catch(() => {
			code = undefined;
			return null;
		}));
	const wanted = (settings: WispClientSettings) => {
		const away = document.documentElement.hasAttribute("data-wisp-away");
		const here = !isHiddenOn(window.location.pathname, settings.hiddenOn);
		return {
			on: settings.enabled && here,
			sleeping: settings.enabled && here && !away && settings.appearance.home !== false,
		};
	};
	const load = async (settings: WispClientSettings) => {
		const loaded = await fetchCode();
		if (!loaded) {
			stir(false);
			return update({ settings });
		}
		update({ settings, Companion: loaded.default });
	};
	const wake = () => {
		if (woken) return;
		woken = true;
		// The poke only hurries this along: nothing left for it to do.
		document.removeEventListener("pointerdown", onPoke);
		void ask().then(async (settings) => {
			const { on, sleeping } = wanted(settings);
			// Wisp sleeps in the headline's full stop (CMS `appearance.home`): it stirs while it loads.
			if (sleeping) stir(true);
			// Off, or kept away from this page: its code comes only if the visitor
			// moves on to a page it may visit (`arrive`).
			if (!on) return update({ settings });
			await load(settings);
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
		// Back from the back/forward cache after its settings failed to load: try again.
		window.addEventListener("pageshow", (event) => {
			if (!event.persisted || state.settings !== HIDDEN) return;
			woken = false;
			wake();
		});
		// The code is fetched as soon as the settings say Wisp is on here, and the
		// full stop starts gathering itself; Wisp renders once the page settles.
		void ask().then((settings) => {
			const { on, sleeping } = wanted(settings);
			if (sleeping) stir(true);
			if (on) void fetchCode();
		});
		const whenIdle = () => {
			if (typeof window.requestIdleCallback === "function") {
				window.requestIdleCallback(wake, { timeout: IDLE_TIMEOUT_MS });
			} else window.setTimeout(wake, 200);
		};
		const afterLoad = () => window.setTimeout(whenIdle, SETTLE_MS);
		if (document.readyState === "complete") afterLoad();
		else {
			window.addEventListener("load", afterLoad, { once: true });
			// A slow page (big images on a phone) can take seconds more to load
			// after it is on screen and running: Wisp doesn't wait for all of it.
			window.setTimeout(wake, HYDRATED_MS);
		}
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
		/** On a page Wisp may visit, after starting on one it stays away from: its code comes now. */
		arrive: () => {
			const { settings, Companion } = state;
			if (woken && settings?.enabled && !Companion) void load(settings);
		},
	};
})();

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
	const { settings, Companion } = state;
	const away = !settings?.enabled || isHiddenOn(pathname, settings.hiddenOn);
	// Off to a page Wisp stays away from while its code was still loading: stop stirring.
	useEffect(() => {
		if (settings && away) boot.rest();
		else if (settings && !Companion) boot.arrive();
	}, [settings, away, Companion]);
	if (!settings || away || !Companion) return null;
	return (
		<WispBoundary onError={boot.rest}>
			<Companion
				settings={settings}
				awaken={settings.appearance.home !== false}
				onAwake={boot.awake}
			/>
		</WispBoundary>
	);
}
