import {
	LOCAL_VOICE_MIN_SPEED,
	localVoiceVerdict,
	readLocalVoiceManifest,
	type DeviceTraits,
	type LocalVoiceManifest,
} from "../../lib/wisp/local-voice-policy";
import type { WispPocketVoice } from "../../lib/wisp/settings";

/**
 * Wisp's on-device voice: Pocket TTS (Kyutai, CC BY 4.0) running in a Web
 * Worker, so a capable visitor's device speaks every reply itself, at no AI
 * cost, with a natural voice.
 *
 * Lifecycle, all after the visitor's first tap and only on eligible devices
 * (`local-voice-policy.ts`):
 *
 * 1. **Download once, in the background.** The gzipped parts that
 *    `scripts/wisp-voice-assets.ts` put under `/wisp-voice/` are fetched at low
 *    priority, decompressed here, size-checked, and stored in Cache Storage
 *    under the URLs Pocket's worker asks for, so the worker never touches the
 *    network. ~80 MB on the wire; a later visit loads from disk in under a
 *    second.
 * 2. **Load and test.** Pocket starts in its worker, then speaks a warm-up line
 *    silently. A device slower than real time is remembered as too slow for a
 *    month, its cached files are deleted, and Wisp keeps its other voices.
 * 3. **Speak.** Sentences stream out as 24 kHz float chunks into Wisp's audio
 *    graph (`WispAudio.pushSamples`), so the character, playback rate, mouth,
 *    and barge-in all work as with the studio voice.
 *
 * Nothing here is logged or sent anywhere: text goes to the worker only.
 */

export type LocalVoiceState =
	"idle" | "downloading" | "loading" | "ready" | "failed" | "slow" | "unsupported";

const ROOT = "/wisp-voice";
const CACHE_PREFIX = "wisp-voice-";
const SLOW_KEY = "wisp.localVoice.slowSince";
/** The voice version this device already passed the speed test with. */
const FAST_KEY = "wisp.localVoice.fastFor";
/** Wakes up a runtime that already passed the speed test. */
const WARM_UP = "Hi!";
/** Long enough to warm up and to measure real speed. */
const SPEED_TEST = "Hello there! It's lovely to meet you. Let me show you around.";

interface PocketVoiceEngine {
	load(onProgress?: (progress: unknown) => void): Promise<unknown>;
	loadVoice(name: string): Promise<string>;
	generate(
		text: string,
		options: { voice: string; onChunk?: (audio: Float32Array) => void },
	): Promise<{ rtfx: number }>;
	stop(): Promise<void>;
	destroy(): void;
	readonly sampleRate: number;
}

function readSlowSince(): number | undefined {
	try {
		const value = Number(localStorage.getItem(SLOW_KEY));
		return Number.isFinite(value) && value > 0 ? value : undefined;
	} catch {
		return undefined;
	}
}

function passedSpeedTest(version: string): boolean {
	try {
		return localStorage.getItem(FAST_KEY) === version;
	} catch {
		return false;
	}
}

function rememberFast(version: string) {
	try {
		localStorage.setItem(FAST_KEY, version);
	} catch {
		// Private mode: the speed test runs again next visit.
	}
}

function rememberSlow() {
	try {
		localStorage.removeItem(FAST_KEY);
		localStorage.setItem(SLOW_KEY, String(Date.now()));
	} catch {
		// Private mode: the speed test simply runs again next visit.
	}
}

async function deviceTraits(): Promise<DeviceTraits> {
	const nav = navigator as Navigator & {
		connection?: { saveData?: boolean; effectiveType?: string };
		deviceMemory?: number;
	};
	const capable =
		window.isSecureContext &&
		typeof caches !== "undefined" &&
		typeof Worker !== "undefined" &&
		typeof WebAssembly === "object" &&
		typeof DecompressionStream !== "undefined";
	let freeStorage: number | undefined;
	try {
		const estimate = await navigator.storage?.estimate?.();
		if (estimate?.quota !== undefined) freeStorage = estimate.quota - (estimate.usage ?? 0);
	} catch {
		// Unknown: let the download try; a quota error just ends it.
	}
	return {
		capable,
		saveData: nav.connection?.saveData,
		effectiveType: nav.connection?.effectiveType,
		deviceMemory: nav.deviceMemory,
		cores: nav.hardwareConcurrency || undefined,
		freeStorage,
		slowSince: readSlowSince(),
		now: Date.now(),
	};
}

