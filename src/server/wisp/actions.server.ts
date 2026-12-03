import type { RawAction } from "../../lib/wisp/markup";
import {
	ACCENTS,
	HOME_TARGETS,
	PROJECT_TARGETS,
	type WispAccent,
	type WispAction,
} from "../../lib/wisp/protocol";
import type { WispKnowledge } from "./knowledge.server";

/** At most this many actions per reply, and only one page change. */
export const MAX_ACTIONS_PER_REPLY = 6;

const SHOW_VERBS = new Set(["show", "scroll", "glow", "highlight", "point", "spotlight"]);
const OPEN_VERBS = new Set(["open", "go", "navigate", "visit"]);
const CELEBRATE_VERBS = new Set(["celebrate", "confetti", "sparkle", "party", "trick"]);
const HIDE_VERBS = new Set(["hide", "bye", "goodbye", "sleep"]);

function normalisePath(target: string): string {
	return target
		.toLowerCase()
		.replace(/^https?:\/\/[^/]+/, "")
		.replace(/[?#].*$/, "")
		.replace(/(.)\/$/, "$1");
}

function show(target: string, knowledge: WispKnowledge): WispAction | undefined {
	const id = target.toLowerCase().replace(/^\/?#?/, "");
	if (knowledge.sections.has(id)) return { kind: "show", target: id, path: "/" };
	if ((HOME_TARGETS as readonly string[]).includes(id))
		return { kind: "show", target: id, path: "/" };
	const card = /^project:([a-z0-9-]+)$/.exec(id);
	if (card && knowledge.projects.has(card[1]!)) return { kind: "show", target: id, path: "/work" };
	if ((PROJECT_TARGETS as readonly string[]).includes(id)) return { kind: "show", target: id };
	return undefined;
}

/** Validates one model-proposed action against what actually exists on the site. */
export function resolveAction(raw: RawAction, knowledge: WispKnowledge): WispAction | undefined {
	const verb = raw.verb.toLowerCase();
	const target = raw.target.trim();

	if (OPEN_VERBS.has(verb) || SHOW_VERBS.has(verb)) {
		const hash = /^\/?#([a-z0-9-]+)$/i.exec(target);
		if (hash) return show(hash[1]!, knowledge);
		const path = normalisePath(target);
		if (path.startsWith("/") && knowledge.paths.has(path)) return { kind: "navigate", href: path };
		const card = /^project:([a-z0-9-]+)$/i.exec(target);
		if (card && OPEN_VERBS.has(verb) && knowledge.projects.has(card[1]!.toLowerCase())) {
			return { kind: "navigate", href: `/work/${card[1]!.toLowerCase()}` };
		}
		return show(path.replace(/^\//, "") || target, knowledge);
	}
	if (verb === "theme" || verb === "mode") {
		const mode = target.toLowerCase().replace(/\s*mode$/, "");
		return mode === "light" || mode === "dark" ? { kind: "theme", mode } : undefined;
	}
	if (verb === "accent" || verb === "color" || verb === "colour") {
		const accent = target.toLowerCase();
		return (ACCENTS as readonly string[]).includes(accent)
			? { kind: "accent", accent: accent as WispAccent }
			: undefined;
	}
	if (CELEBRATE_VERBS.has(verb)) return { kind: "celebrate" };
	if (HIDE_VERBS.has(verb)) return { kind: "hide" };
	return undefined;
}

/** Tracks the per-reply budget so a runaway reply can't spam navigation or effects. */
export class ActionBudget {
	#count = 0;
	#navigated: string | false = false;
	#allow: { actions: boolean; themeControl: boolean };

	/** `allow` comes from the CMS: page actions and theme control can be switched off. */
	constructor(
		allow: { actions: boolean; themeControl: boolean } = { actions: true, themeControl: true },
	) {
		this.#allow = allow;
	}

	resolve(raws: readonly RawAction[], knowledge: WispKnowledge): WispAction[] {
		const out: WispAction[] = [];
		for (const raw of raws) {
			if (this.#count >= MAX_ACTIONS_PER_REPLY) break;
			const action = resolveAction(raw, knowledge);
			if (!action) continue;
			if (!this.#allow.actions && (action.kind === "navigate" || action.kind === "show")) continue;
			if (!this.#allow.themeControl && (action.kind === "theme" || action.kind === "accent")) {
				continue;
			}
			if (action.kind === "navigate") {
				if (this.#navigated) continue;
				this.#navigated = action.href;
			}
			// After a page change, only things on the new page can be shown.
			if (
				action.kind === "show" &&
				this.#navigated &&
				action.path &&
				action.path !== this.#navigated
			) {
				continue;
			}
			this.#count++;
			out.push(action);
		}
		return out;
	}
}
