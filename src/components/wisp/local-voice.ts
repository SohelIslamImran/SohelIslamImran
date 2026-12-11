import { blend } from "../../lib/wisp/speech-plan";
import {
	arrivalDownloadAllowed,
	LOCAL_VOICE_MIN_SPEED,
	LOCAL_VOICE_SLOW_STRIKES,
	localVoiceVerdict,
	readLocalVoiceManifest,
	type LocalVoiceAsset,
} from "../../lib/wisp/local-voice-policy";
import type { WispPocketVoice } from "../../lib/wisp/settings";
import {
	ASSET_ROOT as ROOT,
	deviceTraits,
	dropOldCaches,
	fillCache,
	missingFrom,
} from "./asset-cache";

/**
 * Wisp's on-device voice: Pocket TTS (Kyutai, CC BY 4.0) running in a Web
 * Worker, so a capable visitor's device speaks every reply itself, at no AI
 * cost, with a natural voice.
 *
 * Lifecycle, as early as the device allows (`local-voice-policy.ts`): a voice
 * already on the device loads as soon as Wisp wakes; a first download starts
 * on arrival only on a plainly fast, unmetered connection, and otherwise at
 * the visitor's first sign of interest (`prepare({ cold })`):
 *
 * 1. **Download once, in the background.** The gzipped parts that
 *    `scripts/wisp-voice-assets.ts` put under `/wisp-voice/` are fetched at low
 *    priority, decompressed here, size-checked, and stored in Cache Storage
 *    under the URLs Pocket's worker asks for, so the worker never touches the
 *    network. ~80 MB on the wire; a later visit loads from disk in under a
 *    second.
 * 2. **Load and test.** Pocket starts in its worker (on several threads when
 *    the page is cross-origin isolated, which the site's headers arrange),
 *    then speaks a warm-up line silently and measures its speed. A device too
 *    slow to speak smoothly waits a week before trying again, and its files
 *    are deleted only after it proves slow twice (one test can be a busy
 *    moment).
 * 3. **Speak.** Sentences stream out as 24 kHz float chunks into the sentence's
 *    `SpeechTrack`. The track knows this voice's measured speed (`speed`), so
 *    the player starts each sentence once it can play to the end without a
 *    stutter.
 *
 * Nothing here is logged or sent anywhere: text goes to the worker only.
 */

export type LocalVoiceState =
	| "idle"
	/** Not on this device, and not worth downloading until the visitor shows interest. */
	| "deferred"
	| "downloading"
	| "loading"
	| "ready"
	| "failed"
	| "slow"
	| "unsupported";

/** What the on-device voice is doing and why, for `?wisp-debug` and the console. */
export interface LocalVoiceDiagnostics {
	state: LocalVoiceState;
	/** Why it isn't speaking (a policy verdict, an error), when it isn't. */
	reason?: string;
	speaker: string;
	version?: string;
	/** Worker threads ONNX Runtime may use (1 without cross-origin isolation). */
	threads: number;
	/** Audio seconds made per second of work. */
	speed?: number;
	/** The files came from Cache Storage, with nothing downloaded. */
	cached?: boolean;
	/** Milliseconds from prepare() to ready (download, load, warm-up). */
	readyMs?: number;
	/** Sentences spoken since it was ready. */
	sentences: number;
}

const CACHE_PREFIX = "wisp-voice-";
/**
 * A slow verdict, with whether the page had threads when it was made. A
 * verdict made single-threaded is void once the page is cross-origin isolated
 * (threads make Pocket about 3× faster), so a fix to the site's headers, or a
 * browser that gains isolation, never leaves a device on the fallback voice
 * for a week.
 */
