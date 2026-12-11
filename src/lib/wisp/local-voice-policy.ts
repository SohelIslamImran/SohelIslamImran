/**
 * Whether a visitor's device should fetch and run Wisp's on-device voice
 * (Pocket TTS, ~80 MB once). Pure, so the rules are tested; the browser reads
 * the traits in `components/wisp/local-voice.ts`.
 *
 * The download is never worth it on a metered or slow connection, a device
 * that asked to save data, a small device, or one that already proved too
 * slow to speak in real time (remembered for a while, so it isn't retried on
 * every visit).
 */

/** Space the decompressed voice needs in Cache Storage, with headroom. */
export const LOCAL_VOICE_STORAGE_BYTES = 200_000_000;
/**
 * Below this speed (audio seconds per second of work) a sentence would wait
 * too long before it starts. Above it the speech player buffers just enough
 * that nothing stutters (`speech-plan.ts`), so a device a little slower than
 * real time still speaks smoothly, only after a slightly longer breath.
 */
export const LOCAL_VOICE_MIN_SPEED = 0.85;
/** How long a device that was too slow waits before trying again. */
export const LOCAL_VOICE_SLOW_RETRY_MS = 7 * 24 * 60 * 60 * 1000;
/**
 * Slow verdicts in a row before the downloaded voice is deleted. One slow
 * test can be a busy moment (a first visit compiling the page, a hot phone);
 * the files stay cached and the next visit tests again.
 */
export const LOCAL_VOICE_SLOW_STRIKES = 2;

export interface DeviceTraits {
	/** Secure context with Cache Storage, Workers, WebAssembly, and DecompressionStream. */
	capable: boolean;
	saveData?: boolean;
	/** Network Information API `effectiveType` (Chromium only). */
	effectiveType?: string;
	/** Network Information API `type` ("wifi", "cellular"…; Chromium on Android only). */
	connectionType?: string;
	/** Network Information API `downlink`, Mbps (Chromium; capped at 10). */
	downlink?: number;
	/** Network Information API `rtt`, ms (Chromium; rounded to 25). */
	rtt?: number;
	/** A phone or tablet (`userAgentData.mobile`, else a coarse pointer). */
	mobile?: boolean;
	/** Device memory in GB (Chromium only, rounded down, capped at 8). */
	deviceMemory?: number;
	cores?: number;
	/** Free Cache Storage quota in bytes, when the browser reports it. */
	freeStorage?: number;
	/** When a previous attempt found this device too slow (ms since epoch). */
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
	// Fewer than four cores is a small device, unless it also reports plenty of memory:
	// privacy browsers (Brave) report a random, lower core count on big machines.
	// The speed test is the real judge; this only spares weak devices the download.
	const roomy = traits.deviceMemory !== undefined && traits.deviceMemory >= 8;
	if (traits.cores !== undefined && (traits.cores < 2 || (traits.cores < 4 && !roomy))) {
		return { ok: false, reason: "small-device" };
	}
	if (traits.freeStorage !== undefined && traits.freeStorage < LOCAL_VOICE_STORAGE_BYTES) {
		return { ok: false, reason: "storage" };
	}
	return { ok: true };
}

/**
 * Whether the voice may download before the visitor shows any interest (on
 * arrival), when it isn't on the device yet. Only on plain evidence of a fast,
 * unmetered connection and a roomy device: the browser must say the
 * connection is fast (`effectiveType`, `downlink` and `rtt`, Chromium) and unmetered (`type` says
 * wifi or ethernet, or, where browsers never say, the device is plainly not
 * a phone or tablet), with memory, cores and storage to spare. Everywhere else it waits for a sign of
 * interest (the pointer on Wisp, focus, a tap), and a voice already on the
 * device loads at once regardless.
 */
export function arrivalDownloadAllowed(traits: DeviceTraits, missingBytes: number): boolean {
	if (!localVoiceVerdict(traits).ok) return false;
	// "4g" only means better than about 0.7 Mbps; the voice is ~80 MB. Chromium
	// reports at most 10 Mbps, so that, with a quick round trip, is the bar.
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

/** Mbps (the most Chromium reports) and ms an arrival download needs. */
const ARRIVAL_DOWNLINK = 10;
const ARRIVAL_RTT = 100;

/** Storage left over after an arrival download. */
const ARRIVAL_HEADROOM = 25 * 1024 * 1024;

/** One file of the voice as `scripts/wisp-voice-assets.ts` writes it. */
export interface LocalVoiceAsset {
	/** Decompressed size in bytes. */
	size: number;
	/** Gzipped parts, in order, relative to the version folder. */
	parts: string[];
}

export interface LocalVoiceManifest {
	version: string;
	language: string;
	/** Folder of the ONNX Runtime files, under `/wisp-voice/`. */
	ort: string;
	files: Record<string, LocalVoiceAsset>;
	voices: Record<string, LocalVoiceAsset>;
}

/** Reads `/wisp-voice/manifest.json`; anything unexpected means "no on-device voice". */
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
