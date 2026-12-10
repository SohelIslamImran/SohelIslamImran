import type { RawAction } from "../../lib/wisp/markup";
import {
	ACCENTS,
	HOME_TARGETS,
	PROJECT_TARGETS,
	type WispAccent,
	type WispAction,
	type WispScroll,
} from "../../lib/wisp/protocol";
import type { WispKnowledge } from "./knowledge.server";

/** At most this many actions per reply, and only one page change. */
export const MAX_ACTIONS_PER_REPLY = 6;

const SHOW_VERBS = new Set(["show", "glow", "highlight", "point", "spotlight"]);
const PERCH_VERBS = new Set(["perch", "sit", "land"]);
const OPEN_VERBS = new Set(["open", "go", "navigate", "visit"]);
const CELEBRATE_VERBS = new Set(["celebrate", "confetti", "sparkle", "party", "trick"]);
const PLAY_VERBS = new Set(["play", "game"]);
const HIDE_VERBS = new Set(["hide", "bye", "goodbye", "sleep"]);

/** Where `[[scroll:…]]` may go, and the words a model may use for each. */
const SCROLL_TO: Record<string, WispScroll> = {
	"": "next",
	top: "top",
	start: "top",
	beginning: "top",
	bottom: "bottom",
	end: "bottom",
	next: "next",
	down: "next",
	previous: "previous",
	prev: "previous",
	up: "previous",
	back: "previous",
};

/** `[[play]]`, `[[play:hide]]`, `[[play:hide-and-seek]]`… all mean hide and seek. */
const HIDE_AND_SEEK = /^(?:hide|seek|hide[\s_-]*and[\s_-]*(?:go[\s_-]*)?seek)?$/;

/**
 * A case study's interactive part: one per page, named after what it does
 * (`src/routes/work_.$slug.tsx`). `project-demo` stands for whichever one
 * the project in question has.
 */
export const DEMO_PARTS: readonly string[] = [
	"project-anatomy",
	"project-try-it",
	"project-how-it-works",
];
const PROJECT_PARTS = new Set<string>([...PROJECT_TARGETS, "project-demo"]);

