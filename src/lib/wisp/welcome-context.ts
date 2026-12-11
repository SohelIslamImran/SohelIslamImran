import type { ActionAllowance } from "./protocol";

/**
 * What Wisp's welcome knows about this visit (`welcome.ts` composes it), and
 * the small readers that gather it on the device: how the visitor arrived,
 * by kind only (`arrivalSource`), the page they landed on (`landingAt`),
 * their clock (`clockOf`), and the keys of the welcome lines used lately
 * (`WelcomeMemory`), so the next visit opens differently. Nothing here is
 * sent anywhere; the referrer itself is never kept.
 */

/** Small acts the body can do (`LifeAct` in `components/wisp/life.ts`). */
export type WelcomeAct =
	| "wave"
	| "hop"
	| "spin"
	| "blep"
	| "yawn"
	| "stretch"
	| "giggle"
	| "nod"
	| "shy"
	| "sparkle"
	| "peek"
	| "bow";

/** Where the visitor came from, by kind only (`arrivalSource`). */
export type ArrivalSource = "search" | "social" | "code" | "direct" | "internal" | "elsewhere";

/** The page the welcome happens on. */
export type Landing =
	| { kind: "home" }
	| { kind: "project"; title: string }
	| { kind: "work" | "story" | "resume" | "notes" | "links" | "other" };

/** The visitor's own clock. */
export interface VisitorClock {
	hour: number;
	minute: number;
	/** 0 is Sunday. */
	weekday: number;
	/** 1 is January. */
	month: number;
	date: number;
}

/** The keys of the lines Wisp used lately, newest last: one group per line. */
export interface WelcomeMemory {
	greeting: string[][];
	spoken: string[][];
}

export interface WelcomeContext {
	/** Wisp hasn't met this visitor before (on this device). */
	firstVisit: boolean;
	/** This visit's number (`soul.ts`). */
	visits: number;
	/** How long since their last page view, in ms (0 on a first visit). */
	awayMs: number;
	/** A first name they offered on an earlier visit. */
	name?: string | undefined;
	/** Conversations on earlier visits. */
	chats: number;
	/** The title of the last project they looked at, remembered on this device. */
	lastProject?: string | undefined;
	clock: VisitorClock;
	landing: Landing;
	source: ArrivalSource;
	touch: boolean;
	theme?: "light" | "dark" | undefined;
	reducedMotion: boolean;
	/** Wisp woke up out of the headline's full stop. */
	fromHome: boolean;
	/** Some ears can listen today (otherwise the visitor types). */
	canListen: boolean;
	/** A returning visitor can rest the pointer on Wisp to talk (look-to-talk). */
	canLook: boolean;
	/** What the CMS lets Wisp do, so it only suggests what works. */
	allow: ActionAllowance;
	memory: WelcomeMemory;
	/** The owner's own hello lines (CMS `proactive.introLines`): used instead when set. */
	ownerLines: readonly string[];
}

// ── Memory ──────────────────────────────────────────────────────────────

/** How many lines of each kind Wisp remembers. */
const MEMORY_LINES = 4;

export const EMPTY_WELCOME_MEMORY: WelcomeMemory = { greeting: [], spoken: [] };

/** Reads the remembered keys; anything odd starts afresh. */
export function readWelcomeMemory(raw: string | null): WelcomeMemory {
	try {
		const value = raw ? (JSON.parse(raw) as Partial<Record<keyof WelcomeMemory, unknown>>) : null;
		const groups = (list: unknown) =>
			(Array.isArray(list) ? list : [])
				.filter((keys): keys is unknown[] => Array.isArray(keys))
				.map((keys) =>
					keys.filter((key): key is string => typeof key === "string" && key.length <= 40),
				)
				.slice(-MEMORY_LINES);
		return { greeting: groups(value?.greeting), spoken: groups(value?.spoken) };
	} catch {
		return EMPTY_WELCOME_MEMORY;
	}
}

