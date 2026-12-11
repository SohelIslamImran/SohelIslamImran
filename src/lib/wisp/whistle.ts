import type { LocalVoiceAsset } from "./local-voice-policy";

export interface WhistleManifest {
	version: string;
	runtime: string;
	files: Record<"whistle.cact" | "cactus.wasm", LocalVoiceAsset>;
}

export const WHISTLE_STORAGE_BYTES = 40_000_000;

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

export function readWhistleText(output: string): string | null {
	try {
		const parsed = JSON.parse(output) as { text?: unknown };
		if (typeof parsed.text !== "string") return null;
		const text = parsed.text
			.trim()
			.replace(/^["“]+|["”]+$/g, "")
			.trim();
		return text || null;
	} catch {
		return null;
	}
}
