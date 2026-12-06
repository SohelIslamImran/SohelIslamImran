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
} as const;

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

export type WispAction =
	| { kind: "navigate"; href: string }
	/**
	 * Fly to an element, circle it, and make it glow. `path` is where the element
	 * lives when it is not on the current page (the client navigates first).
	 */
	| { kind: "show"; target: string; path?: string }
	| { kind: "theme"; mode: "light" | "dark" }
	| { kind: "accent"; accent: WispAccent }
	| { kind: "celebrate" }
	| { kind: "hide" };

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
	/** Studio audio for this sentence is complete; `ok: false` means none came, so use the device voice. */
	| { type: "spoken"; index: number; ok: boolean }
	/**
	 * This reply comes from Wisp's notes, not the AI: the day's allowance is
	 * spent. Sent before the reply's sentences; spoken turns stop working until
	 * tomorrow, typed ones keep getting notes.
	 */
	| { type: "notes"; reason: "budget" | "visitor_limit" }
	| { type: "done"; sentences: number }
	| { type: "error"; code: WispErrorCode };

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