/** The memory with a line just used added (the oldest drops off). */
export function remember(
	memory: WelcomeMemory,
	kind: keyof WelcomeMemory,
	keys: readonly string[],
): WelcomeMemory {
	if (!keys.length) return memory;
	return { ...memory, [kind]: [...memory[kind], [...keys]].slice(-MEMORY_LINES) };
}

// ── Reading the visit ───────────────────────────────────────────────────

export function clockOf(date: Date): VisitorClock {
	return {
		hour: date.getHours(),
		minute: date.getMinutes(),
		weekday: date.getDay(),
		month: date.getMonth() + 1,
		date: date.getDate(),
	};
}

/** The kind of page at a path (a case study's title comes from its page). */
export function landingAt(path: string, projectName?: string): Landing {
	const clean = path.replace(/(.)\/$/, "$1");
	if (clean === "/") return { kind: "home" };
	if (/^\/work\/[^/]+$/.test(clean)) {
		return projectName ? { kind: "project", title: projectName } : { kind: "work" };
	}
	const page = /^\/(work|story|resume|field-notes|links)$/.exec(clean)?.[1];
	if (page === "field-notes") return { kind: "notes" };
	if (page === "work" || page === "story" || page === "resume" || page === "links") {
		return { kind: page };
	}
	return { kind: "other" };
}

const SEARCH = new Set(
	"bing duckduckgo yahoo baidu yandex ecosia kagi startpage qwant naver seznam sogou perplexity chatgpt openai claude phind you brave".split(
		" ",
	),
);
const CODE = new Set(
	"github githubusercontent gitlab bitbucket codeberg sr gitee npmjs jsr pypi crates stackoverflow stackexchange huggingface codepen codesandbox stackblitz replit sourcegraph".split(
		" ",
	),
);
const SOCIAL = new Set(
	"twitter x t linkedin lnkd facebook fb instagram threads reddit ycombinator bsky mastodon mstdn youtube youtu discord slack telegram whatsapp tiktok pinterest producthunt lobste medium dev hashnode substack tumblr xing weibo bilibili vk".split(
		" ",
	),
);
/** Google sends searchers from its own host (or Gemini); mail, docs and the rest are elsewhere. */
const GOOGLE_SEARCH = new Set(["google", "www", "m", "gemini", "scholar", "images"]);

/** A site's own name in a host: `news.ycombinator.com` → ycombinator, `google.co.uk` → google. */
function siteName(labels: readonly string[]): string {
	if (labels.length < 2) return labels[0] ?? "";
	const country = labels.at(-1)!.length === 2;
	const secondLevel = /^(?:co|com|org|net|ac|gov|edu|ne|or)$/.test(labels.at(-2)!);
	return labels.length > 2 && country && secondLevel ? labels.at(-3)! : labels.at(-2)!;
}

/**
 * How the visitor arrived, from the referrer's hostname only: a search
 * engine (or an AI answer engine), a social site, a code host, another page
 * here, nothing (typed, bookmarked, or an app that hides it), or elsewhere.
 * The referrer itself is never kept or sent.
 */
export function arrivalSource(referrer: string, ownHost: string): ArrivalSource {
	if (!referrer) return "direct";
	let url: URL;
	try {
		url = new URL(referrer);
	} catch {
		return "direct";
	}
	const host = url.hostname.toLowerCase().replace(/\.$/, "");
	const bare = (name: string) => name.replace(/^www\./, "");
	if (bare(host) === bare(ownHost.toLowerCase())) return "internal";
	// Android apps say who they are: `android-app://com.linkedin.android`.
	if (url.protocol === "android-app:") {
		if (host.includes("googlequicksearchbox")) return "search";
		const app = host.split(".")[1] ?? "";
		if (SOCIAL.has(app)) return "social";
		return CODE.has(app) ? "code" : "elsewhere";
	}
	const labels = host.split(".");
	const name = siteName(labels);
	if (name === "google") return GOOGLE_SEARCH.has(labels[0]!) ? "search" : "elsewhere";
	if (SEARCH.has(name)) return "search";
	if (CODE.has(name)) return "code";
	if (SOCIAL.has(name)) return "social";
	return "elsewhere";
}
