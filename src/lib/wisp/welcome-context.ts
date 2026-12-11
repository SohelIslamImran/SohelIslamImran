import type { ActionAllowance } from "./protocol";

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

export type ArrivalSource = "search" | "social" | "code" | "direct" | "internal" | "elsewhere";

export type Landing =
	| { kind: "home" }
	| { kind: "project"; title: string }
	| { kind: "work" | "story" | "resume" | "notes" | "links" | "other" };

export interface VisitorClock {
	hour: number;
	minute: number;
	weekday: number;
	month: number;
	date: number;
}

export interface WelcomeMemory {
	greeting: string[][];
	spoken: string[][];
}

export interface WelcomeContext {
	firstVisit: boolean;
	visits: number;
	awayMs: number;
	name?: string | undefined;
	chats: number;
	lastProject?: string | undefined;
	clock: VisitorClock;
	landing: Landing;
	source: ArrivalSource;
	touch: boolean;
	theme?: "light" | "dark" | undefined;
	reducedMotion: boolean;
	fromHome: boolean;
	canListen: boolean;
	canLook: boolean;
	allow: ActionAllowance;
	memory: WelcomeMemory;
	ownerLines: readonly string[];
}

const MEMORY_LINES = 4;

export const EMPTY_WELCOME_MEMORY: WelcomeMemory = { greeting: [], spoken: [] };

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

export function remember(
	memory: WelcomeMemory,
	kind: keyof WelcomeMemory,
	keys: readonly string[],
): WelcomeMemory {
	if (!keys.length) return memory;
	return { ...memory, [kind]: [...memory[kind], [...keys]].slice(-MEMORY_LINES) };
}

export function clockOf(date: Date): VisitorClock {
	return {
		hour: date.getHours(),
		minute: date.getMinutes(),
		weekday: date.getDay(),
		month: date.getMonth() + 1,
		date: date.getDate(),
	};
}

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
const GOOGLE_SEARCH = new Set(["google", "www", "m", "gemini", "scholar", "images"]);

function siteName(labels: readonly string[]): string {
	if (labels.length < 2) return labels[0] ?? "";
	const country = labels.at(-1)!.length === 2;
	const secondLevel = /^(?:co|com|org|net|ac|gov|edu|ne|or)$/.test(labels.at(-2)!);
	return labels.length > 2 && country && secondLevel ? labels.at(-3)! : labels.at(-2)!;
}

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
