/**
 * Energy voice-activity detector for 20 ms frames of 16 kHz mono audio.
 *
 * - An adaptive noise floor follows the room: it falls quickly and rises slowly,
 *   and only learns while nobody is speaking.
 * - An echo gate learns how loud Wisp's own voice arrives at the microphone
 *   (`coupling`, in dB relative to the playback level) and raises the bar while
 *   Wisp is talking, so its own speech cannot open a turn even when the
 *   browser's echo cancellation does nothing.
 * - Loudness alone isn't voice: a voice has a pitch, so a frame only counts as
 *   speech when it is also periodic (`periodicity`). Knocks, keys, rustling,
 *   fans, and traffic are loud but not pitched, so they never open a turn or
 *   interrupt Wisp.
 * - Once the visitor has spoken, the detector knows how loud their voice is at
 *   the microphone; voices well below that (someone across the room, a TV) are
 *   not the visitor.
 * - Turns need a run of speech frames to start and a hangover of silence to end.
 * - A short pause first raises `eager`, so the reply can be prepared while the
 *   detector waits to be sure; voice before the hangover ends raises `resume`.
 * - Interrupting Wisp takes about 0.3 s of clear, close speech within 0.6 s. The
 *   first moment of it raises `duck` (Wisp lowers its voice, as a person pauses
 *   when someone starts to speak); if it doesn't turn into speech, `unduck`.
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
	/** How periodic (0–1) a loud frame must be to count as voice. */
	voicingMin: number;
	/** Frames of clear speech, within the last `bargeWindow`, needed to interrupt Wisp. */
	bargeInFrames: number;
	bargeWindow: number;
	/** Frames of clear speech after which Wisp lowers its voice while the detector makes sure. */
	duckFrames: number;
	/** Once the visitor's level is known: voices this far below it don't interrupt Wisp (dB). */
	nearDb: number;
	/** …voices this far below it don't open a turn (dB). */
	farDb: number;
	/** …and a whole turn this far below it on average was someone else (dB). */
	farTurnDb: number;
	maxTurnMs: number;
	/** Speech (not just sound) a turn needs, or it is discarded. */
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
	voicingMin: 0.5,
	bargeInFrames: 15,
	bargeWindow: 30,
	duckFrames: 6,
	nearDb: 8,
	farDb: 15,
	farTurnDb: 11,
	maxTurnMs: 14_000,
	minVoicedMs: 240,
};

/** Unpitched sound right after speech (consonants, a trailing breath) still belongs to the turn. */
const TAIL_FRAMES = 12;

export type VadEvent =
	| { type: "start"; preRollFrames: number }
	/** `silentMs`: trailing silence included in the turn so far (trim it before sending). */
	| { type: "eager"; voicedMs: number; durationMs: number; silentMs: number }
	| { type: "resume" }
	| { type: "end"; voicedMs: number; durationMs: number; silentMs: number }
	| { type: "discard" }
	/** Someone may be talking over Wisp: lower its voice while the detector makes sure. */
	| { type: "duck" }
	/** It wasn't speech after all: Wisp's voice back up. */
	| { type: "unduck" }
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

const decimated = new Float32Array(FRAME_SAMPLES);
const MIN_LAG = 20; // 400 Hz at 8 kHz
const MAX_LAG = 114; // 70 Hz

/**
 * How periodic a stretch of 16 kHz audio is, 0–1: the normalised
 * autocorrelation at the strongest pitch-like lag (70–400 Hz), worked out at
 * 8 kHz after a pre-emphasis filter, so rumble and hum don't look pitched. A
 * vowel scores about 0.7–0.95; hiss, clicks, and rustling about 0.1–0.3. Only
 * a true peak counts, never the edge of the range.
 */
export function periodicity(samples: Float32Array): number {
	const n = Math.min(decimated.length, samples.length >> 1);
	let last = 0;
	for (let i = 0; i < n; i++) {
		const x = (samples[2 * i]! + samples[2 * i + 1]!) * 0.5;
		decimated[i] = x - 0.95 * last;
		last = x;
	}
	const r = (lag: number) => {
		let xy = 0;
		let xx = 0;
		let yy = 0;
		for (let i = 0; i + lag < n; i++) {
			const a = decimated[i]!;
			const b = decimated[i + lag]!;
			xy += a * b;
			xx += a * a;
			yy += b * b;
		}
		return xx > 0 && yy > 0 ? xy / Math.sqrt(xx * yy) : 0;
	};
	let best = 0;
	let before = r(MIN_LAG - 1);
	let here = r(MIN_LAG);
	for (let lag = MIN_LAG; lag <= MAX_LAG; lag++) {
		const after = r(lag + 1);
		if (here > best && here >= before && here >= after) best = here;
		before = here;
		here = after;
	}
	return best;
}

