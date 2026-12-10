import { actionTag } from "../../lib/wisp/markup";
import {
	ACCENTS,
	WISP_DEED_TAG,
	WISP_LIMITS,
	WISP_TRAIL_PATH,
	type WispAccent,
	type WispAction,
	type WispContext,
} from "../../lib/wisp/protocol";

/**
 * What Wisp notices about this visit beyond the page itself, for each turn's
 * context (`controller.ts`): what it already did, the pages seen before this
 * one, the headings in view, and the site's look. Kept in memory for this
 * page load only (a reload starts afresh), within the protocol's caps, and
 * in shapes the server accepts (one bad value would refuse the whole turn).
 */

const deeds: string[] = [];

/** Actions Wisp ran (a reply's cues, a spoken command), kept as cue tags, newest last. */
export function recordDeeds(actions: readonly WispAction[]): void {
	for (const action of actions) {
		const tag = actionTag(action);
		if (!WISP_DEED_TAG.test(tag)) continue;
		const seen = deeds.indexOf(tag);
		if (seen >= 0) deeds.splice(seen, 1);
		deeds.push(tag);
	}
	deeds.splice(0, Math.max(0, deeds.length - WISP_LIMITS.actionsDone));
}

/** What Wisp did this visit, oldest first. */
export function recentDeeds(): string[] {
	return [...deeds];
}

/** Forgets this visit's deeds (for tests). */
export function forgetDeeds(): void {
	deeds.length = 0;
}

/** The section headings on screen, top first. */
export function headingsInView(root: ParentNode = document): string[] {
	const out: string[] = [];
	const bottom = window.innerHeight;
	for (const heading of root.querySelectorAll<HTMLElement>("main h1, main h2, main h3")) {
		const box = heading.getBoundingClientRect();
		if (!box.height || box.bottom <= 0 || box.top >= bottom) continue;
		const text = (heading.textContent ?? "")
			.replace(/\s+/g, " ")
			.trim()
			.slice(0, WISP_LIMITS.headingChars);
		if (text && !out.includes(text)) out.push(text);
		if (out.length >= WISP_LIMITS.headings) break;
	}
	return out;
}

interface HistoryEntry {
	url: string | null;
	index: number;
}
interface NavigationHistory {
	currentEntry: HistoryEntry | null;
	entries(): HistoryEntry[];
}

/**
 * The pages seen before this one in this tab, oldest first: from the
 * Navigation API where the browser has it, else the referrer.
 */
export function recentPaths(current: string): string[] {
	let urls: string[] = [];
	try {
		const navigation = (globalThis as { navigation?: NavigationHistory }).navigation;
		const here = navigation?.currentEntry;
		if (navigation && here) {
			urls = navigation
				.entries()
				.filter((entry) => entry.index < here.index)
				.map((entry) => entry.url ?? "");
		} else if (document.referrer) {
			urls = [document.referrer];
		}
	} catch {
		urls = [];
	}
	const out: string[] = [];
	for (const url of urls.reverse()) {
		let path: string;
		try {
			const parsed = new URL(url, location.href);
			if (parsed.origin !== location.origin) continue;
			path = parsed.pathname.replace(/(.)\/$/, "$1");
		} catch {
			continue;
		}
		if (path === current || out.includes(path)) continue;
		if (path.length > 200 || !WISP_TRAIL_PATH.test(path)) continue;
		out.push(path);
		if (out.length >= WISP_LIMITS.recentPaths) break;
	}
	return out.reverse();
}

/** The site's theme and accent right now (`appearance.ts` keeps them on `<html>`; no accent means cobalt). */
export function siteLook(): Pick<WispContext, "theme" | "accent"> {
	const { themeResolved, accent } = document.documentElement.dataset;
	return {
		...((themeResolved === "light" || themeResolved === "dark") && { theme: themeResolved }),
		accent: (ACCENTS as readonly string[]).includes(accent ?? "")
			? (accent as WispAccent)
			: "cobalt",
	};
}
