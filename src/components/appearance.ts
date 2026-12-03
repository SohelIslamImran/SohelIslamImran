import { useEffect, useMemo, useSyncExternalStore } from "react";

/**
 * Appearance: theme mode + accent.
 *
 * Contract (do not change without updating the boot script):
 * - `localStorage["portfolio-accent"]` holds an accent id, `["portfolio-theme"]` a mode.
 * - `<html>` carries `data-accent`, `data-theme` (mode), `data-theme-resolved`
 *   (light | dark) and the `.dark` class. `accentBootScript` sets them before paint.
 * - `meta[name="theme-color"]` mirrors the resolved paper color.
 */
export const accentOptions = [
	{ id: "cobalt", name: "Cobalt", color: "#0066d6", darkColor: "#86aaf0" },
	{ id: "sky", name: "Sky", color: "#00739e", darkColor: "#81bed2" },
	{ id: "azure", name: "Azure", color: "#4b55e0", darkColor: "#a5a8ee" },
	{ id: "tangerine", name: "Tangerine", color: "#c2410c", darkColor: "#eab091" },
	{ id: "violet", name: "Violet", color: "#7c3aed", darkColor: "#bfa7ed" },
	{ id: "mint", name: "Mint", color: "#047857", darkColor: "#83c8ad" },
] as const;

export const themeModes = ["light", "dark", "auto"] as const;
export type AccentId = (typeof accentOptions)[number]["id"];
export type ThemeMode = (typeof themeModes)[number];
export type ResolvedTheme = "light" | "dark";

/** Browser chrome colors; keep equal to `--theme-paper` in each theme. */
export const themeColors = { light: "#fbfbfd", dark: "#0a0a0c" } as const;

export const accentIds = accentOptions.map(({ id }) => id);
export const accentStorageKey = "portfolio-accent";
export const themeStorageKey = "portfolio-theme";
const defaultAccent: AccentId = "cobalt";

/**
 * Runs inline before paint, so it is a static string: no values are
 * interpolated into executable code. accent-boot-script.test.ts keeps the ids,
 * storage keys, and colors here in step with the constants above.
 */
export const accentBootScript =
	'(()=>{try{const r=document.documentElement,a=localStorage.getItem("portfolio-accent"),m=localStorage.getItem("portfolio-theme"),t=["light","dark","auto"].includes(m)?m:"auto",d=t==="auto"?(matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light"):t;if(["cobalt","sky","azure","tangerine","violet","mint"].includes(a))r.dataset.accent=a;r.dataset.theme=t;r.dataset.themeResolved=d;r.classList.toggle("dark",d==="dark");document.querySelector(\'meta[name="theme-color"]\')?.setAttribute("content",d==="dark"?"#0a0a0c":"#fbfbfd")}catch{}})()';

export function isAccent(value: string | null | undefined): value is AccentId {
	return accentIds.some((accent) => accent === value);
}

export function isThemeMode(value: string | null | undefined): value is ThemeMode {
	return themeModes.some((mode) => mode === value);
}

function resolveTheme(mode: ThemeMode): ResolvedTheme {
	return mode === "auto"
		? window.matchMedia("(prefers-color-scheme: dark)").matches
			? "dark"
			: "light"
		: mode;
}

function syncThemeColor(theme: ResolvedTheme) {
	document.querySelector('meta[name="theme-color"]')?.setAttribute("content", themeColors[theme]);
}

function writeTheme(mode: ThemeMode) {
	const nextResolvedTheme = resolveTheme(mode);
	const root = document.documentElement;
	root.dataset.theme = mode;
	root.dataset.themeResolved = nextResolvedTheme;
	root.classList.toggle("dark", nextResolvedTheme === "dark");
	syncThemeColor(nextResolvedTheme);
	try {
		localStorage.setItem(themeStorageKey, mode);
	} catch {
		// The mode still applies for this page when storage is unavailable.
	}
}

function writeAccent(accent: AccentId) {
	document.documentElement.dataset.accent = accent;
	try {
		localStorage.setItem(accentStorageKey, accent);
	} catch {
		// The accent still applies for this page when storage is unavailable.
	}
}

type ViewTransitionDocument = Document & {
	startViewTransition?: (update: () => void) => {
		finished: Promise<void>;
		skipTransition: () => void;
	};
};

let activeTransition: ReturnType<
	NonNullable<ViewTransitionDocument["startViewTransition"]>
> | null = null;
let fallbackTimer: number | null = null;

/**
 * Runs an appearance change (theme or accent) as a circular reveal growing
 * from `origin` (View Transitions), a short color wash where unsupported, or
 * instantly under reduced motion. Resolves once the visual change has finished.
 */
