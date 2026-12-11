import type { LocalVoiceAsset } from "./local-voice-policy";

/**
 * Whistle (Cactus Compute, Apache 2.0): the lighter choice for Wisp's
 * on-device ears, picked in the CMS (`features.deviceEarsModel`). One 16.9 MB
 * model file run by Cactus's own single-threaded WebAssembly engine (0.5 MB
 * gzipped), so it needs no ONNX Runtime and no cross-origin isolation.
 * Pure helpers here; the browser side is `components/wisp/whistle-ears.worker.ts`.
 *
 * Measured against Moonshine Base, the default, on the same clips in headless
 * Chromium and WebKit on an M2 Pro (73 LibriSpeech dev-clean clips, 1,150
 * words; 40 visitor questions in 8 macOS voices, 262 words), word error rate
 * after Wisp's name fixes:
 *
 *                        Moonshine Base     Whistle (+ keywords)
 *   download, gzipped    46 MB + 3 MB ORT   16 MB + 0.5 MB engine
 *   load from cache      1.0–1.8 s          ~0.08 s
 *   LibriSpeech WER      7.4–7.6 %          9.4–9.6 %
 *   visitor WER          8.8–9.9 %          8.8–9.2 % (10.3 % without keywords)
 *   work per audio sec   0.05–0.07 s        0.05–0.08 s
 *
 * Then on accented English (25 Common Voice clips, "India and South Asia",
 * 206 words; contractions and spellings normalised), the accent this site's
 * visitors most often have:
 *
 *                        Moonshine Base     Whistle     server Whisper turbo
 *   South Asian WER      29.1 %             17.5 %      5.3 %
 *
 * (Deepgram Nova-3 on Workers AI scored 4.9 % at ten times Whisper's price.)
 * Moonshine is a little better with native English but far worse with
 * accents, and returned nothing for 3 clips; so Whistle, a third of the
 * download with an instant start, is the default. Both are only for days the
 * server can't listen.
 */

export interface WhistleManifest {
	version: string;
	/** The engine's JavaScript, as an ES module, inside the version folder. */
	runtime: string;
	files: Record<"whistle.cact" | "cactus.wasm", LocalVoiceAsset>;
}

/** Space the decompressed model and engine need in Cache Storage, with headroom. */
export const WHISTLE_STORAGE_BYTES = 40_000_000;

/**
 * Words visitors say that a general model rarely hears, biased while decoding
 * (one per line, as the engine wants). Common words gain nothing, so only
 * names and the site's own vocabulary.
 */
export const WHISTLE_KEYWORDS = [
	"Sohel",
	"Sohel Islam Imran",
	"Wisp",
	"TanStack",
	"Cloudflare Workers",
	"Kuno",
	"React Native",
].join("\n");

const SAFE = /^[\w.-]+$/;

/** Reads `/wisp-voice/whistle.json`; anything unexpected means "no Whistle". */
export function readWhistleManifest(value: unknown): WhistleManifest | null {
	if (!value || typeof value !== "object") return null;
	const raw = value as { version?: unknown; runtime?: unknown; files?: unknown };
	const safe = (s: unknown): s is string => typeof s === "string" && SAFE.test(s);
	if (!safe(raw.version) || !safe(raw.runtime) || !raw.files || typeof raw.files !== "object") {
		return null;
	}
	const files = raw.files as Record<string, { size?: unknown; parts?: unknown }>;
	const out = {} as WhistleManifest["files"];
	for (const name of ["whistle.cact", "cactus.wasm"] as const) {
		const entry = files[name];
		if (typeof entry?.size !== "number" || entry.size <= 0) return null;
		if (!Array.isArray(entry.parts) || !entry.parts.length || !entry.parts.every(safe)) return null;
		out[name] = { size: entry.size, parts: entry.parts };
	}
	return { version: raw.version, runtime: raw.runtime, files: out };
}

/** The engine answers with JSON (`{"text": …}`); null when it heard nothing usable. */
export function readWhistleText(output: string): string | null {
	try {
		const parsed = JSON.parse(output) as { text?: unknown };
		if (typeof parsed.text !== "string") return null;
		// It sometimes wraps an utterance in quotes, or opens one it never closes.
		const text = parsed.text
			.trim()
			.replace(/^["“]+|["”]+$/g, "")
			.trim();
		return text || null;
	} catch {
		return null;
	}
}
