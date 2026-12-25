import { MIC_SAMPLE_RATE } from "./protocol";
import type { DeviceTraits, LocalVoiceAsset } from "./local-voice-policy";

export const MOONSHINE = {
	sampleRate: MIC_SAMPLE_RATE,
	bos: 1,
	eos: 2,
	tokensPerSecond: 6.5,
} as const;

export const LOCAL_EARS_STORAGE_BYTES = 160_000_000;

export function maxTokensFor(samples: number): number {
	return Math.max(8, Math.ceil((samples / MOONSHINE.sampleRate) * MOONSHINE.tokensPerSecond));
}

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

const NAME_FIXES: [RegExp, string][] = [
	[
		/\b(?:sahul|sohail|sohal|sahel|soheil|suhail|sohell|sahil|sohil|so hell|sawhill|sawhole|sohl)\b/gi,
		"Sohel",
	],
	[/^dell me (about|more)\b/i, "Tell me $1"],
	[/\b(?:sottle|sotl|sahol)(?= (?:built|islam|works?|does|made|uses?)\b)/gi, "Sohel"],
	[/\bcloudflow(?= workers\b)/gi, "Cloudflare"],
	[/\btanstak\b/gi, "TanStack"],
	[/\bwhisp\b/gi, "Wisp"],
	[/^(?:thai|tie|high)[,:]? (?:whisper|whisk|whis|wiz|wisk)\b[:,.]?/i, "Hi, Wisp,"],
	[/\b(hi|hey|hello|okay|ok|thanks|thank you),? (?:whisper|whisk|whis|wiz|wisk)\b/gi, "$1, Wisp"],
	[/^whisper\b/i, "Wisp"],
	[/\bsaul(?= islam ?imraa?n\b)/gi, "Sohel"],
	[/\bislam ?imraa?n\b/gi, "Islam Imran"],
	[/\b(?:10|ten|tan)[- ]?stack\b|\btans ?tech\b|\btanstek\b/gi, "TanStack"],
	[/\b(?:cloud ?flare|cloudfla|cloud fla|cloud floor(?= workers))\b/gi, "Cloudflare"],
];

export function normalizeLevel(samples: Float32Array): Float32Array {
	let peak = 0;
	for (const sample of samples) peak = Math.max(peak, Math.abs(sample));
	const gain = peak > 0 ? Math.min(16, 0.7 / peak) : 1;
	return gain > 1 ? samples.map((sample) => sample * gain) : samples;
}

export function fixNames(text: string): string {
	return NAME_FIXES.reduce((out, [pattern, name]) => out.replace(pattern, name), text);
}

export function localEarsAllowed(
	traits: DeviceTraits,
	storage: number = LOCAL_EARS_STORAGE_BYTES,
): boolean {
	if (!traits.capable || traits.saveData) return false;
	if (traits.effectiveType && traits.effectiveType !== "4g") return false;
	if (traits.deviceMemory !== undefined && traits.deviceMemory < 4) return false;
	return traits.freeStorage === undefined || traits.freeStorage >= storage;
}

export interface MoonshineShape {
	layers: number;
	heads: number;
	headDim: number;
}

export interface LocalEarsManifest {
	version: string;
	ort: string;
	model: MoonshineShape;
	files: Record<"encoder.onnx" | "decoder.onnx" | "vocab.json", LocalVoiceAsset>;
}

export function readLocalEarsManifest(value: unknown): LocalEarsManifest | null {
	if (!value || typeof value !== "object") return null;
	const raw = value as { version?: unknown; ort?: unknown; model?: unknown; files?: unknown };
	const safe = (s: unknown): s is string => typeof s === "string" && /^[\w.-]+$/.test(s);
	if (!safe(raw.version) || !safe(raw.ort) || !raw.files || typeof raw.files !== "object") {
		return null;
	}
	const shape = raw.model as Partial<Record<keyof MoonshineShape, unknown>> | undefined;
	const size = (n: unknown, max: number): n is number =>
		typeof n === "number" && Number.isInteger(n) && n > 0 && n <= max;
	if (!size(shape?.layers, 64) || !size(shape.heads, 64) || !size(shape.headDim, 256)) return null;
	const model = { layers: shape.layers, heads: shape.heads, headDim: shape.headDim };
	const files = raw.files as Record<string, { size?: unknown; parts?: unknown }>;
	const out = {} as LocalEarsManifest["files"];
	for (const name of ["encoder.onnx", "decoder.onnx", "vocab.json"] as const) {
		const entry = files[name];
		if (typeof entry?.size !== "number" || entry.size <= 0) return null;
		if (!Array.isArray(entry.parts) || !entry.parts.length || !entry.parts.every(safe)) return null;
		out[name] = { size: entry.size, parts: entry.parts };
	}
	return { version: raw.version, ort: raw.ort, model, files: out };
}