function normalisePath(target: string): string {
	return target
		.toLowerCase()
		.replace(/^https?:\/\/[^/]+/, "")
		.replace(/[?#].*$/, "")
		.replace(/(.)\/$/, "$1");
}

/** Something on the site to fly to: a home section or part, a project card, or a case-study part. */
function spot(kind: "show" | "perch", target: string, knowledge: WispKnowledge) {
	const id = target.toLowerCase().replace(/^\/?#?/, "");
	if (knowledge.sections.has(id) || (HOME_TARGETS as readonly string[]).includes(id)) {
		return { kind, target: id, path: "/" } satisfies WispAction;
	}
	const card = /^project:([a-z0-9-]+)$/.exec(id);
	if (card && knowledge.projects.has(card[1]!)) {
		return { kind, target: id, path: "/work" } satisfies WispAction;
	}
	if (PROJECT_PARTS.has(id)) return { kind, target: id } satisfies WispAction;
	return undefined;
}

/** Validates one model-proposed action against what actually exists on the site. */
export function resolveAction(raw: RawAction, knowledge: WispKnowledge): WispAction | undefined {
	const verb = raw.verb.toLowerCase();
	const target = raw.target.trim();
	const word = target.toLowerCase();

	if (verb === "scroll" && word in SCROLL_TO) return { kind: "scroll", to: SCROLL_TO[word]! };
	if (OPEN_VERBS.has(verb) || SHOW_VERBS.has(verb) || verb === "scroll") {
		const hash = /^\/?#([a-z0-9-]+)$/i.exec(target);
		if (hash) return spot("show", hash[1]!, knowledge);
		const path = normalisePath(target);
		if (path.startsWith("/") && knowledge.paths.has(path)) return { kind: "navigate", href: path };
		const card = /^project:([a-z0-9-]+)$/i.exec(target);
		if (card && OPEN_VERBS.has(verb) && knowledge.projects.has(card[1]!.toLowerCase())) {
			return { kind: "navigate", href: `/work/${card[1]!.toLowerCase()}` };
		}
		return spot("show", path.replace(/^\//, "") || target, knowledge);
	}
	if (PERCH_VERBS.has(verb)) return spot("perch", target, knowledge);
	if (verb === "theme" || verb === "mode") {
		const mode = word.replace(/\s*mode$/, "");
		return mode === "light" || mode === "dark" ? { kind: "theme", mode } : undefined;
	}
	if (verb === "accent" || verb === "color" || verb === "colour") {
		return (ACCENTS as readonly string[]).includes(word)
			? { kind: "accent", accent: word as WispAccent }
			: undefined;
	}
	if (PLAY_VERBS.has(verb))
		return HIDE_AND_SEEK.test(word) ? { kind: "play", game: "hide" } : undefined;
	if (CELEBRATE_VERBS.has(verb)) return { kind: "celebrate" };
	if (HIDE_VERBS.has(verb)) return { kind: "hide" };
	return undefined;
}

/** What the CMS lets Wisp do on the page. */
export interface ActionAllowance {
	/** Opening pages, showing, perching and scrolling (`features.actions`). */
	actions: boolean;
	/** Theme and accent (`features.themeControl`). */
	themeControl: boolean;
	/** Games with the visitor (`motion.playful` with `motion.roam`). On unless false. */
	play?: boolean;
}

type Spot = Extract<WispAction, { kind: "show" | "perch" }>;

/**
 * Tracks the per-reply budget so a runaway reply can't spam navigation or
 * effects: one page change, one scroll, one game and one goodbye, and things
 * shown only where they are (after a page change, on the new page; a case
 * study's parts only on that project's page, and only the parts it has).
 */
export class ActionBudget {
	#count = 0;
	#navigated: string | false = false;
	#once = new Set<WispAction["kind"]>();
	#allow: ActionAllowance;
	/** The visitor's page, when known. */
	#path: string | undefined;

	/** `allow` comes from the CMS; `path` is the page the visitor is on. */
	constructor(allow: ActionAllowance = { actions: true, themeControl: true }, path?: string) {
		this.#allow = allow;
		this.#path = path;
	}

	resolve(raws: readonly RawAction[], knowledge: WispKnowledge): WispAction[] {
		const out: WispAction[] = [];
		for (const raw of raws) {
			if (this.#count >= MAX_ACTIONS_PER_REPLY) break;
			let action = resolveAction(raw, knowledge);
			if (!action || !this.#allowed(action)) continue;
			if (action.kind === "show" || action.kind === "perch") {
				action = this.#onPage(action, knowledge);
				if (!action) continue;
			}
			if (action.kind === "navigate") {
				if (this.#navigated) continue;
				this.#navigated = action.href;
			}
			if (["scroll", "play", "hide"].includes(action.kind)) {
				if (this.#once.has(action.kind)) continue;
				this.#once.add(action.kind);
			}
			this.#count++;
			out.push(action);
		}
		return out;
	}

	#allowed(action: WispAction): boolean {
		switch (action.kind) {
			case "navigate":
			case "show":
			case "perch":
			case "scroll":
				return this.#allow.actions;
			case "theme":
			case "accent":
				return this.#allow.themeControl;
			case "play":
				return this.#allow.play !== false;
			default:
				return true;
		}
	}

	#onPage(action: Spot, knowledge: WispKnowledge): Spot | undefined {
		if (action.path) {
			// After a page change, only things on the new page can be shown.
			return this.#navigated && action.path !== this.#navigated ? undefined : action;
		}
		const page = this.#navigated || this.#path;
		if (page === undefined) return action.target === "project-demo" ? undefined : action;
		const slug = /^\/work\/([a-z0-9-]+)$/.exec(page)?.[1];
		const parts = slug ? knowledge.parts.get(slug) : undefined;
		if (!parts) return undefined;
		if (parts.includes(action.target)) return action;
		if (action.target === "project-demo" || DEMO_PARTS.includes(action.target)) {
			const demo = parts.find((part) => DEMO_PARTS.includes(part));
			return demo ? { ...action, target: demo } : undefined;
		}
		return undefined;
	}
}