export class VoiceActivityDetector {
	readonly options: VadOptions;
	noiseDb = -62;
	/** Mic level minus playback level when only Wisp is audible. */
	coupling = -18;
	/** How loud the visitor's voice reaches the microphone (dBFS), once they have spoken. */
	voiceDb: number | undefined;
	inTurn = false;
	#recent: boolean[] = [];
	#silentMs = 0;
	#voicedMs = 0;
	#speechMs = 0;
	#sinceSpeech = TAIL_FRAMES + 1;
	#levelSum = 0;
	#levelFrames = 0;
	#turnMs = 0;
	/** Clear speech over Wisp in the last `bargeWindow` frames. */
	#barge: boolean[] = [];
	#bargeCount = 0;
	#ducked = false;
	#eager = false;
	/** The last frame, so pitch is measured over 40 ms (two periods of a low voice). */
	#window = new Float32Array(FRAME_SAMPLES * 2);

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
		const threshold = this.threshold(playbackDb);
		const window = this.#window;
		window.copyWithin(0, FRAME_SAMPLES);
		window.set(frame.subarray(0, FRAME_SAMPLES), FRAME_SAMPLES);
		// Loud enough to matter, then (only then, it costs a little) pitched like a voice.
		const voiced = db > threshold && zeroCrossings(frame) < 0.42;
		const pitched = voiced && periodicity(window) >= this.options.voicingMin;
		const known = this.voiceDb;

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
			// Only a clear voice over Wisp's own echo, close to the microphone, may talk over it.
			const clear = pitched && (known === undefined || db >= known - this.options.nearDb);
			this.#barge.push(clear);
			if (clear) this.#bargeCount++;
			if (this.#barge.length > this.options.bargeWindow && this.#barge.shift()) this.#bargeCount--;
			if (this.#bargeCount >= this.options.bargeInFrames) {
				this.#clearBarge();
				this.#beginTurn();
				this.#voicedMs = this.options.bargeInFrames * FRAME_MS;
				this.#speechMs = this.#voicedMs;
				this.#sinceSpeech = 0;
				return { type: "barge-in" };
			}
			if (!this.#ducked && this.#bargeCount >= this.options.duckFrames) {
				this.#ducked = true;
				return { type: "duck" };
			}
			if (this.#ducked && this.#bargeCount === 0) {
				this.#ducked = false;
				return { type: "unduck" };
			}
			return undefined;
		}
		// Wisp finished on its own (its voice is back to normal with the next sentence).
		this.#clearBarge();

		const speech = pitched && (known === undefined || db >= known - this.options.farDb);
		this.#sinceSpeech = speech ? 0 : this.#sinceSpeech + 1;
		if (!this.inTurn) {
			this.#recent.push(speech);
			if (this.#recent.length > this.options.onsetWindow) this.#recent.shift();
			if (this.#recent.filter(Boolean).length >= this.options.onsetFrames) {
				this.#beginTurn();
				this.#voicedMs = this.options.onsetFrames * FRAME_MS;
				this.#speechMs = this.#voicedMs;
				return { type: "start", preRollFrames: this.options.onsetWindow + 10 };
			}
			return undefined;
		}

		this.#turnMs += FRAME_MS;
		if (speech) {
			this.#speechMs += FRAME_MS;
			this.#levelSum += db;
			this.#levelFrames++;
		}
		// Speech, or the unpitched sounds right around it; a knock long after doesn't keep the turn open.
		if (speech || (voiced && this.#sinceSpeech <= TAIL_FRAMES)) {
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
			const speechMs = this.#speechMs;
			const level = this.#levelFrames ? this.#levelSum / this.#levelFrames : undefined;
			this.reset();
			if (speechMs < this.options.minVoicedMs) return { type: "discard" };
			// A voice clearly quieter than the visitor's, all the way through: someone else.
			if (known !== undefined && level !== undefined && level < known - this.options.farTurnDb) {
				return { type: "discard" };
			}
			// How loud this visitor is at the microphone, so far-off voices can be told apart.
			if (level !== undefined) {
				this.voiceDb = known === undefined ? level : known + (level - known) * 0.5;
			}
			return { type: "end", voicedMs, durationMs, silentMs };
		}
		if (
			!this.#eager &&
			this.#silentMs >= this.options.eagerMs &&
			this.#speechMs >= this.options.minVoicedMs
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
		this.#levelSum = 0;
		this.#levelFrames = 0;
		this.#recent = [];
	}

	/** Ready for the next turn. What it learned about the room and the visitor stays. */
	reset() {
		this.inTurn = false;
		this.#recent = [];
		this.#silentMs = 0;
		this.#voicedMs = 0;
		this.#speechMs = 0;
		this.#levelSum = 0;
		this.#levelFrames = 0;
		this.#turnMs = 0;
		this.#clearBarge();
		this.#eager = false;
	}

	#clearBarge() {
		this.#barge = [];
		this.#bargeCount = 0;
		this.#ducked = false;
	}
}
