/**
 * Energy voice-activity detector for 20 ms frames of 16 kHz mono audio.
 *
 * - An adaptive noise floor follows the room: it falls quickly and rises slowly,
 *   and only learns while nobody is speaking.
 * - Wisp hears its own output on the same audio clock as the microphone. It
 *   measures how late (speaker and microphone latency, up to half a second on
 *   Bluetooth) and how loud its voice comes back (`delay`, `coupling`), and
 *   expects that echo, with the room's reverberation after it, before anything
 *   counts as the visitor. Until it has measured, it assumes the echo is as
 *   loud as the voice itself, so the first words of a reply are never cut off.
 * - Loudness alone isn't voice: a voice has a pitch, so a frame only counts as
 *   speech when it is also periodic (`periodicity`). Knocks, keys, rustling,
 *   fans, and traffic are loud but not pitched, so they never open a turn or
 *   interrupt Wisp. A frame whose pitch is the pitch Wisp itself was making
 *   at that moment is its own echo.
 * - Once the visitor has spoken, the detector knows how loud their voice is at
 *   the microphone; voices well below that (someone across the room, a TV) are
 *   not the visitor.
 * - Turns need a run of speech frames to start and a hangover of silence to end.
 * - A short pause first raises `eager`, so the reply can be prepared while the
 *   detector waits to be sure; voice before the hangover ends raises `resume`.
 * - Interrupting Wisp takes about 0.3 s of clear, close speech within 0.6 s,
 *   whose pitch moves the way speech does: a horn, a beep, a whistle, or a hum
 *   holds one note. The first moment of it raises `duck` (Wisp lowers its
 *   voice, as a person pauses when someone starts to speak); if it doesn't
 *   turn into speech, `unduck`.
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
	/** Margin over the expected echo before its path is measured… */
	echoMarginDb: number;
	/** …and once it is (its timing and pitch are then known too). */
	measuredEchoMarginDb: number;
	/** How periodic (0–1) a loud frame must be to count as voice. */
	voicingMin: number;
	/** Frames of clear speech, within the last `bargeWindow`, needed to interrupt Wisp. */
	bargeInFrames: number;
	bargeWindow: number;
	/** Frames of clear speech after which Wisp lowers its voice while the detector makes sure. */
	duckFrames: number;
	/** Once the visitor's level is known: voices this far below it don't interrupt Wisp (dB)… */
	nearDb: number;
	/** …and an interruption's clear frames must average no further below it than this. */
	nearMeanDb: number;
	/** …voices this far below it don't open a turn (dB). */
	farDb: number;
	/** …and a whole turn this far below it on average was someone else (dB). */
	farTurnDb: number;
	maxTurnMs: number;
	/** Speech (not just sound) a turn needs, or it is discarded. */
	minVoicedMs: number;
	/** Longest echo delay (speaker plus microphone latency) to expect before it is measured, in frames. */
	maxEchoFrames: number;
	/** How fast the room's reverberation of Wisp's voice fades, in dB per frame. */
	echoDecayDb: number;
	/** How much (relative to its mean) the pitch must move over a barge-in for it to be speech… */
	pitchSpread: number;
	/** …and how far its loudness must rise and fall (syllables), in dB, over the window. */
	levelSwingDb: number;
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
	measuredEchoMarginDb: 5,
	voicingMin: 0.5,
	bargeInFrames: 15,
	bargeWindow: 40,
	duckFrames: 6,
	nearDb: 8,
	nearMeanDb: 2,
	farDb: 15,
	farTurnDb: 11,
	maxTurnMs: 14_000,
	minVoicedMs: 240,
	maxEchoFrames: 25,
	echoDecayDb: 2,
	pitchSpread: 0.05,
	levelSwingDb: 8,
};

/** Unpitched sound right after speech (consonants, a trailing breath) still belongs to the turn. */
const TAIL_FRAMES = 12;
/** Frames of output and microphone level kept to measure the echo path (3.2 s). */
const HISTORY = 160;
/** Measure the echo path every 0.5 s of Wisp's sound, once there is enough of it. */
const MEASURE_EVERY = 25;
const MEASURE_MIN_ACTIVE = 30;
/** Output quieter than this is silence; level history is floored here. */
const OUTPUT_FLOOR_DB = -70;
/** Before the echo path is known, Wisp's voice is assumed to come back this loud (dB). */
const UNMEASURED_COUPLING = 0;
/** Frames kept before the first clear frame of an interruption (its soft start). */
const PRE_ROLL_EXTRA = 8;
/** Wisp's voice comes back up after this long without a clear frame. */
const UNDUCK_FRAMES = 12;
/** Without a known visitor level, interrupting takes this many more frames. */
const UNKNOWN_VOICE_EXTRA_FRAMES = 5;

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
	/** `preRollFrames`: how far back the visitor started talking, to send from there. */
	| { type: "barge-in"; preRollFrames: number };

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
const MIN_HIGH_LAG = 4; // 2 kHz
/** A tone above a voice's range repeats this strongly, compared with the voice-range peak. */
const HIGH_TONE_SHARE = 0.95;

