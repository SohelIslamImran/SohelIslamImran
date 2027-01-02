import type { MouseEvent } from "react";

let clearTimer: ReturnType<typeof setTimeout> | undefined;

function clear() {
	const root = document.documentElement;
	root.removeAttribute("data-work-vt");
	for (const element of document.querySelectorAll(
		"[data-vt-active],[data-vt-panel-active],[data-vt-skip]",
	)) {
		element.removeAttribute("data-vt-active");
		element.removeAttribute("data-vt-panel-active");
		element.removeAttribute("data-vt-skip");
	}
}

export function supportsWorkTransition(): boolean {
	return (
		typeof document !== "undefined" &&
		"startViewTransition" in document &&
		!window.matchMedia("(prefers-reduced-motion: reduce)").matches
	);
}

export function primeWorkTransition(event: MouseEvent<HTMLElement>) {
	if (
		event.defaultPrevented ||
		event.button !== 0 ||
		event.metaKey ||
		event.ctrlKey ||
		event.shiftKey ||
		event.altKey ||
		!supportsWorkTransition()
	) {
		return;
	}
	clear();
	const host = event.currentTarget.closest("[data-poster-host]");
	const poster = host?.querySelector("[data-vt-poster]");
	if (!poster) return;
	for (const hero of document.querySelectorAll("[data-vt-hero],[data-vt-panel]")) {
		hero.setAttribute("data-vt-skip", "");
	}
	poster.setAttribute("data-vt-active", "");
	(host?.hasAttribute("data-field") ? host : poster.closest("[data-field]"))?.setAttribute(
		"data-vt-panel-active",
		"",
	);
	const whole = host?.hasAttribute("data-field") ?? false;
	document.documentElement.setAttribute("data-work-vt", whole ? "" : "tile");
	clearTimeout(clearTimer);
	clearTimer = setTimeout(clear, 1400);
}
