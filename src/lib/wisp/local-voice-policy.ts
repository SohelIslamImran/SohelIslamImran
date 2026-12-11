export const LOCAL_VOICE_STORAGE_BYTES = 200_000_000;
export const LOCAL_VOICE_MIN_SPEED = 0.85;
export const LOCAL_VOICE_SLOW_RETRY_MS = 7 * 24 * 60 * 60 * 1000;
export const LOCAL_VOICE_SLOW_STRIKES = 2;

export interface DeviceTraits {
	capable: boolean;
	saveData?: boolean;
	effectiveType?: string;
	connectionType?: string;
	downlink?: number;
	rtt?: number;
	mobile?: boolean;
	deviceMemory?: number;
	cores?: number;
	freeStorage?: number;
	slowSince?: number;
	now: number;
}

export type LocalVoiceVerdict =
	| { ok: true }
	| {
			ok: false;
			reason:
				"unsupported" | "save-data" | "slow-network" | "small-device" | "storage" | "too-slow";
	  };

export function localVoiceVerdict(traits: DeviceTraits): LocalVoiceVerdict {
	if (!traits.capable) return { ok: false, reason: "unsupported" };
	if (traits.slowSince !== undefined && traits.now - traits.slowSince < LOCAL_VOICE_SLOW_RETRY_MS) {
		return { ok: false, reason: "too-slow" };
	}
	if (traits.saveData) return { ok: false, reason: "save-data" };
	if (traits.effectiveType && traits.effectiveType !== "4g") {
		return { ok: false, reason: "slow-network" };
	}
	if (traits.deviceMemory !== undefined && traits.deviceMemory < 4) {
		return { ok: false, reason: "small-device" };
	}
	const roomy = traits.deviceMemory !== undefined && traits.deviceMemory >= 8;
	if (traits.cores !== undefined && (traits.cores < 2 || (traits.cores < 4 && !roomy))) {
		return { ok: false, reason: "small-device" };
	}
	if (traits.freeStorage !== undefined && traits.freeStorage < LOCAL_VOICE_STORAGE_BYTES) {
		return { ok: false, reason: "storage" };
	}
	return { ok: true };
}

export function arrivalDownloadAllowed(traits: DeviceTraits, missingBytes: number): boolean {
	if (!localVoiceVerdict(traits).ok) return false;
	if (traits.effectiveType !== "4g") return false;
	if (!(traits.downlink !== undefined && traits.downlink >= ARRIVAL_DOWNLINK)) return false;
	if (!(traits.rtt !== undefined && traits.rtt <= ARRIVAL_RTT)) return false;
	const unmetered =
		traits.connectionType === "wifi" ||
		traits.connectionType === "ethernet" ||
		(traits.connectionType === undefined && traits.mobile === false);
	if (!unmetered) return false;
	if (traits.deviceMemory === undefined || traits.deviceMemory < 4) return false;
	if (traits.cores === undefined || traits.cores < 4) return false;
	return traits.freeStorage === undefined || traits.freeStorage >= missingBytes + ARRIVAL_HEADROOM;
}

const ARRIVAL_DOWNLINK = 10;
const ARRIVAL_RTT = 100;

const ARRIVAL_HEADROOM = 25 * 1024 * 1024;

export interface LocalVoiceAsset {
	size: number;
	parts: string[];
}

export interface LocalVoiceManifest {
	version: string;
	language: string;
	ort: string;
	files: Record<string, LocalVoiceAsset>;
	voices: Record<string, LocalVoiceAsset>;
}

export function readLocalVoiceManifest(value: unknown): LocalVoiceManifest | null {
	if (!value || typeof value !== "object") return null;
	const raw = value as Record<string, unknown>;
	const safe = (s: unknown) => typeof s === "string" && /^[\w.-]+$/.test(s);
	const assets = (group: unknown): Record<string, LocalVoiceAsset> | null => {
		if (!group || typeof group !== "object") return null;
		const out: Record<string, LocalVoiceAsset> = {};
		for (const [name, entry] of Object.entries(group)) {
			const e = entry as { size?: unknown; parts?: unknown };
			if (!safe(name) || typeof e?.size !== "number" || e.size <= 0) return null;
			if (!Array.isArray(e.parts) || !e.parts.length || !e.parts.every(safe)) return null;
			out[name] = { size: e.size, parts: e.parts as string[] };
		}
		return out;
	};
	const files = assets(raw.files);
	const voices = assets(raw.voices);
	if (!safe(raw.version) || !safe(raw.language) || !safe(raw.ort) || !files || !voices) return null;
	return {
		version: raw.version as string,
		language: raw.language as string,
		ort: raw.ort as string,
		files,
		voices,
	};
}