/**
 * How periodic a stretch of 16 kHz audio is, 0–1: the normalised
 * autocorrelation at the strongest pitch-like lag (70–400 Hz), worked out at
 * 8 kHz after a pre-emphasis filter, so rumble and hum don't look pitched. A
 * vowel scores about 0.7–0.95; hiss, clicks, and rustling about 0.1–0.3. Only
 * a true peak counts, never the edge of the range.
 */
export function periodicity(samples: Float32Array): number {
	return pitch(samples)[0];
}

/** `periodicity`, and the lag (in 8 kHz samples, 20–114) where it peaks, or 0. */
export function pitch(samples: Float32Array): [periodicity: number, lag: number] {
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
	let bestLag = 0;
	let high = 0;
	let before = r(MIN_HIGH_LAG - 1);
	let here = r(MIN_HIGH_LAG);
	for (let lag = MIN_HIGH_LAG; lag <= MAX_LAG; lag++) {
		const after = r(lag + 1);
		if (here >= before && here >= after) {
			if (lag < MIN_LAG) high = Math.max(high, here);
			else if (here > best) {
				best = here;
				bestLag = lag;
			}
		}
		before = here;
		here = after;
	}
	// Repeating faster than any voice (a beep, a whistle, a squeal): not speech.
	if (high >= best * HIGH_TONE_SHARE) return [0, 0];
	return [best, bestLag];
}

function percentile(values: number[], q: number): number {
	const sorted = values.sort((a, b) => a - b);
	return sorted[Math.min(sorted.length - 1, Math.floor(q * sorted.length))] ?? 0;
}

export class VoiceActivityDetector {
	readonly options: VadOptions;
	noiseDb = -62;
	/** How loud Wisp's own sound comes back: microphone minus output level (dB), once measured. */
	coupling: number | undefined;
	/** How late it comes back, in frames, once measured (it follows the output closely). */
	delay: number | undefined;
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
	/** The last `bargeWindow` frames over Wisp: the pitch lag of each clear one, 0 for the rest… */
	#barge: number[] = [];
	/** …and its level. */
	#bargeDb: number[] = [];
	#bargeCount = 0;
	#sinceClear = 0;
	#ducked = false;
	#eager = false;
	/** The last frame, so pitch is measured over 40 ms (two periods of a low voice). */
	#window = new Float32Array(FRAME_SAMPLES * 2);
	#outWindow = new Float32Array(FRAME_SAMPLES * 2);
	/** Output level, its pitch lag (0: unpitched or silent), and microphone level, per frame. */
	#out = new Float32Array(HISTORY).fill(OUTPUT_FLOOR_DB);
	#outLag = new Uint8Array(HISTORY);
	#in = new Float32Array(HISTORY).fill(-90);
	#frames = 0;

	constructor(options: Partial<VadOptions> = {}) {
		this.options = { ...DEFAULT_VAD, ...options };
	}

