import { MIC_SAMPLE_RATE } from "./protocol";
import type { DeviceTraits, LocalVoiceAsset } from "./local-voice-policy";

/**
 * Wisp's on-device ears: Moonshine Tiny (Useful Sensors, MIT), a 27M-parameter
 * speech recogniser that turns a visitor's utterance into words on their own
 * device. Pure helpers, so the rules are tested; the browser side lives in
 * `components/wisp/local-ears.ts` and its worker.
 */

export const MOONSHINE = {
	sampleRate: MIC_SAMPLE_RATE,
	bos: 1,
	eos: 2,
	layers: 6,
	heads: 8,
	headDim: 36,
	/** Speech rarely runs past this many tokens a second; it caps runaway decoding. */
	tokensPerSecond: 6.5,
} as const;

/** Space the decompressed ears need in Cache Storage, with headroom. */
export const LOCAL_EARS_STORAGE_BYTES = 80_000_000;

/** How many tokens an utterance of `samples` may produce. */
export function maxTokensFor(samples: number): number {
	return Math.max(8, Math.ceil((samples / MOONSHINE.sampleRate) * MOONSHINE.tokensPerSecond));
}

/** Token ids back to text: "▁" marks a space, `<0xNN>` a raw byte. */
export function detokenize(ids: readonly number[], vocab: readonly string[]): string {
	const bytes: number[] = [];
	const encoder = new TextEncoder();
	for (const id of ids) {
		const token = vocab[id];
		if (token === undefined || (token.startsWith("<") && !token.startsWith("<0x"))) continue;
		const byte = /^<0x([0-9A-Fa-f]{2})>$/.exec(token);
		if (byte) bytes.push(Number.parseInt(byte[1]!, 16));
		else bytes.push(...encoder.encode(token.replaceAll("▁", " ")));
	}
	return new TextDecoder().decode(new Uint8Array(bytes)).replace(/\s+/g, " ").trim();
}

/**
 * Names a small recogniser can't know. Its guesses at "Sohel" and "Wisp" are
 * put right, so the brain isn't asked about someone else.
 */
const NAME_FIXES: [RegExp, string][] = [
	[/\b(?:sahul|sohail|sohal|sahel|soheil|suhail|sohell|sahil|sohil|so hell)\b/gi, "Sohel"],
	[/\bwhisp\b/gi, "Wisp"],
	// "Hi" clipped at the start of an utterance comes out as "Thai" or "Tie".
	[/^(?:thai|tie|high)[,:]? whisper\b[:,]?/i, "Hi, Wisp,"],
	[/\b(hi|hey|hello|okay|ok|thanks|thank you),? whisper\b/gi, "$1, Wisp"],
	[/^whisper\b/i, "Wisp"],
	[/\bislam imraan\b/gi, "Islam Imran"],
];

export function fixNames(text: string): string {
	return NAME_FIXES.reduce((out, [pattern, name]) => out.replace(pattern, name), text);
}

/** Whether this device should fetch and run the ears (~21 MB once). Lighter rules than the voice. */
export function localEarsAllowed(traits: DeviceTraits): boolean {
	if (!traits.capable || traits.saveData) return false;
	if (traits.effectiveType && traits.effectiveType !== "4g") return false;
	if (traits.deviceMemory !== undefined && traits.deviceMemory < 2) return false;
	return traits.freeStorage === undefined || traits.freeStorage >= LOCAL_EARS_STORAGE_BYTES;
}

export interface LocalEarsManifest {
	version: string;
	/** Folder of the ONNX Runtime files, under `/wisp-voice/`. */
	ort: string;
	files: Record<"encoder.onnx" | "decoder.onnx" | "vocab.json", LocalVoiceAsset>;
}

/** Reads `/wisp-voice/ears.json`; anything unexpected means "no on-device ears". */
export function readLocalEarsManifest(value: unknown): LocalEarsManifest | null {
	if (!value || typeof value !== "object") return null;
	const raw = value as { version?: unknown; ort?: unknown; files?: unknown };
	const safe = (s: unknown): s is string => typeof s === "string" && /^[\w.-]+$/.test(s);
	if (!safe(raw.version) || !safe(raw.ort) || !raw.files || typeof raw.files !== "object") {
		return null;
	}
	const files = raw.files as Record<string, { size?: unknown; parts?: unknown }>;
	const out = {} as LocalEarsManifest["files"];
	for (const name of ["encoder.onnx", "decoder.onnx", "vocab.json"] as const) {
		const entry = files[name];
		if (typeof entry?.size !== "number" || entry.size <= 0) return null;
		if (!Array.isArray(entry.parts) || !entry.parts.length || !entry.parts.every(safe)) return null;
		out[name] = { size: entry.size, parts: entry.parts };
	}
	return { version: raw.version, ort: raw.ort, files: out };
}
