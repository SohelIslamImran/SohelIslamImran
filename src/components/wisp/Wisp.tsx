import { useRouterState } from "@tanstack/react-router";
import { Component, Suspense, lazy, useEffect, useState, type ReactNode } from "react";
import {
	DEFAULT_WISP_CLIENT_SETTINGS,
	clientWispSettings,
	isHiddenOn,
	readWispSettings,
	type WispClientSettings,
} from "../../lib/wisp/settings";

const WispCompanion = lazy(() => import("./WispCompanion"));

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
		const resting = (body as { resting?: unknown } | null)?.resting === true;
		return resting ? { ...settings, resting } : settings;
	} catch {
		return HIDDEN;
	}
}

/**
 * Loads Wisp after the page has settled, so the companion never competes with
 * the portfolio for first paint, hydration, or input responsiveness. Nothing
 * renders on the server. Its settings come from the CMS: switched off (or on a
 * page it is kept away from), Wisp's code is never even downloaded.
 */
export function Wisp() {
	const [settings, setSettings] = useState<WispClientSettings | null>(null);
	const pathname = useRouterState({ select: (state) => state.location.pathname });

	useEffect(() => {
		let cancelled = false;
		let idle = 0;
		const start = () => {
			if (cancelled) return;
			const go = () => {
				if (cancelled) return;
				void loadSettings().then((loaded) => !cancelled && setSettings(loaded));
			};
			if (typeof window.requestIdleCallback === "function") {
				idle = window.requestIdleCallback(go, { timeout: 3000 });
			} else {
				idle = setTimeout(go, 600) as unknown as number;
			}
		};
		// 1.2 s after the page has fully loaded (not after hydration: a slow image
		// would otherwise use up the wait), then whenever the browser is idle.
		let timer = 0;
		const afterLoad = () => {
			timer = window.setTimeout(start, 1200);
		};
		if (document.readyState === "complete") afterLoad();
		else window.addEventListener("load", afterLoad, { once: true });
		return () => {
			cancelled = true;
			window.clearTimeout(timer);
			window.removeEventListener("load", afterLoad);
			if (typeof window.cancelIdleCallback === "function") window.cancelIdleCallback(idle);
			clearTimeout(idle);
		};
	}, []);

	if (!settings || !settings.enabled || isHiddenOn(pathname, settings.hiddenOn)) return null;
	return (
		<WispBoundary>
			<Suspense fallback={null}>
				<WispCompanion settings={settings} />
			</Suspense>
		</WispBoundary>
	);
}
