/**
 * Wire format between the Wisp client and the server. Shared by both sides.
 *
 * Each turn is one request to `POST /api/wisp/turn`: the visitor's words
 * (typed text, or one spoken utterance as a 16 kHz WAV the browser cut out
 * with its own voice detector) plus a little context. The response streams
 * framed binary: JSON events (transcript, sentences, actions) interleaved with
 * 24 kHz PCM16 speech for each sentence. One short request per turn keeps
 * every turn inside a fresh Workers CPU budget and costs nothing while idle.
 *
 * Requests carry a short-lived pass (`X-Wisp-Pass`) that `/api/wisp/pass`
 * issues after a small proof of work (`proof.ts`), so bots cannot cheaply
 * spend Wisp's daily allowance.
 */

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
	/** Longest spoken utterance accepted (the browser cuts turns at 14 s). */
	audioSeconds: 15,
	/** Most sentences in one reply (the CMS reply length picks 4, 6, or 8). */
	sentences: 8,
	/** Section headings in view sent with a turn, and the longest kept. */
	headings: 6,
	headingChars: 80,
	/** Pages seen before the current one, sent with a turn. */
	recentPaths: 5,
	/** Things Wisp already did this visit, as cue tags, sent with a turn. */
	actionsDone: 6,
} as const;

/** A path a turn's context may name in `recentPaths`: plain characters only. */
export const WISP_TRAIL_PATH = /^\/[A-Za-z0-9\-._~/]*$/;
/** A cue tag in a turn's `actionsDone` (`[[show:work]]`, `[[celebrate]]`): it can carry no other words. */
export const WISP_DEED_TAG = /^\[\[[a-z]+(?::[A-Za-z0-9:/_.-]{1,70})?\]\]$/;

/** Microphone audio the client sends: 16 kHz mono signed 16-bit little-endian, in a WAV. */
export const MIC_SAMPLE_RATE = 16_000;
/** Speech the server streams back: 24 kHz mono signed 16-bit little-endian. */
export const SPEECH_SAMPLE_RATE = 24_000;

/** Header carrying the visitor's pass on turn requests. */
export const PASS_HEADER = "X-Wisp-Pass";

/**
 * Response frames: a 4-byte header, then the payload.
 *   byte 0: kind (1 = JSON event, 2 = speech)   bytes 1-3: payload length (uint24 LE)
 * Speech payload: byte 0 is the sentence index, then PCM16.
 */
export const FRAME_EVENT = 1;
export const FRAME_SPEECH = 2;
export const FRAME_HEADER_BYTES = 4;
/** Largest payload a frame can carry. */
export const FRAME_MAX_PAYLOAD = 0xffffff;

export function encodeFrameHeader(kind: number, length: number): Uint8Array {
	if (length > FRAME_MAX_PAYLOAD) throw new RangeError("frame too large");
	return new Uint8Array([kind, length & 0xff, (length >> 8) & 0xff, (length >> 16) & 0xff]);
}

export interface Frame {
	kind: number;
	payload: Uint8Array;
}

/** Reassembles frames from arbitrary stream chunks. */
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

// ── Things Wisp can point at ─────────────────────────────────────────────────

/** Elements marked with `data-wisp-target` on the home page. */
export const HOME_TARGETS = ["hero", "stack-trace", "contact-email"] as const;
/** Elements every project case study has (some only on some projects). */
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

export const ACCENTS = ["cobalt", "sky", "azure", "tangerine", "violet", "mint"] as const;
export type WispAccent = (typeof ACCENTS)[number];

/** The site's pages, as Wisp may open them (see `server/wisp/knowledge.server.ts`). */
export const WISP_PAGES = ["/", "/work", "/story", "/resume", "/links", "/field-notes"] as const;

/** Where Wisp can scroll the page: to either end, or one section down or up. */
export const WISP_SCROLLS = ["top", "bottom", "next", "previous"] as const;
export type WispScroll = (typeof WISP_SCROLLS)[number];

/** Games Wisp can start. `hide`: hide and seek among the page's punctuation. */
export const WISP_GAMES = ["hide"] as const;
export type WispGame = (typeof WISP_GAMES)[number];