function runAppearanceTransition(update: () => void, origin?: Element | null): Promise<void> {
	const root = document.documentElement;
	const documentWithViewTransition = document as ViewTransitionDocument;
	const clearFallback = () => {
		if (fallbackTimer !== null) {
			window.clearTimeout(fallbackTimer);
			fallbackTimer = null;
		}
		if (root.dataset.themeTransitioning === "fallback") delete root.dataset.themeTransitioning;
		root.style.removeProperty("--theme-transition-from");
	};
	if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
		clearFallback();
		update();
		return Promise.resolve();
	}
	if (!documentWithViewTransition.startViewTransition) {
		clearFallback();
		root.style.setProperty(
			"--theme-transition-from",
			getComputedStyle(document.body).backgroundColor,
		);
		root.dataset.themeTransitioning = "fallback";
		update();
		return new Promise((resolve) => {
			fallbackTimer = window.setTimeout(() => {
				clearFallback();
				resolve();
			}, 420);
		});
	}
	activeTransition?.skipTransition();
	activeTransition = null;
	clearFallback();
	// A route transition names the dock; the reveal must capture the page whole.
	delete root.dataset.routeVt;
	const rect = origin?.isConnected ? origin.getBoundingClientRect() : undefined;
	root.style.setProperty(
		"--theme-toggle-x",
		rect ? `${rect.left + rect.width / 2}px` : `${window.innerWidth / 2}px`,
	);
	root.style.setProperty("--theme-toggle-y", rect ? `${rect.top + rect.height / 2}px` : "0px");
	root.dataset.themeTransitioning = "view";
	const clear = () => {
		delete root.dataset.themeTransitioning;
		root.style.removeProperty("--theme-toggle-x");
		root.style.removeProperty("--theme-toggle-y");
	};
	try {
		const transition = documentWithViewTransition.startViewTransition(update);
		activeTransition = transition;
		const settle = () => {
			if (activeTransition === transition) {
				activeTransition = null;
				clear();
			}
		};
		return transition.finished.then(settle, settle);
	} catch {
		clear();
		update();
		return Promise.resolve();
	}
}

/**
 * Sets the accent. With `origin`, the new accent is revealed in a circle
 * growing from that control; without it the colors interpolate in place.
 */
export function applyAccent(accent: AccentId, origin?: Element | null): Promise<void> {
	if (document.documentElement.dataset.accent === accent) return Promise.resolve();
	if (!origin) {
		writeAccent(accent);
		return Promise.resolve();
	}
	return runAppearanceTransition(() => writeAccent(accent), origin);
}

/**
 * Switches the theme mode with a circular reveal from `origin` (View
 * Transitions), a color wash where unsupported, or instantly under reduced
 * motion. Resolves once the visual transition has finished.
 */
export function applyThemeMode(mode: ThemeMode, origin?: Element | null): Promise<void> {
	if (document.documentElement.dataset.theme === mode) return Promise.resolve();
	return runAppearanceTransition(() => writeTheme(mode), origin);
}

export interface Appearance {
	theme: ThemeMode;
	resolvedTheme: ResolvedTheme;
	accent: AccentId;
	/** True while a theme reveal is running; controls should ignore input. */
	transitioning: boolean;
}

const serverSnapshot = `auto|light|${defaultAccent}|0`;

function readSnapshot(): string {
	const data = document.documentElement.dataset;
	const theme = isThemeMode(data.theme) ? data.theme : "auto";
	const resolved = data.themeResolved === "dark" ? "dark" : "light";
	const accent = isAccent(data.accent) ? data.accent : defaultAccent;
	return `${theme}|${resolved}|${accent}|${data.themeTransitioning ? 1 : 0}`;
}

function subscribe(onChange: () => void) {
	const observer = new MutationObserver(onChange);
	observer.observe(document.documentElement, {
		attributes: true,
		attributeFilter: [
			"data-theme",
			"data-theme-resolved",
			"data-accent",
			"data-theme-transitioning",
		],
	});
	return () => observer.disconnect();
}

/**
 * Live appearance state read from `<html>`. Hydration-safe: the first client
 * render uses the server defaults, then updates to the stored preference.
 */
export function useAppearance(): Appearance {
	const snapshot = useSyncExternalStore(subscribe, readSnapshot, () => serverSnapshot);
	return useMemo(() => {
		const [theme, resolvedTheme, accent, transitioning] = snapshot.split("|");
		return {
			theme: theme as ThemeMode,
			resolvedTheme: resolvedTheme as ResolvedTheme,
			accent: accent as AccentId,
			transitioning: transitioning === "1",
		};
	}, [snapshot]);
}

/** Keeps `auto` mode in step with the OS setting. Mount once (the nav dock does). */
export function useSystemThemeSync() {
	useEffect(() => {
		const colorScheme = window.matchMedia("(prefers-color-scheme: dark)");
		const sync = () => {
			if (document.documentElement.dataset.theme === "auto") writeTheme("auto");
		};
		colorScheme.addEventListener("change", sync);
		return () => colorScheme.removeEventListener("change", sync);
	}, []);
}

export const themeModeLabels: Record<ThemeMode, string> = {
	light: "Light",
	dark: "Dark",
	auto: "Auto",
};