const SLOW_KEY = "wisp.localVoice.slow";
/** Before verdicts recorded threads; every one of these predates them, so it is void. */
const LEGACY_SLOW_KEY = "wisp.localVoice.slowSince";
/** Slow verdicts in a row (the files are deleted at `LOCAL_VOICE_SLOW_STRIKES`). */
const STRIKES_KEY = "wisp.localVoice.strikes";
/** The voice version this device already passed the speed test with. */
const FAST_KEY = "wisp.localVoice.fastFor";
/** Wakes up a runtime that already passed the speed test. */
const WARM_UP = "Hi!";
/** Long enough to warm up and to measure real speed. */
const SPEED_TEST = "Hello there! It's lovely to meet you. Let me show you around.";
/**
 * Pocket makes speech 80 ms frame by frame and decodes it to sound in chunks.
 * Its default (3 frames, then 12) sent 0.24 s and then nothing for half a
 * second, so every sentence stuttered after its first word. Small, steady
 * chunks cost almost nothing (the decoder is streaming) and arrive every
 * ~0.1 s on a laptop.
 */
const FRAME_S = 0.08;
const CHUNKING = { firstFrames: 2, chunkFrames: 3 } as const;

interface PocketVoiceEngine {
	load(onProgress?: (progress: unknown) => void): Promise<unknown>;
	loadVoice(name: string): Promise<string>;
	generate(
		text: string,
		options: {
			voice: string;
			onChunk?: (audio: Float32Array) => void;
			firstFrames?: number;
			chunkFrames?: number;
		},
	): Promise<{ rtfx: number }>;
	stop(): Promise<void>;
	destroy(): void;
	readonly sampleRate: number;
}

function isolated(): boolean {
	return typeof crossOriginIsolated !== "undefined" && crossOriginIsolated;
}

