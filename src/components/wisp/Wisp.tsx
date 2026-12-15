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

const SETTLE_MS = 120;
const HYDRATED_MS = 900;
const IDLE_TIMEOUT_MS = 300;
const EARLY_CONFIG = "__wispConfig";
const STIRRING = "data-wisp-stirring";
const INHALE_MS = 1600;
const SETTLED = "__wispSettled";
const STIR_LIMIT_MS = 20_000;

const HIDDEN: WispClientSettings = { ...DEFAULT_WISP_CLIENT_SETTINGS, enabled: false };

export const wispConfigScript = `try{window.${EARLY_CONFIG}=fetch("/api/wisp/config",{headers:{Accept:"application/json"},priority:"high"})}catch{}`;

export const wispBootScript =
	'try{localStorage.getItem("wisp:hidden")==="1"&&document.documentElement.setAttribute("data-wisp-away","")}catch{}' +
	`try{var w=window,q=w.${EARLY_CONFIG};q&&(w.${EARLY_CONFIG}=q` +
	".then(function(r){return r.ok?r.json().then(function(b){return{ok:!0,body:b}}):{ok:!1}})" +
	".catch(function(){return null})" +
	".then(function(c){var b=c&&c.body,h=document.documentElement,p=location.pathname;" +
	'if(c&&c.ok&&b&&b.enabled===!0&&!(b.appearance&&b.appearance.home===!1)&&!h.hasAttribute("data-wisp-away")' +
	'&&!(b.hiddenOn||[]).some(function(x){x=String(x).replace(/\\/+$/,"")||"/";return x==="/"?p==="/":p===x||p.indexOf(x+"/")===0}))' +
	`{h.setAttribute("${STIRRING}","");setTimeout(function(){w.${SETTLED}||h.removeAttribute("${STIRRING}")},${STIR_LIMIT_MS})}` +
	"return c}))}catch{}";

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

async function loadSettings(): Promise<WispClientSettings> {
	try {
		const early = (
			window as unknown as Record<string, Promise<EarlyConfig | Response> | undefined>
		)[EARLY_CONFIG];
		(window as unknown as Record<string, unknown>)[EARLY_CONFIG] = undefined;
		const read = async (response: Response): Promise<EarlyConfig> =>
			response.ok ? { ok: true, body: await response.json() } : { ok: false };
		const taken = await (early?.catch(() => null) ?? null);
		let config: EarlyConfig;
		if (taken instanceof Response) config = await read(taken);
		else if (taken) config = taken;
		else
			config = await fetch("/api/wisp/config", { headers: { Accept: "application/json" } }).then(
				read,
			);
		if (!config.ok) return HIDDEN;
		const body: unknown = config.body;
		const settings = clientWispSettings(readWispSettings(body));
		const status = body as { resting?: unknown; backupEars?: unknown } | null;
		if (status?.resting !== true) return settings;
		return { ...settings, resting: true, backupEars: status.backupEars === true };
	} catch {
		return HIDDEN;
	}
}

interface EarlyConfig {
	ok: boolean;
	body?: unknown;
}

type CompanionModule = typeof import("./WispCompanion");

interface Boot {
	settings: WispClientSettings | null;
	Companion: CompanionModule["default"] | null;
}

const SERVER_BOOT: Boot = { settings: null, Companion: null };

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
		(window as unknown as Record<string, unknown>)[SETTLED] = true;
		if (!root.hasAttribute(STIRRING)) return;
		const breath = document
			.getAnimations?.()
			.find((a) => a instanceof CSSAnimation && a.animationName === "wisp-inhale");
		const at = Number(breath?.currentTime ?? 0);
		const left = breath && at > 0 ? INHALE_MS - (at % INHALE_MS) : 0;
		stirEnd = window.setTimeout(() => root.removeAttribute(STIRRING), left);
	};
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
		document.removeEventListener("pointerdown", onPoke);
		void ask().then(async (settings) => {
			const { on, sleeping } = wanted(settings);
			if (sleeping) stir(true);
			if (!on) return update({ settings });
			await load(settings);
		});
	};
	const onPoke = (event: PointerEvent) => {
		if (event.target instanceof Element && event.target.closest("[data-wisp-home]")) wake();
	};
	const start = () => {
		if (started) return;
		started = true;
		document.addEventListener("pointerdown", onPoke, { passive: true });
		window.addEventListener("pageshow", (event) => {
			if (!event.persisted || state.settings !== HIDDEN) return;
			woken = false;
			wake();
		});
		void ask().then((settings) => {
			const { on, sleeping } = wanted(settings);
			if (sleeping) stir(true);
			if (on) void fetchCode();
		});
		let deferred = 0;
		const idleWake = () => {
			if (woken) return;
			if (!document.querySelector("[data-slot=command-palette]")) return wake();
			window.clearTimeout(deferred);
			deferred = window.setTimeout(idleWake, IDLE_TIMEOUT_MS);
		};
		const whenIdle = () => {
			if (typeof window.requestIdleCallback === "function") {
				window.requestIdleCallback(idleWake, { timeout: IDLE_TIMEOUT_MS });
			} else window.setTimeout(idleWake, 200);
		};
		const afterLoad = () => window.setTimeout(whenIdle, SETTLE_MS);
		if (document.readyState === "complete") afterLoad();
		else {
			window.addEventListener("load", afterLoad, { once: true });
			window.setTimeout(idleWake, HYDRATED_MS);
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
		awake: () => stir(false),
		rest: () => stir(false),
		arrive: () => {
			const { settings, Companion } = state;
			if (woken && settings?.enabled && !Companion) void load(settings);
		},
	};
})();

export function Wisp() {
	const state = useSyncExternalStore(boot.subscribe, boot.get, boot.server);
	const pathname = useRouterState({ select: (s) => s.location.pathname });
	const { settings, Companion } = state;
	const away = !settings?.enabled || isHiddenOn(pathname, settings.hiddenOn);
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
