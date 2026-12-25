export const WISP_MOODS = [
	"neutral",
	"happy",
	"curious",
	"thinking",
	"surprised",
	"shy",
	"proud",
	"laugh",
	"sleepy",
	"sad",
] as const;

export type WispMood = (typeof WISP_MOODS)[number];

export function isWispMood(value: string): value is WispMood {
	return (WISP_MOODS as readonly string[]).includes(value);
}

export const WISP_LIMITS = {
	textChars: 500,
	historyItems: 12,
	historyChars: 600,
	audioSeconds: 15,
	sentences: 8,
	headings: 6,
	headingChars: 80,
	recentPaths: 5,
	actionsDone: 6,
} as const;

export const WISP_TRAIL_PATH = /^\/[A-Za-z0-9\-._~/]*$/;
export const WISP_DEED_TAG = /^\[\[[a-z]+(?::[A-Za-z0-9:/_.-]{1,70})?\]\]$/;

export const MIC_SAMPLE_RATE = 16_000;
export const SPEECH_SAMPLE_RATE = 24_000;

export const PASS_HEADER = "X-Wisp-Pass";

export const FRAME_EVENT = 1;
export const FRAME_SPEECH = 2;
export const FRAME_HEADER_BYTES = 4;
export const FRAME_MAX_PAYLOAD = 0xffffff;

export function encodeFrameHeader(kind: number, length: number): Uint8Array {
	if (length > FRAME_MAX_PAYLOAD) throw new RangeError("frame too large");
	return new Uint8Array([kind, length & 0xff, (length >> 8) & 0xff, (length >> 16) & 0xff]);
}

export interface Frame {
	kind: number;
	payload: Uint8Array;
}

export class FrameReader {
	#buffer = new Uint8Array(0);

	push(chunk: Uint8Array): Frame[] {
		const joined = new Uint8Array(this.#buffer.length + chunk.length);
		joined.set(this.#buffer);
		joined.set(chunk, this.#buffer.length);
		const frames: Frame[] = [];
		let offset = 0;
		while (joined.length - offset >= FRAME_HEADER_BYTES) {
			const length = joined[offset + 1]! | (joined[offset + 2]! << 8) | (joined[offset + 3]! << 16);
			const end = offset + FRAME_HEADER_BYTES + length;
			if (end > joined.length) break;
			frames.push({
				kind: joined[offset]!,
				payload: joined.slice(offset + FRAME_HEADER_BYTES, end),
			});
			offset = end;
		}
		this.#buffer = joined.slice(offset);
		return frames;
	}
}

export const HOME_TARGETS = ["hero", "stack-trace", "contact-email"] as const;
export const PROJECT_TARGETS = [
	"project-title",
	"project-poster",
	"project-facts",
	"project-links",
	"project-overview",
	"project-anatomy",
	"project-numbers",
	"project-how-it-works",
	"project-try-it",
	"project-next",
] as const;

export const ME_TARGETS = ["me-name", "me-praise", "me-remote"] as const;

export const ACCENTS = ["cobalt", "sky", "azure", "tangerine", "violet", "mint"] as const;
export type WispAccent = (typeof ACCENTS)[number];

export const WISP_PAGES = ["/", "/work", "/story", "/resume", "/links", "/field-notes"] as const;

export const WISP_SCROLLS = ["top", "bottom", "next", "previous"] as const;
export type WispScroll = (typeof WISP_SCROLLS)[number];

export const WISP_GAMES = ["hide"] as const;
export type WispGame = (typeof WISP_GAMES)[number];

export type WispAction =
	| { kind: "navigate"; href: string }
	| { kind: "show"; target: string; path?: string }
	| { kind: "perch"; target: string; path?: string }
	| { kind: "scroll"; to: WispScroll }
	| { kind: "theme"; mode: "light" | "dark" }
	| { kind: "accent"; accent: WispAccent }
	| { kind: "celebrate" }
	| { kind: "play"; game: WispGame }
	| { kind: "hide" };

export interface ActionAllowance {
	actions: boolean;
	themeControl: boolean;
	play?: boolean;
}

export function actionSwitch(
	action: WispAction,
	allow: ActionAllowance,
): keyof ActionAllowance | null {
	switch (action.kind) {
		case "navigate":
		case "show":
		case "perch":
		case "scroll":
			return allow.actions ? null : "actions";
		case "theme":
		case "accent":
			return allow.themeControl ? null : "themeControl";
		case "play":
			return allow.play === false ? "play" : null;
		default:
			return null;
	}
}

export const actionAllowed = (action: WispAction, allow: ActionAllowance): boolean =>
	actionSwitch(action, allow) === null;

export type WispErrorCode =
	| "no_speech"
	| "rate_limited"
	| "budget"
	| "visitor_limit"
	| "unavailable"
	| "bad_request"
	| "forbidden"
	| "pass_required";

export type WispVoice = "studio" | "device" | "none";

export type WispEvent =
	| { type: "transcript"; text: string }
	| {
			type: "say";
			index: number;
			text: string;
			mood: WispMood;
			actions: WispAction[];
			voice: WispVoice;
	  }
	| { type: "act"; after: number; actions: WispAction[] }
	| { type: "spoken"; index: number; ok: boolean }
	| { type: "notes"; reason: WispNotesReason; brief?: WispBrief | undefined }
	| { type: "done"; sentences: number }
	| { type: "error"; code: WispErrorCode };

export type WispNotesReason = "budget" | "visitor_limit" | "unavailable";

export interface WispBrief {
	system: string;
	messages: { role: "user" | "assistant"; content: string }[];
}

export function parseWispEvent(text: string): WispEvent | undefined {
	if (!text.trim()) return undefined;
	try {
		const value = JSON.parse(text) as { type?: unknown };
		if (typeof value !== "object" || value === null || typeof value.type !== "string") {
			return undefined;
		}
		return value as WispEvent;
	} catch {
		return undefined;
	}
}

export interface WispHistoryItem {
	role: "visitor" | "wisp";
	text: string;
}

export interface WispContext {
	path: string;
	as?: "sohel" | undefined;
	section?: string | undefined;
	title?: string | undefined;
	targets?: string[] | undefined;
	visitor?: WispVisitor | undefined;
	theme?: "light" | "dark" | undefined;
	accent?: WispAccent | undefined;
	headings?: string[] | undefined;
	recentPaths?: string[] | undefined;
	actionsDone?: string[] | undefined;
}

export interface WispVisitor {
	name?: string | undefined;
	visits?: number | undefined;
	hour?: number | undefined;
}

export const MAX_AUDIO_BASE64 =
	Math.ceil((44 + WISP_LIMITS.audioSeconds * MIC_SAMPLE_RATE * 2) / 3) * 4;

export interface WispTurnRequest {
	text?: string | undefined;
	audio?: string | undefined;
	history: WispHistoryItem[];
	context: WispContext;
	voice: boolean;
	local?: boolean | undefined;
	heard?: boolean | undefined;
	speculative?: boolean | undefined;
	thinks?: boolean | undefined;
}

export const MAX_TURN_BYTES = MAX_AUDIO_BASE64 + 24_000;

export interface WispPassConfig {
	challenge: string | null;
	bits: number;
}

export interface WispPassRequest {
	challenge?: string | undefined;
	nonce?: string | undefined;
}

export interface WispPassGrant {
	pass: string;
	expiresIn: number;
}