	#slot(lag: number): number {
		return (((this.#frames - 1 - lag) % HISTORY) + HISTORY) % HISTORY;
	}

	#outAt(lag: number): number {
		return lag < this.#frames && lag < HISTORY ? this.#out[this.#slot(lag)]! : OUTPUT_FLOOR_DB;
	}

	/** The level at which Wisp's own sound is arriving at the microphone now (dBFS), or -120. */
	echoDb(): number {
		const { maxEchoFrames, echoDecayDb } = this.options;
		const delay = this.delay;
		const first = delay === undefined ? 0 : Math.max(0, delay - 2);
		const last = delay === undefined ? maxEchoFrames : delay + 2;
		// The direct sound, then the room's reverberation fading after it.
		const end = Math.min(HISTORY - 1, last + Math.ceil(40 / echoDecayDb));
		let loudest = -120;
		for (let lag = first; lag <= end; lag++) {
			const out = this.#outAt(lag);
			if (out <= OUTPUT_FLOOR_DB) continue;
			loudest = Math.max(loudest, out - Math.max(0, lag - last) * echoDecayDb);
		}
		return loudest <= -120 ? -120 : loudest + (this.coupling ?? UNMEASURED_COUPLING);
	}

	/** The level (dBFS) a frame must reach to be the visitor rather than the room or Wisp's echo. */
	threshold(): number {
		const base = Math.max(this.options.minDb, this.noiseDb + this.options.onsetDb);
		const echo = this.echoDb();
		if (echo <= -100) return base;
		const margin =
			this.delay === undefined ? this.options.echoMarginDb : this.options.measuredEchoMarginDb;
		return Math.max(base, echo + margin);
	}

	/**
	 * Processes one frame. `playback` is what Wisp is playing in the same 20 ms
	 * (16 kHz samples on the microphone's clock), or just its level in dBFS
	 * (-120 when silent) for a voice the page can't hear, like the browser's.
	 * `speaking` says whether it is Wisp's turn (turn starts become barge-ins).
	 */
	process(
		frame: Float32Array,
		playback: Float32Array | number = -120,
		speaking = false,
	): VadEvent | undefined {
		const db = frameDb(frame);
		const options = this.options;
		this.#hearOutput(playback, db);
		const threshold = this.threshold();
		const window = this.#window;
		window.copyWithin(0, FRAME_SAMPLES);
		window.set(frame.subarray(0, FRAME_SAMPLES), FRAME_SAMPLES);
		// Loud enough to matter, then (only then, it costs a little) pitched like a voice,
		// and not with the pitch Wisp itself was making when this sound left the speaker.
		const voiced = db > threshold && zeroCrossings(frame) < 0.42;
		const [periodic, lag] = voiced ? pitch(window) : [0, 0];
		const pitched = periodic >= options.voicingMin && !this.#echoPitch(lag);
		const known = this.voiceDb;

		// The room is only learned from quiet that isn't Wisp's own echo.
		if (!voiced && !this.inTurn && this.echoDb() < this.noiseDb) {
			const rate = db < this.noiseDb ? 0.2 : 0.012;
			this.noiseDb += (Math.max(-90, Math.min(-25, db)) - this.noiseDb) * rate;
		}

		if (speaking) {
			// Only a clear voice over Wisp's own echo, close to the microphone, may talk over it.
			const clear = pitched && (known === undefined || db >= known - options.nearDb);
			this.#barge.push(clear ? lag : 0);
			this.#bargeDb.push(db);
			if (clear) this.#bargeCount++;
			if (this.#barge.length > options.bargeWindow) {
				this.#bargeDb.shift();
				if (this.#barge.shift()) this.#bargeCount--;
			}
			const needed = options.bargeInFrames + (known === undefined ? UNKNOWN_VOICE_EXTRA_FRAMES : 0);
			if (this.#bargeCount >= needed && this.#soundsLikeTheVisitor()) {
				const preRollFrames = this.#barge.length - this.#barge.findIndex(Boolean) + PRE_ROLL_EXTRA;
				this.#clearBarge();
				this.#beginTurn();
				this.#voicedMs = needed * FRAME_MS;
				this.#speechMs = this.#voicedMs;
				this.#sinceSpeech = 0;
				return { type: "barge-in", preRollFrames };
			}
			this.#sinceClear = clear ? 0 : this.#sinceClear + 1;
			if (!this.#ducked && clear && this.#bargeCount >= options.duckFrames) {
				this.#ducked = true;
				return { type: "duck" };
			}
			if (this.#ducked && this.#sinceClear >= UNDUCK_FRAMES) {
				this.#ducked = false;
				return { type: "unduck" };
			}
			return undefined;
		}
		// Wisp's turn is over (its voice is back to normal with the next sentence).
		this.#clearBarge();

		const speech = pitched && (known === undefined || db >= known - options.farDb);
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

	/** Records what Wisp played and what the microphone heard, and now and then measures the echo path. */
	#hearOutput(playback: Float32Array | number, micDb: number) {
		let outDb = playback as number;
		let outLag = 0;
		if (typeof playback !== "number") {
			const window = this.#outWindow;
			window.copyWithin(0, FRAME_SAMPLES);
			window.set(playback.subarray(0, FRAME_SAMPLES), FRAME_SAMPLES);
			outDb = frameDb(playback);
			if (outDb > OUTPUT_FLOOR_DB) {
				const [periodic, lag] = pitch(window);
				if (periodic >= this.options.voicingMin) outLag = lag;
			}
		}
		const slot = this.#frames % HISTORY;
		this.#out[slot] = Math.max(OUTPUT_FLOOR_DB, outDb);
		this.#outLag[slot] = outLag;
		this.#in[slot] = Math.max(-90, micDb);
		this.#frames++;
		if (this.#frames % MEASURE_EVERY === 0) this.#measure();
	}

	/**
	 * Finds the delay at which the microphone's level follows Wisp's output
	 * (the correlation of the two level curves), then how loud it comes back.
	 * When nothing follows (echo cancellation, headphones, a quiet speaker),
	 * what the microphone hears while Wisp talks is the echo to expect.
	 */
	#measure() {
		const count = Math.min(this.#frames, HISTORY);
		let active = 0;
		for (let i = 0; i < count; i++) if (this.#outAt(i) > OUTPUT_FLOOR_DB) active++;
		if (active < MEASURE_MIN_ACTIVE) return;
		const floor = this.noiseDb;
		const mic = (i: number) => Math.max(floor, this.#in[this.#slot(i)]!);
		let best = -1;
		let bestLag = 0;
		for (let lag = 0; lag <= this.options.maxEchoFrames; lag++) {
			let n = 0;
			let sx = 0;
			let sy = 0;
			let sxx = 0;
			let syy = 0;
			let sxy = 0;
			for (let i = 0; i + lag < count; i++) {
				const x = this.#outAt(i + lag);
				const y = mic(i);
				n++;
				sx += x;
				sy += y;
				sxx += x * x;
				syy += y * y;
				sxy += x * y;
			}
			const vx = sxx - (sx * sx) / n;
			const vy = syy - (sy * sy) / n;
			const r = vx > 0 && vy > 0 ? (sxy - (sx * sy) / n) / Math.sqrt(vx * vy) : 0;
			if (r > best) {
				best = r;
				bestLag = lag;
			}
		}
		const follows = best >= 0.5;
		const lag = follows ? bestLag : 0;
		let loudest = OUTPUT_FLOOR_DB;
		for (let i = 0; i + lag < count; i++) loudest = Math.max(loudest, this.#outAt(i + lag));
		const gaps: number[] = [];
		for (let i = 0; i + lag < count; i++) {
			const out = this.#outAt(i + lag);
			if (out > OUTPUT_FLOOR_DB && out >= loudest - 15) gaps.push(mic(i) - out);
		}
		if (!gaps.length) return;
		if (follows) this.delay = bestLag;
		// Most of the echo, not its average: the margin above it covers the rest.
		this.coupling = Math.min(6, percentile(gaps, 0.75));
	}

	/** Whether a microphone pitch is the one Wisp was making when that sound left the speaker. */
	#echoPitch(lag: number): boolean {
		const delay = this.delay;
		if (!lag || delay === undefined) return false;
		const tolerance = Math.max(2, lag * 0.06);
		for (let d = Math.max(0, delay - 2); d <= delay + 2 && d < this.#frames; d++) {
			const out = this.#outLag[this.#slot(d)]!;
			if (out && (Math.abs(out - lag) <= tolerance || Math.abs(out * 2 - lag) <= tolerance)) {
				return true;
			}
		}
		return false;
	}

	/**
	 * Whether the clear frames over Wisp are the visitor talking: with a pitch
	 * that moves the way a voice does (a horn, a beep, a whistle, or a hum
	 * holds one note), in syllables (an engine or a vacuum drones on), and on
	 * average about as loud as they usually are.
	 */
	#soundsLikeTheVisitor(): boolean {
		const lags: number[] = [];
		const levels: number[] = [];
		this.#barge.forEach((lag, i) => {
			if (!lag) return;
			lags.push(lag);
			levels.push(this.#bargeDb[i]!);
		});
		// The tracker slipping to twice or three times the period (or half) is not movement,
		// and neither is a stray reading or two where Wisp's echo blurs the pitch.
		const middle = percentile([...lags], 0.5);
		const folded = lags.map((lag) =>
			lag >= middle ? lag / Math.round(lag / middle) : lag * Math.round(middle / lag),
		);
		const spread = percentile([...folded], 0.9) - percentile(folded, 0.1);
		if (spread / middle < this.options.pitchSpread) return false;
		// Speech comes in syllables; an engine, a vacuum, or music drones on (from its start,
		// so switching on isn't mistaken for a syllable).
		const since = this.#bargeDb.slice(this.#barge.findIndex(Boolean));
		const swing = percentile([...since], 0.9) - percentile(since, 0.1);
		if (swing < this.options.levelSwingDb) return false;
		const known = this.voiceDb;
		const level = levels.reduce((total, db) => total + db, 0) / levels.length;
		return known === undefined || level >= known - this.options.nearMeanDb;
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
		this.#bargeDb = [];
		this.#bargeCount = 0;
		this.#ducked = false;
	}
}
