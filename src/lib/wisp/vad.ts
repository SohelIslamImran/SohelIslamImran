/**
 * Energy voice-activity detector for 20 ms frames of 16 kHz mono audio.
 *
 * - An adaptive noise floor follows the room: it falls quickly and rises slowly,
 *   and only learns while nobody is speaking.
 * - An echo gate learns how loud Wisp's own voice arrives at the microphone
 *   (`coupling`, in dB relative to the playback level) and raises the bar while
 *   Wisp is talking, so its own speech cannot open a turn even when the
 *   browser's echo cancellation does nothing.
 * - Turns need a run of voiced frames to start and a hangover of silence to end.
 * - A short pause first raises `eager`, so the reply can be prepared while the
 *   detector waits to be sure; voice before the hangover ends raises `resume`.
 */

export const FRAME_SAMPLES = 320; // 20 ms at 16 kHz
export const FRAME_MS = 20;

export interface VadOptions {
	/** dB above the noise floor that counts as voice. */
	onsetDb: number;
	/** Absolute floor in dBFS below which nothing counts as voice. */
	minDb: number;
	/** Voiced frames, within `onsetWindow`, needed to start a turn. */
	onsetFrames: number;
	onsetWindow: number;
	/** Silence that ends a turn. */
	hangoverMs: number;
	/** Silence after which the turn is probably over: start preparing the reply. */
	eagerMs: number;
	/** Longer hangover after a short burst, so a pause mid-thought does not cut the visitor off. */
	shortTurnHangoverMs: number;
	/** Extra margin over the learned echo level while Wisp is speaking. */
	echoMarginDb: number;
	/** Frames of continuous voice needed to interrupt Wisp. */
	bargeInFrames: number;
	maxTurnMs: number;
	minVoicedMs: number;
}

export const DEFAULT_VAD: VadOptions = {
	onsetDb: 11,
	minDb: -56,
	onsetFrames: 4,
	onsetWindow: 6,
	hangoverMs: 760,
	eagerMs: 320,
	shortTurnHangoverMs: 1100,
	echoMarginDb: 9,
	bargeInFrames: 14,
	maxTurnMs: 14_000,
	minVoicedMs: 240,
};

export type VadEvent =
	| { type: "start"; preRollFrames: number }
	/** `silentMs`: trailing silence included in the turn so far (trim it before sending). */
	| { type: "eager"; voicedMs: number; durationMs: number; silentMs: number }
	| { type: "resume" }
	| { type: "end"; voicedMs: number; durationMs: number; silentMs: number }
	| { type: "discard" }
	| { type: "barge-in" };

export function frameDb(frame: Float32Array): number {
	let sum = 0;
	for (let i = 0; i < frame.length; i++) sum += frame[i]! * frame[i]!;
	const rms = Math.sqrt(sum / Math.max(1, frame.length));
	return rms > 0 ? 20 * Math.log10(rms) : -120;
}

/** Zero-crossing rate: hiss and clicks cross far more often than voiced speech. */
export function zeroCrossings(frame: Float32Array): number {
	let crossings = 0;
	for (let i = 1; i < frame.length; i++) {
		if (frame[i - 1]! >= 0 !== frame[i]! >= 0) crossings++;
	}
	return crossings / frame.length;
}

export class VoiceActivityDetector {
	readonly options: VadOptions;
	noiseDb = -62;
	/** Mic level minus playback level when only Wisp is audible. */
	coupling = -18;
	inTurn = false;
	#recent: boolean[] = [];
	#silentMs = 0;
	#voicedMs = 0;
	#turnMs = 0;
	#bargeRun = 0;
	#eager = false;

	constructor(options: Partial<VadOptions> = {}) {
		this.options = { ...DEFAULT_VAD, ...options };
	}

	/** Threshold in dBFS for this frame. `playbackDb` is Wisp's output level, or -120 when silent. */
	threshold(playbackDb: number): number {
		const base = Math.max(this.options.minDb, this.noiseDb + this.options.onsetDb);
		if (playbackDb <= -70) return base;
		return Math.max(base, playbackDb + this.coupling + this.options.echoMarginDb);
	}

	/**
	 * Processes one frame. `playbackDb` is the level Wisp is producing right now.
	 * `speaking` says whether Wisp is mid-sentence (turn starts become barge-ins).
	 */
	process(frame: Float32Array, playbackDb = -120, speaking = false): VadEvent | undefined {
		const db = frameDb(frame);
		const zcr = zeroCrossings(frame);
		const threshold = this.threshold(playbackDb);
		const voiced = db > threshold && zcr < 0.42;

		if (!voiced && !this.inTurn) {
			if (playbackDb > -70) {
				// Learn the echo path while only Wisp is audible.
				const observed = db - playbackDb;
				this.coupling += (Math.min(6, observed) - this.coupling) * 0.02;
			} else {
				const rate = db < this.noiseDb ? 0.2 : 0.012;
				this.noiseDb += (Math.max(-90, Math.min(-25, db)) - this.noiseDb) * rate;
			}
		}

		if (speaking) {
			this.#bargeRun = voiced ? this.#bargeRun + 1 : Math.max(0, this.#bargeRun - 2);
			if (this.#bargeRun >= this.options.bargeInFrames) {
				this.#bargeRun = 0;
				this.#beginTurn();
				this.#voicedMs = this.options.bargeInFrames * FRAME_MS;
				return { type: "barge-in" };
			}
			return undefined;
		}
		this.#bargeRun = 0;

		if (!this.inTurn) {
			this.#recent.push(voiced);
			if (this.#recent.length > this.options.onsetWindow) this.#recent.shift();
			if (this.#recent.filter(Boolean).length >= this.options.onsetFrames) {
				this.#beginTurn();
				this.#voicedMs = this.options.onsetFrames * FRAME_MS;
				return { type: "start", preRollFrames: this.options.onsetWindow + 10 };
			}
			return undefined;
		}

		this.#turnMs += FRAME_MS;
		if (voiced) {
			this.#voicedMs += FRAME_MS;
			this.#silentMs = 0;
			if (this.#eager) {
				this.#eager = false;
				return { type: "resume" };
			}
		} else {
			this.#silentMs += FRAME_MS;
		}
		const hangover =
			this.#voicedMs < 700 ? this.options.shortTurnHangoverMs : this.options.hangoverMs;
		if (this.#silentMs >= hangover || this.#turnMs >= this.options.maxTurnMs) {
			const voicedMs = this.#voicedMs;
			const durationMs = this.#turnMs;
			const silentMs = this.#silentMs;
			this.reset();
			if (voicedMs < this.options.minVoicedMs) return { type: "discard" };
			return { type: "end", voicedMs, durationMs, silentMs };
		}
		if (
			!this.#eager &&
			this.#silentMs >= this.options.eagerMs &&
			this.#voicedMs >= this.options.minVoicedMs
		) {
			this.#eager = true;
			return {
				type: "eager",
				voicedMs: this.#voicedMs,
				durationMs: this.#turnMs,
				silentMs: this.#silentMs,
			};
		}
		return undefined;
	}

	#beginTurn() {
		this.inTurn = true;
		this.#eager = false;
		this.#silentMs = 0;
		this.#turnMs = 0;
		this.#recent = [];
	}

	reset() {
		this.inTurn = false;
		this.#recent = [];
		this.#silentMs = 0;
		this.#voicedMs = 0;
		this.#turnMs = 0;
		this.#bargeRun = 0;
		this.#eager = false;
	}
}