function readSlowSince(): number | undefined {
	try {
		if (localStorage.getItem(LEGACY_SLOW_KEY) !== null) {
			localStorage.removeItem(LEGACY_SLOW_KEY);
			localStorage.removeItem(STRIKES_KEY);
		}
		const raw = localStorage.getItem(SLOW_KEY);
		if (!raw) return undefined;
		const verdict = JSON.parse(raw) as { at?: unknown; threads?: unknown };
		const at = Number(verdict.at);
		// Judged without threads, and threads are here now: try again.
		if (verdict.threads === false && isolated()) {
			localStorage.removeItem(SLOW_KEY);
			localStorage.removeItem(STRIKES_KEY);
			return undefined;
		}
		return Number.isFinite(at) && at > 0 ? at : undefined;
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

/**
 * The speed audio arrived at on this device last time (wall clock), so the
 * first sentence is planned well. A new key: the old one held the model's own,
 * more optimistic, speed.
 */
const SPEED_KEY = "wisp.localVoice.arrival";

function readSpeed(): number | undefined {
	try {
		const value = Number(localStorage.getItem(SPEED_KEY));
		return Number.isFinite(value) && value > 0 ? value : undefined;
	} catch {
		return undefined;
	}
}

function rememberFast(version: string, speed: number) {
	try {
		localStorage.setItem(FAST_KEY, version);
		localStorage.setItem(SPEED_KEY, speed.toFixed(2));
	} catch {
		// Private mode: the speed test runs again next visit.
	}
}

/** Records a slow verdict; returns how many there have been in a row. */
function rememberSlow(): number {
	try {
		const strikes = (Number(localStorage.getItem(STRIKES_KEY)) || 0) + 1;
		localStorage.removeItem(FAST_KEY);
		localStorage.setItem(SLOW_KEY, JSON.stringify({ at: Date.now(), threads: isolated() }));
		localStorage.setItem(STRIKES_KEY, String(strikes));
		return strikes;
	} catch {
		// Private mode: the speed test simply runs again next visit.
		return 1;
	}
}

function forgetStrikes() {
	try {
		localStorage.removeItem(STRIKES_KEY);
	} catch {
		// Nothing to forget.
	}
}

/** Resolves once the page is visible (at once if it is), or when `signal` aborts. */
function whenVisible(signal: AbortSignal): Promise<void> {
	if (document.visibilityState === "visible" || signal.aborted) return Promise.resolve();
	return new Promise((resolve) => {
		const done = () => {
			if (document.visibilityState !== "visible" && !signal.aborted) return;
			document.removeEventListener("visibilitychange", done);
			signal.removeEventListener("abort", done);
			resolve();
		};
		document.addEventListener("visibilitychange", done);
		signal.addEventListener("abort", done);
	});
}

/** Times the page has been hidden or shown: a timing that spans one measured a throttled tab. */
let visibilityChanges = 0;
if (typeof document !== "undefined") {
	document.addEventListener("visibilitychange", () => visibilityChanges++);
}

/** When a timing began, to tell later whether it is worth anything. */
function startTiming() {
	return { at: performance.now(), flips: visibilityChanges, hidden: document.hidden };
}

/**
 * Audio seconds that arrived per wall-clock second since `began`, or 0 if
 * the page was hidden at any point (background tabs are throttled).
 */
function wallSpeed(seconds: number, began: ReturnType<typeof startTiming>): number {
	if (began.hidden || document.hidden || began.flips !== visibilityChanges) return 0;
	const elapsed = (performance.now() - began.at) / 1000;
	return elapsed > 0 ? seconds / elapsed : 0;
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
	/** Real sentences spoken since loading, and how many in a row fell far behind. */
	#spoken = 0;
	#behindInARow = 0;
	#cacheName = "";
	/** Audio seconds made per wall-clock second, as measured (the speech player plans with it). */
	speed = 1;
	/** Seconds of audio in each chunk the speech player receives. */
	readonly grain = CHUNKING.chunkFrames * FRAME_S;
	/** Characters per audio second, as measured (for estimating a sentence's length). */
	charsPerSecond: number | undefined;
	onStateChange?: (state: LocalVoiceState) => void;
	#reason: string | undefined;
	#version: string | undefined;
	#cached: boolean | undefined;
	#startedAt = 0;
	/** The visitor has shown interest: a missing voice may download now. */
	#interested = false;
	#readyMs: number | undefined;
	/** Download progress, 0–1, while the voice's files arrive. */
	onProgress?: (fraction: number) => void;

	constructor(speaker: WispPocketVoice) {
		this.#speaker = speaker;
	}

	get state(): LocalVoiceState {
		return this.#state;
	}

	get ready(): boolean {
		return this.#state === "ready";
	}

	#setState(state: LocalVoiceState, reason?: string) {
		this.#state = state;
		this.#reason = reason;
		if (state === "ready") this.#readyMs = Math.round(performance.now() - this.#startedAt);
		this.onStateChange?.(state);
	}

	#threads(): number {
		return isolated() ? Math.max(1, Math.min(4, (navigator.hardwareConcurrency || 4) - 1)) : 1;
	}

	get diagnostics(): LocalVoiceDiagnostics {
		return {
			state: this.#state,
			...(this.#reason && { reason: this.#reason }),
			speaker: this.#speaker,
			...(this.#version && { version: this.#version }),
			threads: this.#threads(),
			...(this.#state === "ready" && { speed: Number(this.speed.toFixed(2)) }),
			...(this.#cached !== undefined && { cached: this.#cached }),
			...(this.#readyMs !== undefined && { readyMs: this.#readyMs }),
			sentences: this.#spoken,
		};
	}

	/**
	 * Starts the background load. Safe to call more than once. Without `cold`,
	 * a voice that isn't on the device yet downloads only on a plainly fast,
	 * unmetered connection (`arrivalDownloadAllowed`); otherwise it waits in
	 * "deferred" for a call with `cold`, the visitor's sign of interest.
	 */
	prepare({ cold = true }: { cold?: boolean } = {}): Promise<void> {
		this.#startedAt ||= performance.now();
		// Interest arriving while an arrival check is still running counts: the
		// check reads it at the moment it decides.
		if (cold) this.#interested = true;
		this.#preparing ??= this.#prepare().catch((error: unknown) => {
			if (this.#state !== "slow" && this.#state !== "unsupported") {
				this.#setState("failed", error instanceof Error ? error.message : String(error));
			}
			this.#engine?.destroy();
			this.#engine = undefined;
		});
		return this.#preparing;
	}

	async #prepare() {
		const traits = await deviceTraits(readSlowSince());
		const verdict = localVoiceVerdict(traits);
		// A device that can't run it, or proved too slow lately, never loads it.
		if (!verdict.ok && (verdict.reason === "too-slow" || verdict.reason === "unsupported")) {
			this.#setState(verdict.reason === "too-slow" ? "slow" : "unsupported", verdict.reason);
			return;
		}
		const signal = this.#abort.signal;
		const response = await fetch(`${ROOT}/manifest.json`, { cache: "no-cache", signal });
		const manifest = response.ok ? readLocalVoiceManifest(await response.json()) : null;
		const voice = manifest?.voices[this.#speaker];
		if (!manifest || !voice) {
			this.#setState(
				"unsupported",
				manifest ? "no such speaker" : `no manifest (${response.status})`,
			);
			return;
		}
		this.#version = manifest.version;

		const cacheName = `${CACHE_PREFIX}${manifest.version}`;
		// Only looked into if it is there: opening one would leave an empty cache
		// behind on a device that never downloads the voice.
		const stored = (await caches.has(cacheName)) ? await caches.open(cacheName) : undefined;
		const base = `${location.origin}${ROOT}/${manifest.version}`;
		const modelBase = `${base}/${manifest.language}`;
		const wanted: [string, LocalVoiceAsset][] = [
			...Object.entries(manifest.files).map(
				([name, asset]) => [`${modelBase}/${name}`, asset] as [string, LocalVoiceAsset],
			),
			[`${base}/voice-${this.#speaker}.bin`, voice],
		];
		this.#cacheName = cacheName;
		// Already on the device: load it, whatever the connection. Otherwise the
		// download has to be worth it, and on arrival plainly harmless.
		const missing = stored ? await missingFrom(stored, wanted) : wanted;
		if (missing.length) {
			if (!verdict.ok) {
				this.#setState("unsupported", verdict.reason);
				return;
			}
			const bytes = missing.reduce((sum, [, asset]) => sum + asset.size, 0);
			if (!this.#interested && !arrivalDownloadAllowed(traits, bytes)) {
				this.#preparing = undefined;
				this.#startedAt = 0;
				this.#setState("deferred", "waits for the visitor's interest");
				return;
			}
		}
		const fetched = await fillCache(
			stored ?? (await caches.open(cacheName)),
			manifest.version,
			wanted,
			signal,
			() => this.#setState("downloading"),
			(fraction) => this.onProgress?.(fraction),
		);

		this.#cached = !fetched;
		// Older versions go once this one is whole.
		void dropOldCaches(CACHE_PREFIX, cacheName);
		this.#setState("loading");
		const { PocketTTS } = await import("pocket-tts-js");
		if (signal.aborted) throw new Error("disposed");
		const engine = new PocketTTS({
			language: manifest.language,
			quantized: true,
			voiceCloning: false,
			modelBaseUrl: base,
			voicesUrl: `${base}/voice-${this.#speaker}.bin`,
			ortBaseUrl: `${location.origin}${ROOT}/${manifest.ort}/`,
			cacheName,
			// Threads only exist on a cross-origin isolated page; leave a core for the page.
			maxThreads: this.#threads(),
		}) as unknown as PocketVoiceEngine;
		this.#engine = engine;
		await engine.load();
		this.#voiceRef = await engine.loadVoice(this.#speaker);
		if (signal.aborted) throw new Error("disposed");

		// The runtime's first run is always slow. A device that already passed
		// the speed test only needs a short wake-up line; the first time, one
		// full sentence warms it up (a short one leaves it measuring ~35% slow)
		// and a second one measures the real speed.
		// Measured where the visitor is: a background tab is throttled, and would
		// record a fast device as too slow for a week.
		await whenVisible(signal);
		if (signal.aborted) throw new Error("disposed");
		if (passedSpeedTest(manifest.version)) {
			await engine.generate(WARM_UP, { voice: this.#voiceRef, ...CHUNKING });
			this.speed = readSpeed() ?? this.speed;
		} else {
			await engine.generate(SPEED_TEST, { voice: this.#voiceRef, ...CHUNKING });
			let samples = 0;
			const began = startTiming();
			const { rtfx } = await engine.generate(SPEED_TEST, {
				voice: this.#voiceRef,
				...CHUNKING,
				onChunk: (audio) => (samples += audio.length),
			});
			if (signal.aborted) throw new Error("disposed");
			if (!(rtfx >= LOCAL_VOICE_MIN_SPEED)) {
				this.speed = rtfx;
				await this.#giveUpAsSlow();
				return;
			}
			const seconds = samples / engine.sampleRate;
			// The verdict is on the model's own speed; playback is planned on what
			// really arrives (start-up, messages, and yields included: ~10% less).
			const arrived = wallSpeed(seconds, began);
			this.speed = arrived > 0 ? Math.min(rtfx, arrived) : rtfx * 0.9;
			if (seconds > 0) this.charsPerSecond = SPEED_TEST.length / seconds;
			rememberFast(manifest.version, this.speed);
			forgetStrikes();
		}
		if (signal.aborted) throw new Error("disposed");
		this.#setState("ready");
	}

	async #giveUpAsSlow() {
		const strikes = rememberSlow();
		this.#engine?.destroy();
		this.#engine = undefined;
		this.#setState("slow", `speed test ${this.speed.toFixed(2)}× < ${LOCAL_VOICE_MIN_SPEED}×`);
		// Keep the files for one more try unless this device has been slow before.
		if (strikes >= LOCAL_VOICE_SLOW_STRIKES && this.#cacheName) {
			await caches.delete(this.#cacheName).catch(() => false);
		}
	}

	/**
	 * Speaks one sentence, streaming chunks as they are made. Calls run one
	 * after another; `stop()` drops everything queued. Resolves with whether
	 * any audio came out, whether the whole sentence was made, and whether it
	 * fell behind real time.
	 */
	speak(
		text: string,
		onChunk: (samples: Float32Array, sampleRate: number) => void,
		onStart?: () => void,
	): Promise<{ ok: boolean; complete: boolean; behind: boolean }> {
		const generation = this.#generation;
		const run = async () => {
			const engine = this.#engine;
			if (!engine || !this.ready || generation !== this.#generation) {
				return { ok: false, complete: false, behind: false };
			}
			onStart?.();
			let produced = false;
			let samples = 0;
			const began = startTiming();
			try {
				const { rtfx } = await engine.generate(text, {
					voice: this.#voiceRef,
					...CHUNKING,
					onChunk: (audio) => {
						if (generation !== this.#generation) return;
						produced = true;
						samples += audio.length;
						onChunk(audio, engine.sampleRate);
					},
				});
				const arrived = wallSpeed(samples / engine.sampleRate, began);
				if (text.length >= 24 && arrived > 0 && generation === this.#generation) {
					this.speed = blend(this.speed, arrived);
					this.charsPerSecond = blend(
						this.charsPerSecond,
						text.length / (samples / engine.sampleRate),
					);
				}
				// Stopped part-way (`stop()`) is not a whole sentence either.
				const complete = generation === this.#generation;
				return { ok: produced, complete, behind: this.#judge(text, rtfx) };
			} catch {
				return { ok: produced, complete: false, behind: false };
			}
		};
		const result = this.#queue.then(run, run);
		this.#queue = result;
		return result;
	}

	/**
	 * Whether the voice has fallen so far behind real time that sentences
	 * would wait too long to start. (A little behind is fine: the player
	 * buffers.) Only full sentences on a warm runtime count, and it takes three
	 * in a row, so one busy moment doesn't switch a good device off.
	 */
	#judge(text: string, speed: number): boolean {
		const counts = this.#spoken++ > 0 && text.length >= 40 && speed > 0;
		if (counts)
			this.#behindInARow = speed < LOCAL_VOICE_MIN_SPEED * 0.7 ? this.#behindInARow + 1 : 0;
		return this.#behindInARow >= 3;
	}

	/** Stops the sentence being made and drops the queue (barge-in, a new turn, close). */
	stop() {
		this.#generation++;
		// Not during the warm-up: interrupting it would spoil the speed test.
		if (this.ready) void this.#engine?.stop().catch(() => {});
	}

	/** A reply came out slower than real time: stop using this device's voice. */
	markSlow() {
		const strikes = rememberSlow();
		this.stop();
		this.#engine?.destroy();
		this.#engine = undefined;
		this.#setState("slow", "fell behind real time while speaking");
		if (strikes >= LOCAL_VOICE_SLOW_STRIKES) void dropOldCaches(CACHE_PREFIX, "");
	}

	dispose() {
		this.#abort.abort();
		this.stop();
		this.#engine?.destroy();
		this.#engine = undefined;
	}
}