export class LocalVoice {
	#state: LocalVoiceState = "idle";
	#speaker: WispPocketVoice;
	#engine: PocketVoiceEngine | undefined;
	#voiceRef = "";
	#preparing: Promise<void> | undefined;
	#abort = new AbortController();
	/** Bumped by `stop()`: chunks from an older generation are dropped. */
	#generation = 0;
	#queue: Promise<unknown> = Promise.resolve();
	/** Real sentences spoken since loading, and how many in a row fell behind. */
	#spoken = 0;
	#behindInARow = 0;
	onStateChange?: (state: LocalVoiceState) => void;

	constructor(speaker: WispPocketVoice) {
		this.#speaker = speaker;
	}

	get state(): LocalVoiceState {
		return this.#state;
	}

	get ready(): boolean {
		return this.#state === "ready";
	}

	#setState(state: LocalVoiceState) {
		this.#state = state;
		this.onStateChange?.(state);
	}

	/** Starts the background download and load. Safe to call more than once. */
	prepare(): Promise<void> {
		this.#preparing ??= this.#prepare().catch(() => {
			if (this.#state !== "slow" && this.#state !== "unsupported") this.#setState("failed");
			this.#engine?.destroy();
			this.#engine = undefined;
		});
		return this.#preparing;
	}

	async #prepare() {
		const verdict = localVoiceVerdict(await deviceTraits());
		if (!verdict.ok) {
			this.#setState(verdict.reason === "too-slow" ? "slow" : "unsupported");
			return;
		}
		const signal = this.#abort.signal;
		const response = await fetch(`${ROOT}/manifest.json`, { cache: "no-cache", signal });
		const manifest = response.ok ? readLocalVoiceManifest(await response.json()) : null;
		const voice = manifest?.voices[this.#speaker];
		if (!manifest || !voice) {
			this.#setState("unsupported");
			return;
		}

		const cacheName = `${CACHE_PREFIX}${manifest.version}`;
		await this.#dropOldCaches(cacheName);
		const cache = await caches.open(cacheName);
		const base = `${location.origin}${ROOT}/${manifest.version}`;
		const modelBase = `${base}/${manifest.language}`;
		const wanted: [string, (typeof manifest.files)[string]][] = [
			...Object.entries(manifest.files).map(
				([name, asset]) => [`${modelBase}/${name}`, asset] as [string, typeof asset],
			),
			[`${base}/voice-${this.#speaker}.bin`, voice],
		];
		const hits = await Promise.all(wanted.map(([url]) => cache.match(url)));
		const missing = wanted.filter(
			([, asset], i) => Number(hits[i]?.headers.get("content-length")) !== asset.size,
		);
		if (missing.length) {
			this.#setState("downloading");
			// Every part downloads at low priority; files unpack one at a time, so memory
			// peaks near one decompressed file rather than all of them.
			let unpacking = Promise.resolve();
			await Promise.all(
				missing.map(async ([url, asset]) => {
					const packed = await this.#fetchParts(manifest, asset, signal);
					const turn = unpacking.then(() => this.#unpack(cache, url, asset, packed));
					unpacking = turn.catch(() => {});
					await turn;
				}),
			);
			void navigator.storage?.persist?.().catch(() => false);
		}

		this.#setState("loading");
		const { PocketTTS } = await import("pocket-tts-js");
		const engine = new PocketTTS({
			language: manifest.language,
			quantized: true,
			voiceCloning: false,
			modelBaseUrl: base,
			voicesUrl: `${base}/voice-${this.#speaker}.bin`,
			ortBaseUrl: `${location.origin}${ROOT}/${manifest.ort}/`,
			cacheName,
			maxThreads: 4,
		}) as unknown as PocketVoiceEngine;
		this.#engine = engine;
		await engine.load();
		this.#voiceRef = await engine.loadVoice(this.#speaker);
		if (signal.aborted) throw new Error("disposed");

		// The runtime's first run is always slow. A device that already passed
		// the speed test only needs a short wake-up line; the first time, one
		// full sentence warms it up and a second one measures the real speed.
		if (passedSpeedTest(manifest.version)) {
			await engine.generate(WARM_UP, { voice: this.#voiceRef });
		} else {
			await engine.generate(SPEED_TEST, { voice: this.#voiceRef });
			const { rtfx } = await engine.generate(SPEED_TEST, { voice: this.#voiceRef });
			if (signal.aborted) throw new Error("disposed");
			if (!(rtfx >= LOCAL_VOICE_MIN_SPEED)) {
				await this.#giveUpAsSlow(cacheName);
				return;
			}
			rememberFast(manifest.version);
		}
		if (signal.aborted) throw new Error("disposed");
		this.#setState("ready");
	}

	async #fetchParts(
		manifest: LocalVoiceManifest,
		asset: { parts: string[] },
		signal: AbortSignal,
	): Promise<Blob> {
		const parts = await Promise.all(
			asset.parts.map(async (part) => {
				const response = await fetch(`${ROOT}/${manifest.version}/${part}`, {
					signal,
					priority: "low",
				} as RequestInit);
				if (!response.ok) throw new Error(`voice download failed: ${response.status}`);
				return response.blob();
			}),
		);
		return new Blob(parts);
	}

	async #unpack(cache: Cache, url: string, asset: { size: number }, packed: Blob) {
		const stream = packed.stream().pipeThrough(new DecompressionStream("gzip"));
		const bytes = await new Response(stream).arrayBuffer();
		if (bytes.byteLength !== asset.size) throw new Error("voice file is incomplete");
		await cache.put(
			url,
			new Response(bytes, {
				headers: {
					"content-type": "application/octet-stream",
					"content-length": String(bytes.byteLength),
				},
			}),
		);
	}

	async #dropOldCaches(current: string) {
		try {
			const stale = (await caches.keys()).filter(
				(name) => name.startsWith(CACHE_PREFIX) && name !== current,
			);
			await Promise.all(stale.map((name) => caches.delete(name)));
		} catch {
			// Storage unavailable: nothing to clean.
		}
	}

	async #giveUpAsSlow(cacheName: string) {
		rememberSlow();
		this.#engine?.destroy();
		this.#engine = undefined;
		this.#setState("slow");
		await caches.delete(cacheName).catch(() => false);
	}

	/**
	 * Speaks one sentence, streaming chunks as they are made. Calls run one
	 * after another; `stop()` drops everything queued. Resolves with whether
	 * any audio came out and how fast it was made.
	 */
	speak(
		text: string,
		onChunk: (samples: Float32Array, sampleRate: number) => void,
		onStart?: () => void,
	): Promise<{ ok: boolean; behind: boolean }> {
		const generation = this.#generation;
		const run = async () => {
			const engine = this.#engine;
			if (!engine || !this.ready || generation !== this.#generation) {
				return { ok: false, behind: false };
			}
			onStart?.();
			let produced = false;
			try {
				const { rtfx } = await engine.generate(text, {
					voice: this.#voiceRef,
					onChunk: (audio) => {
						if (generation !== this.#generation) return;
						produced = true;
						onChunk(audio, engine.sampleRate);
					},
				});
				return { ok: produced, behind: this.#judge(text, rtfx) };
			} catch {
				return { ok: produced, behind: false };
			}
		};
		const result = this.#queue.then(run, run);
		this.#queue = result;
		return result;
	}

	/**
	 * Whether the voice is falling behind real time (speech would stutter).
	 * Only full sentences on a warm runtime count (the first after loading is
	 * always slower, and short ones are dominated by fixed costs), and it takes
	 * two in a row, so one busy moment doesn't switch a good device off.
	 */
	#judge(text: string, speed: number): boolean {
		const counts = this.#spoken++ > 0 && text.length >= 40 && speed > 0;
		if (counts) this.#behindInARow = speed < 0.9 ? this.#behindInARow + 1 : 0;
		return this.#behindInARow >= 2;
	}

	/** Stops the sentence being made and drops the queue (barge-in, a new turn, close). */
	stop() {
		this.#generation++;
		// Not during the warm-up: interrupting it would spoil the speed test.
		if (this.ready) void this.#engine?.stop().catch(() => {});
	}

	/** A reply came out slower than real time: stop using this device's voice. */
	markSlow() {
		rememberSlow();
		this.stop();
		this.#engine?.destroy();
		this.#engine = undefined;
		this.#setState("slow");
		void this.#dropOldCaches("");
	}

	dispose() {
		this.#abort.abort();
		this.stop();
		this.#engine?.destroy();
		this.#engine = undefined;
	}
}