export type WispAction =
	| { kind: "navigate"; href: string }
	/**
	 * Fly to an element, circle it, and make it glow. `path` is where the element
	 * lives when it is not on the current page (the client navigates first).
	 */
	| { kind: "show"; target: string; path?: string }
	/**
	 * Fly to an element and sit on it, without the spotlight: the same targets
	 * and `path` rule as `show`. On `contact-email` Wisp becomes the dot in the
	 * email address.
	 */
	| { kind: "perch"; target: string; path?: string }
	/** Scroll the page to the top or the bottom, or one section down (`next`) or up (`previous`). */
	| { kind: "scroll"; to: WispScroll }
	| { kind: "theme"; mode: "light" | "dark" }
	| { kind: "accent"; accent: WispAccent }
	| { kind: "celebrate" }
	/** Start a game with the visitor (`hide`: Wisp hides among the page's punctuation to be found). */
	| { kind: "play"; game: WispGame }
	| { kind: "hide" };

/** What the CMS lets Wisp do on the page. */
export interface ActionAllowance {
	/** Opening pages, showing, perching and scrolling (`features.actions`). */
	actions: boolean;
	/** Theme and accent (`features.themeControl`). */
	themeControl: boolean;
	/** Games with the visitor (`motion.playful` with `motion.roam`). On unless false. */
	play?: boolean;
}

/**
 * The CMS switch that keeps `action` from running, or null when it may run.
 * The one rule for a reply's cues (`server/wisp/actions.server.ts`), the
 * visitor's own commands (`controller.ts`) and the offline notes. Wisp's own
 * goodbyes and celebrations always run.
 */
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

/** Whether the CMS lets Wisp run `action` (`actionSwitch`). */
export const actionAllowed = (action: WispAction, allow: ActionAllowance): boolean =>
	actionSwitch(action, allow) === null;

// ── Server → client ──────────────────────────────────────────────────────────

export type WispErrorCode =
	| "no_speech"
	| "rate_limited"
	/** Wisp's daily AI allowance is spent; it answers from its offline notes until tomorrow. */
	| "budget"
	/** This visitor has had their share for today. */
	| "visitor_limit"
	| "unavailable"
	| "bad_request"
	| "forbidden"
	/** The pass is missing or expired: get a new one and retry. */
	| "pass_required";

/**
 * How a sentence is voiced: `studio` audio follows in speech frames, `device`
 * asks the browser's own (free) voice to read it, `none` is a caption only.
 */
export type WispVoice = "studio" | "device" | "none";

export type WispEvent =
	/** What Wisp heard (spoken turns only). */
	| { type: "transcript"; text: string }
	| {
			type: "say";
			index: number;
			text: string;
			mood: WispMood;
			actions: WispAction[];
			voice: WispVoice;
	  }
	/** Actions to run once sentence `after` has started (or at once with no sentences). */
	| { type: "act"; after: number; actions: WispAction[] }
	/**
	 * Studio audio for this sentence is over. `ok: false`: the stream failed
	 * (before any audio, so use the device voice; or part-way, so show the words).
	 */
	| { type: "spoken"; index: number; ok: boolean }
	/**
	 * This reply comes from Wisp's notes, not the AI. Sent before the reply's
	 * sentences. `budget`, `visitor_limit`: the day's allowance (the site's or
	 * this visitor's) is spent, so the server's ears may stop until tomorrow;
	 * typed and device-heard turns keep coming here. `unavailable`: no brain
	 * answered this time (all resting or failing); the next turn tries again.
	 * `brief`: only when the turn said `thinks`, the prompt the brain would have
	 * had, so the device's own model can answer instead of the notes.
	 */
	| { type: "notes"; reason: WispNotesReason; brief?: WispBrief | undefined }
	| { type: "done"; sentences: number }
	| { type: "error"; code: WispErrorCode };

export type WispNotesReason = "budget" | "visitor_limit" | "unavailable";

/**
 * Wisp's prompt for the device's own model (`notes.brief`): its instructions
 * and what it knows, the recent conversation, then the question with the
 * page's context. Cue syntax as for any brain (`markup.ts`).
 */
export interface WispBrief {
	system: string;
	messages: { role: "user" | "assistant"; content: string }[];
}

