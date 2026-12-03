import { useRouterState } from "@tanstack/react-router";
import { Component, Suspense, lazy, useSyncExternalStore, type ReactNode } from "react";
import {
	DEFAULT_WISP_CLIENT_SETTINGS,
	clientWispSettings,
	isHiddenOn,
	readWispSettings,
	type WispClientSettings,
} from "../../lib/wisp/settings";

const WispCompanion = lazy(() => import("./WispCompanion"));

/** After `load`, so Wisp never competes with the page for first paint or input. */
const SETTLE_MS = 400;

const HIDDEN: WispClientSettings = { ...DEFAULT_WISP_CLIENT_SETTINGS, enabled: false };

/** Wisp is optional: if it ever throws, it quietly leaves instead of taking the page down. */
class WispBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
	override state = { failed: false };

	static getDerivedStateFromError() {
		return { failed: true };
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

/**
 * The settings Wisp runs with, loaded once per page after it has settled: a
 * beat after the `load` event (not hydration, so a slow image can't use up the
 * wait), then when the browser is idle. A tiny external store: React only
 * subscribes, so the wait starts after hydration and survives remounts.
 */
const settingsStore = (() => {
	let settings: WispClientSettings | null = null;
	let started = false;
	const listeners = new Set<() => void>();
	const publish = (loaded: WispClientSettings) => {
		settings = loaded;
		for (const listener of listeners) listener();
	};
	const start = () => {
		if (started) return;
		started = true;
		const whenIdle = () => {
			const go = () => void loadSettings().then(publish);
			if (typeof window.requestIdleCallback === "function") {
				window.requestIdleCallback(go, { timeout: 1500 });
			} else window.setTimeout(go, 300);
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
		get: () => settings,
		server: () => null,
	};
})();

/**
 * Loads Wisp after the page has settled, so the companion never competes with
 * the portfolio for first paint, hydration, or input responsiveness. Nothing
 * renders on the server. Its settings come from the CMS: switched off (or on a
 * page it is kept away from), Wisp's code is never even downloaded.
 */
export function Wisp() {
	const settings = useSyncExternalStore(
		settingsStore.subscribe,
		settingsStore.get,
		settingsStore.server,
	);
	const pathname = useRouterState({ select: (state) => state.location.pathname });

	if (!settings || !settings.enabled || isHiddenOn(pathname, settings.hiddenOn)) return null;
	return (
		<WispBoundary>
			<Suspense fallback={null}>
				<WispCompanion settings={settings} />
			</Suspense>
		</WispBoundary>
	);
}
