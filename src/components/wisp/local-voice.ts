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

export type LocalVoiceState =
	"idle" | "deferred" | "downloading" | "loading" | "ready" | "failed" | "slow" | "unsupported";

export interface LocalVoiceDiagnostics {
	state: LocalVoiceState;
	reason?: string;
	speaker: string;
	version?: string;
	threads: number;
	speed?: number;
	cached?: boolean;
	readyMs?: number;
	sentences: number;
}

const CACHE_PREFIX = "wisp-voice-";
const SLOW_KEY = "wisp.localVoice.slow";
const LEGACY_SLOW_KEY = "wisp.localVoice.slowSince";
const STRIKES_KEY = "wisp.localVoice.strikes";
const FAST_KEY = "wisp.localVoice.fastFor";
const WARM_UP = "Hi!";
const SPEED_TEST = "Hello there! It's lovely to meet you. Let me show you around.";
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
		void 0;
	}
}

function rememberSlow(): number {
	try {
		const strikes = (Number(localStorage.getItem(STRIKES_KEY)) || 0) + 1;
		localStorage.removeItem(FAST_KEY);
		localStorage.setItem(SLOW_KEY, JSON.stringify({ at: Date.now(), threads: isolated() }));
		localStorage.setItem(STRIKES_KEY, String(strikes));
		return strikes;
	} catch {
		return 1;
	}
}

function forgetStrikes() {
	try {
		localStorage.removeItem(STRIKES_KEY);
	} catch {
		void 0;
	}
}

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

let visibilityChanges = 0;
if (typeof document !== "undefined") {
	document.addEventListener("visibilitychange", () => visibilityChanges++);
}

function startTiming() {
	return { at: performance.now(), flips: visibilityChanges, hidden: document.hidden };
}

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
	#generation = 0;
	#queue: Promise<unknown> = Promise.resolve();
	#spoken = 0;
	#behindInARow = 0;
	#cacheName = "";
	speed = 1;
	readonly grain = CHUNKING.chunkFrames * FRAME_S;
	charsPerSecond: number | undefined;
	onStateChange?: (state: LocalVoiceState) => void;
	#reason: string | undefined;
	#version: string | undefined;
	#cached: boolean | undefined;
	#startedAt = 0;
	#interested = false;
	#readyMs: number | undefined;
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

	prepare({ cold = true }: { cold?: boolean } = {}): Promise<void> {
		this.#startedAt ||= performance.now();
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
			maxThreads: this.#threads(),
		}) as unknown as PocketVoiceEngine;
		this.#engine = engine;
		await engine.load();
		this.#voiceRef = await engine.loadVoice(this.#speaker);
		if (signal.aborted) throw new Error("disposed");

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
		if (strikes >= LOCAL_VOICE_SLOW_STRIKES && this.#cacheName) {
			await caches.delete(this.#cacheName).catch(() => false);
		}
	}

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

	#judge(text: string, speed: number): boolean {
		const counts = this.#spoken++ > 0 && text.length >= 40 && speed > 0;
		if (counts)
			this.#behindInARow = speed < LOCAL_VOICE_MIN_SPEED * 0.7 ? this.#behindInARow + 1 : 0;
		return this.#behindInARow >= 3;
	}

	stop() {
		this.#generation++;
		if (this.ready) void this.#engine?.stop().catch(() => {});
	}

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