/** Parses one JSON event. Unknown shapes are ignored. */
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

// ── Client → server ──────────────────────────────────────────────────────────
// Plain types, so the browser never loads a schema library. The Worker
// validates these shapes with zod in `server/wisp/schemas.server.ts`, which
// checks at compile time that its schemas match these types.

export interface WispHistoryItem {
	role: "visitor" | "wisp";
	text: string;
}

export interface WispContext {
	path: string;
	section?: string | undefined;
	title?: string | undefined;
	/** `data-wisp-target` names present on the page, so Wisp knows what it can show. */
	targets?: string[] | undefined;
	/**
	 * What Wisp remembers about this visitor, kept only in their own browser
	 * (`soul.ts`) and sent with each turn so it can greet them like a friend.
	 */
	visitor?: WispVisitor | undefined;
	/** The theme the visitor sees right now. */
	theme?: "light" | "dark" | undefined;
	/** The site's accent right now. */
	accent?: WispAccent | undefined;
	/** Section headings in view (`WISP_LIMITS.headings`), so Wisp knows what the visitor is reading. */
	headings?: string[] | undefined;
	/** Pages seen before the current one on this visit, oldest first (`WISP_LIMITS.recentPaths`). */
	recentPaths?: string[] | undefined;
	/**
	 * What Wisp already did on the page this visit, newest last, as cue tags
	 * such as `[[show:work]]` (`WISP_LIMITS.actionsDone`), including what
	 * spoken commands did, which never reach the model.
	 */
	actionsDone?: string[] | undefined;
}

export interface WispVisitor {
	/** A first name the visitor told Wisp ("call me Sam"). */
	name?: string | undefined;
	/** How many separate visits, counting this one. */
	visits?: number | undefined;
	/** The visitor's local hour, 0–23 (so "up late?" is about their night, not the server's). */
	hour?: number | undefined;
}

/** Base64 of the longest accepted utterance as a 16 kHz PCM16 WAV. */
export const MAX_AUDIO_BASE64 =
	Math.ceil((44 + WISP_LIMITS.audioSeconds * MIC_SAMPLE_RATE * 2) / 3) * 4;

/** Body of `POST /api/wisp/turn`: exactly one of `text` or `audio`. */
export interface WispTurnRequest {
	text?: string | undefined;
	/** One utterance as a base64 16 kHz mono PCM16 WAV. */
	audio?: string | undefined;
	history: WispHistoryItem[];
	context: WispContext;
	/** The visitor turned sound on (they talked to Wisp or tapped it). */
	voice: boolean;
	/**
	 * The visitor's device speaks with its own on-device voice: send words
	 * only (`device`), no studio audio, and reserve no studio allowance.
	 */
	local?: boolean | undefined;
	/**
	 * `text` was heard (the device's or the browser's speech recognition), not
	 * typed: the server puts misheard names right (`names.ts`) and sends the
	 * corrected words back as a `transcript` event.
	 */
	heard?: boolean | undefined;
	/**
	 * Sent early, on a short pause, and cancelled if the visitor carries on
	 * ("eager"): rate limited apart from finished turns, so cancelled ones
	 * never use up the visitor's turns a minute.
	 */
	speculative?: boolean | undefined;
	/**
	 * The device has a model of its own ready (Chrome's built-in Gemini Nano,
	 * `device-brain.ts`): when no server brain answers, send Wisp's prompt with
	 * the notes (`notes.brief`) so it can answer instead.
	 */
	thinks?: boolean | undefined;
}

/** Largest accepted turn request body in bytes. */
export const MAX_TURN_BYTES = MAX_AUDIO_BASE64 + 24_000;

/** `GET /api/wisp/pass` */
export interface WispPassConfig {
	/**
	 * A signed challenge to solve (see `proof.ts`), or null when no pass is
	 * needed (local development).
	 */
	challenge: string | null;
	/** Leading zero bits the proof needs. */
	bits: number;
}

/** `POST /api/wisp/pass` */
export interface WispPassRequest {
	challenge?: string | undefined;
	nonce?: string | undefined;
}

export interface WispPassGrant {
	pass: string;
	/** Seconds until the pass expires. */
	expiresIn: number;
}
