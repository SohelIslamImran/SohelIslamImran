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
 *   fans, and traffic are loud but not pitched. A frame whose pitch is the
 *   pitch Wisp itself was making at that moment is its own echo.
 * - Nothing is taken for someone talking (a turn, or an interruption) until it
 *   sounds like speech: a pitch that glides from frame to frame (a horn, a
 *   buzz, a ringing glass, or music holds each note still), in syllables with
 *   sharp edges (an engine passing swells slowly).
 * - Once the visitor has spoken, the detector knows how loud their voice is at
 *   the microphone; voices well below that (someone across the room, a TV) are
 *   not the visitor. Voices heard below it while Wisp talks (`othersDb`) set
 *   how far above them the visitor has to be, so a TV neither starts a turn
 *   nor holds the visitor's open.
 * - Turns need a run of speech frames to start and a hangover of silence to end.
 * - A short pause first raises `eager`, so the reply can be prepared while the
 *   detector waits to be sure; voice before the hangover ends raises `resume`.
 * - Interrupting Wisp takes about 0.3 s of clear, close speech within 0.8 s.
 *   The first moment of it raises `duck` (Wisp lowers its voice, as a person
 *   pauses when someone starts to speak); if it doesn't turn into speech,
 *   `unduck`.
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
	/** Once other voices are heard in the room (a TV, people nearby): how far above them the visitor's must be (dB). */
	othersDb: number;
	maxTurnMs: number;
	/** Speech (not just sound) a turn needs, or it is discarded. */
	minVoicedMs: number;
	/** Longest echo delay (speaker plus microphone latency) to expect before it is measured, in frames. */
	maxEchoFrames: number;
	/** How fast the room's reverberation of Wisp's voice fades, in dB per frame. */
	echoDecayDb: number;
	/** How much (relative to its mean) the pitch must move over a barge-in for it to be speech… */
	pitchSpread: number;
	/** …and how far its loudness must rise and fall (syllables), in dB, over the window… */
	levelSwingDb: number;
	/** …how much the pitch must glide from one frame to the next, at the median (a tone holds still)… */
	glide: number;
	/** …and how sharply the loudness must change somewhere, in dB within 60 ms (a passing engine swells slowly). */
	edgeDb: number;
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
	othersDb: 6,
	maxTurnMs: 14_000,
	minVoicedMs: 240,
	maxEchoFrames: 25,
	echoDecayDb: 2,
	pitchSpread: 0.05,
	levelSwingDb: 8,
	glide: 0.004,
	edgeDb: 6,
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
/** An output frame whose pitch hasn't been worked out yet. */
const UNKNOWN = -1;
/** Pitched frames this far below the visitor's level are someone else (dB)… */
const OTHERS_BELOW = 3;
/** …and the level learned from them stays this far below it, so the visitor is never shut out. */
const OTHERS_CAP = 6;
/** A voice that talks for `maxTurnMs` without a pause, this much quieter than the visitor, is a TV or a radio (dB). */
const NONSTOP_BELOW = 4;
/** Once they haven't been heard for a second, other voices are forgotten at 1 dB/s (per frame). */
const OTHERS_GONE = 50;
const OTHERS_FADE = 0.02;
/** Without a known visitor level, interrupting takes this many more frames. */
const UNKNOWN_VOICE_EXTRA_FRAMES = 5;
/** Assumed output level (dBFS) of a voice the page can't hear: the browser's own. */
export const UNHEARD_VOICE_DB = -22;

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
/** Normalised autocorrelation of `decimated` at each lag (to `MAX_LAG + 1`, and a few past it). */
const correlation = new Float64Array(MAX_LAG + 5);
/** Running energy of `decimated`: `energy[k]` is the sum of its first k samples squared. */
const energy = new Float64Array(FRAME_SAMPLES + 1);
/** A tone above a voice's range repeats this strongly, compared with the voice-range peak. */
const HIGH_TONE_SHARE = 0.95;
/** The lag where the last `periodicity` peaked (8 kHz samples, 20–114, between samples), or 0. */
let pitchLag = 0;

/**
 * How periodic a stretch of 16 kHz audio is, 0–1: the normalised
 * autocorrelation at the strongest pitch-like lag (70–400 Hz), worked out at
 * 8 kHz after a pre-emphasis filter, so rumble and hum don't look pitched. A
 * vowel scores about 0.7–0.95; hiss, clicks, and rustling about 0.1–0.3. Only
 * a true peak counts, never the edge of the range. The lag it peaks at is left
 * in `pitchLag`.
 */
export function periodicity(samples: Float32Array): number {
	const n = Math.min(decimated.length, samples.length >> 1);
	let last = 0;
	for (let i = 0; i < n; i++) {
		const x = (samples[2 * i]! + samples[2 * i + 1]!) * 0.5;
		decimated[i] = x - 0.95 * last;
		last = x;
	}
	correlate(n);
	let best = 0;
	let bestLag = 0;
	let high = 0;
	for (let lag = MIN_HIGH_LAG; lag <= MAX_LAG; lag++) {
		const here = correlation[lag]!;
		if (here < correlation[lag - 1]! || here < correlation[lag + 1]!) continue;
		if (lag < MIN_LAG) high = Math.max(high, here);
		else if (here > best) {
			best = here;
			bestLag = lag;
		}
	}
	// Repeating faster than any voice (a beep, a whistle, a squeal): not speech.
	if (high >= best * HIGH_TONE_SHARE) {
		pitchLag = 0;
		return 0;
	}
	// Between samples, where a parabola through the peak tops out: fine enough to tell a voice,
	// which never holds perfectly still, from a tone.
	const before = correlation[bestLag - 1]!;
	const after = correlation[bestLag + 1]!;
	const curve = before - 2 * best + after;
	pitchLag = bestLag + (curve < 0 ? (0.5 * (before - after)) / curve : 0);
	return best;
}

/**
 * Fills `correlation` for the first `n` samples of `decimated`, four lags a
 * pass so they share each load (about twice as fast; the sums come out the
 * same). The energies come from running totals.
 */
function correlate(n: number) {
	const d = decimated;
	let sum = 0;
	for (let i = 0; i < n; i++) {
		energy[i] = sum;
		sum += d[i]! * d[i]!;
	}
	energy[n] = sum;
	for (let lag = MIN_HIGH_LAG - 1; lag <= MAX_LAG + 1; lag += 4) {
		let xy0 = 0;
		let xy1 = 0;
		let xy2 = 0;
		let xy3 = 0;
		let i = 0;
		for (; i < n - lag - 3; i++) {
			const a = d[i]!;
			xy0 += a * d[i + lag]!;
			xy1 += a * d[i + lag + 1]!;
			xy2 += a * d[i + lag + 2]!;
			xy3 += a * d[i + lag + 3]!;
		}
		for (let j = i; j < n - lag - 2; j++) xy2 += d[j]! * d[j + lag + 2]!;
		for (let j = i; j < n - lag - 1; j++) xy1 += d[j]! * d[j + lag + 1]!;
		for (let j = i; j < n - lag; j++) xy0 += d[j]! * d[j + lag]!;
		correlation[lag] = normalise(xy0, n, lag);
		correlation[lag + 1] = normalise(xy1, n, lag + 1);
		correlation[lag + 2] = normalise(xy2, n, lag + 2);
		correlation[lag + 3] = normalise(xy3, n, lag + 3);
	}
}

function normalise(xy: number, n: number, lag: number): number {
	const xx = energy[Math.max(0, n - lag)]!;
	const yy = energy[n]! - energy[Math.min(n, lag)]!;
	return xx > 0 && yy > 0 ? xy / Math.sqrt(xx * yy) : 0;
}

/** The value at quantile `q` of `values`, which it sorts in place. */
function percentile(values: Float64Array, q: number): number {
	values.sort();
	return values[Math.min(values.length - 1, Math.floor(q * values.length))] ?? 0;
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
	/** How loud other voices in the room (a TV, people nearby) reach it (dBFS), while they're heard. */
	othersDb: number | undefined;
	inTurn = false;
	/** The turn has sounded like speech (a moving pitch, in syllables), so it may be sent. */
	#confirmed = false;
	#speaking = false;
	/** Frames since a voice was last heard at the other voices' level. */
	#othersAgo = 0;
	/** Their level before the first clear frame of a possible interruption. */
	#othersBefore: number | undefined;
	/** The last `onsetWindow` frames, one bit each: whether it was speech. */
	#recent = 0;
	#silentMs = 0;
	#voicedMs = 0;
	#speechMs = 0;
	#sinceSpeech = TAIL_FRAMES + 1;
	#levelSum = 0;
	#levelFrames = 0;
	#turnMs = 0;
	/**
	 * The last `bargeWindow` frames of this turn (Wisp's or the visitor's), a ring
	 * from `#bargeAt - #bargeLength`: the pitch lag of each clear voice frame, 0 for the rest…
	 */
	#barge: Float32Array;
	/** …and its level. */
	#bargeDb: Float64Array;
	#bargeAt = 0;
	#bargeLength = 0;
	#bargeCount = 0;
	#sinceClear = 0;
	#ducked = false;
	#eager = false;
	/** The last frame, so pitch is measured over 40 ms (two periods of a low voice). */
	#window = new Float32Array(FRAME_SAMPLES * 2);
	#window2 = new Float32Array(FRAME_SAMPLES * 2);
	/** What Wisp played in the last frames, as far back as its echo can come. */
	#played: Float32Array;
	/** Output level, its pitch lag (0: unpitched or silent, `UNKNOWN` until needed), and microphone level, per frame. */
	#out = new Float32Array(HISTORY).fill(OUTPUT_FLOOR_DB);
	#outLag = new Float32Array(HISTORY);
	#in = new Float32Array(HISTORY).fill(-90);
	#frames = 0;
	/** Scratch space for `#measure` and `#soundsLikeSpeech`. */
	#a: Float64Array;
	#b: Float64Array;

	/**
	 * What to tell `process` Wisp is playing. `heard` is its output in the same
	 * frame (captured after the mute) or, where the page can't capture that, its
	 * level before the mute. The browser's own voice can't be heard at all, so
	 * its level is assumed. Muted, Wisp plays nothing the microphone could pick
	 * up, so no echo is expected and the visitor is heard as over silence.
	 */
	static playback(
		heard: Float32Array | number,
		{ browserVoice, muted }: { browserVoice: boolean; muted: boolean },
	): Float32Array | number {
		if (muted) return typeof heard === "number" ? -120 : heard;
		return browserVoice ? UNHEARD_VOICE_DB : heard;
	}

	constructor(options: Partial<VadOptions> = {}) {
		this.options = { ...DEFAULT_VAD, ...options };
		const size = this.options.bargeWindow;
		this.#barge = new Float32Array(size);
		this.#bargeDb = new Float64Array(size);
		this.#a = new Float64Array(Math.max(HISTORY, size));
		this.#b = new Float64Array(Math.max(HISTORY, size));
		this.#played = new Float32Array((this.options.maxEchoFrames + 4) * FRAME_SAMPLES);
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
	threshold(echo = this.echoDb()): number {
		const base = Math.max(this.options.minDb, this.noiseDb + this.options.onsetDb);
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
		const echo = this.echoDb();
		const threshold = this.threshold(echo);
		shift(this.#window, frame);
		// Loud enough to matter, then (only then, it costs a little) pitched like a voice,
		// and not with the pitch Wisp itself was making when this sound left the speaker.
		const voiced = db > threshold && zeroCrossings(frame) < 0.42;
		const periodic = voiced ? periodicity(this.#window) : 0;
		const lag = voiced ? pitchLag : 0;
		const pitched = periodic >= options.voicingMin && !this.#echoPitch(lag);
		const known = this.voiceDb;
		const othersBefore = this.othersDb;
		const others = this.#hearOthers(pitched, db, speaking);

		// The room is only learned from quiet that isn't Wisp's own echo.
		if (!voiced && !this.inTurn && echo < this.noiseDb) {
			const rate = db < this.noiseDb ? 0.2 : 0.012;
			this.noiseDb += (Math.max(-90, Math.min(-25, db)) - this.noiseDb) * rate;
		}

		// A new turn (Wisp's or the visitor's), a new window of speech.
		if (speaking !== this.#speaking) {
			this.#speaking = speaking;
			this.#clearBarge();
		}
		if (speaking) {
			// Only a clear voice over Wisp's own echo, close to the microphone, may talk over it.
			const clear = pitched && (known === undefined || db >= known - options.nearDb);
			if (clear && !this.#bargeCount) this.#othersBefore = othersBefore;
			this.#pushBarge(clear ? lag : 0, db);
			const needed = options.bargeInFrames + (known === undefined ? UNKNOWN_VOICE_EXTRA_FRAMES : 0);
			if (
				this.#bargeCount >= needed &&
				this.#soundsLikeSpeech(known === undefined ? undefined : known - options.nearMeanDb)
			) {
				const preRollFrames = this.#bargeLength - this.#firstClear() + PRE_ROLL_EXTRA;
				// Its quieter syllables were the visitor, not someone else.
				this.othersDb = this.#othersBefore;
				this.#clearBarge();
				this.#beginTurn();
				this.#confirmed = true;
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
		// A voice not far below the visitor's, and clear of the other voices in the room.
		const speech =
			pitched &&
			(known === undefined || db >= known - options.farDb) &&
			(others === undefined || db >= others + options.othersDb);
		this.#sinceSpeech = speech ? 0 : this.#sinceSpeech + 1;
		this.#pushBarge(speech ? lag : 0, db);
		if (!this.inTurn) {
			this.#recent = ((this.#recent << 1) | +speech) & ((1 << options.onsetWindow) - 1);
			// Maybe someone talking: listen on, but say nothing until it sounds like speech.
			if (bits(this.#recent) >= options.onsetFrames) {
				this.#beginTurn();
				this.#voicedMs = options.onsetFrames * FRAME_MS;
				this.#speechMs = this.#voicedMs;
			}
			return undefined;
		}

		this.#turnMs += FRAME_MS;
		// Only what sounds like someone talking (not a horn, a phone buzzing, or cutlery) starts a turn.
		const confirm =
			!this.#confirmed &&
			this.#bargeCount * FRAME_MS >= options.minVoicedMs &&
			this.#soundsLikeSpeech(known === undefined ? undefined : known - options.farTurnDb);
		if (confirm) this.#confirmed = true;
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
		if (confirm) {
			return { type: "start", preRollFrames: this.#turnMs / FRAME_MS + options.onsetWindow + 10 };
		}
		const hangover = this.#voicedMs < 700 ? options.shortTurnHangoverMs : options.hangoverMs;
		if (this.#silentMs >= hangover || this.#turnMs >= options.maxTurnMs) {
			const voicedMs = this.#voicedMs;
			const durationMs = this.#turnMs;
			const silentMs = this.#silentMs;
			const speechMs = this.#speechMs;
			const level = this.#levelFrames ? this.#levelSum / this.#levelFrames : undefined;
			const confirmed = this.#confirmed;
			this.reset();
			// It never sounded like speech, and nobody was told it might be.
			if (!confirmed) return undefined;
			if (speechMs < options.minVoicedMs) return { type: "discard" };
			// A voice clearly quieter than the visitor's, all the way through, or one that talked on
			// without a pause, quieter than them (a TV or a radio switched on): someone else.
			if (
				known !== undefined &&
				level !== undefined &&
				(level < known - options.farTurnDb ||
					(durationMs >= options.maxTurnMs && level < known - NONSTOP_BELOW))
			) {
				this.othersDb = Math.min(level, known - OTHERS_CAP);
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
			this.#confirmed &&
			this.#silentMs >= options.eagerMs &&
			this.#speechMs >= options.minVoicedMs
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

	/**
	 * Learns how loud other voices in the room are: pitched sound clearly
	 * quieter than the visitor, heard while Wisp talks (when the visitor is
	 * listening; at other times it may be the visitor starting softly). They
	 * are forgotten slowly once they stop.
	 */
	#hearOthers(pitched: boolean, db: number, speaking: boolean): number | undefined {
		const known = this.voiceDb;
		let others = this.othersDb;
		if (others === undefined) this.#othersAgo = 0;
		else if (pitched && db < others + this.options.othersDb) this.#othersAgo = 0;
		else this.#othersAgo++;
		if (known !== undefined && pitched && db < known - OTHERS_BELOW && speaking) {
			// Quick to rise and slow to fall, so it follows their louder syllables.
			const rate = others === undefined ? 1 : db > others ? 0.1 : 0.03;
			others = Math.min(
				known - OTHERS_CAP,
				others === undefined ? db : others + (db - others) * rate,
			);
		} else if (others !== undefined && this.#othersAgo > OTHERS_GONE) {
			others -= OTHERS_FADE;
			if (others < this.noiseDb + this.options.onsetDb) others = undefined;
		}
		this.othersDb = others;
		return others;
	}

	/** Records what Wisp played and what the microphone heard, and now and then measures the echo path. */
	#hearOutput(playback: Float32Array | number, micDb: number) {
		const played = this.#played;
		const at = (this.#frames * FRAME_SAMPLES) % played.length;
		let outDb = playback as number;
		if (typeof playback === "number") played.fill(0, at, at + FRAME_SAMPLES);
		else {
			played.set(playback.subarray(0, FRAME_SAMPLES), at);
			outDb = frameDb(playback);
		}
		const slot = this.#frames % HISTORY;
		this.#out[slot] = Math.max(OUTPUT_FLOOR_DB, outDb);
		// Its pitch is only worked out if a voice is heard when its echo arrives.
		this.#outLag[slot] = outDb > OUTPUT_FLOOR_DB && typeof playback !== "number" ? UNKNOWN : 0;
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
		// The microphone's level, newest first, never below the room.
		const mic = this.#b;
		for (let i = 0; i < count; i++) mic[i] = Math.max(this.noiseDb, this.#in[this.#slot(i)]!);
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
				const y = mic[i]!;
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
		let gaps = 0;
		for (let i = 0; i + lag < count; i++) {
			const out = this.#outAt(i + lag);
			if (out > OUTPUT_FLOOR_DB && out >= loudest - 15) this.#a[gaps++] = mic[i]! - out;
		}
		if (!gaps) return;
		if (follows) this.delay = bestLag;
		// Most of the echo, not its average: the margin above it covers the rest.
		this.coupling = Math.min(6, percentile(this.#a.subarray(0, gaps), 0.75));
	}

	/** Whether a microphone pitch is the one Wisp was making when that sound left the speaker. */
	#echoPitch(lag: number): boolean {
		const delay = this.delay;
		if (!lag || delay === undefined) return false;
		const tolerance = Math.max(2, lag * 0.06);
		for (let d = Math.max(0, delay - 2); d <= delay + 2 && d < this.#frames; d++) {
			const out = this.#playedLag(d);
			if (out && (Math.abs(out - lag) <= tolerance || Math.abs(out * 2 - lag) <= tolerance)) {
				return true;
			}
		}
		return false;
	}

	/** The pitch lag of what Wisp played `lag` frames ago (over 40 ms, like the microphone's), or 0. */
	#playedLag(lag: number): number {
		const slot = this.#slot(lag);
		if (this.#outLag[slot] !== UNKNOWN) return this.#outLag[slot]!;
		const played = this.#played;
		const window = this.#window2;
		const end = (this.#frames - lag) * FRAME_SAMPLES;
		for (let i = 0; i < window.length; i++) {
			const at = end - window.length + i;
			window[i] = at < 0 ? 0 : played[at % played.length]!;
		}
		const out = periodicity(window) >= this.options.voicingMin ? pitchLag : 0;
		this.#outLag[slot] = out;
		return out;
	}

	/** Adds a frame over Wisp to the barge-in window: its pitch lag if it was clear (else 0), and its level. */
	#pushBarge(lag: number, db: number) {
		const size = this.#barge.length;
		const at = this.#bargeAt;
		if (this.#bargeLength === size) {
			if (this.#barge[at]) this.#bargeCount--;
		} else this.#bargeLength++;
		this.#barge[at] = lag;
		this.#bargeDb[at] = db;
		if (lag) this.#bargeCount++;
		this.#bargeAt = (at + 1) % size;
	}

	/** The `i`th frame of the barge-in window, oldest first (its slot in the ring). */
	#bargeSlot(i: number): number {
		const size = this.#barge.length;
		return (this.#bargeAt - this.#bargeLength + i + size) % size;
	}

	/** How many frames into the barge-in window the first clear one is. */
	#firstClear(): number {
		let i = 0;
		while (i < this.#bargeLength && !this.#barge[this.#bargeSlot(i)]) i++;
		return i;
	}

	/**
	 * Whether the voice frames in the window are someone talking: with a pitch
	 * that moves the way a voice does (a horn, a beep, a whistle, or a hum
	 * holds one note), in syllables (an engine or a vacuum drones on), and on
	 * average no quieter than `minDb`.
	 */
	#soundsLikeSpeech(minDb: number | undefined): boolean {
		const lags = this.#a;
		const folded = this.#b;
		let count = 0;
		let level = 0;
		for (let i = 0; i < this.#bargeLength; i++) {
			const slot = this.#bargeSlot(i);
			const lag = this.#barge[slot]!;
			if (!lag) continue;
			lags[count++] = lag;
			level += this.#bargeDb[slot]!;
		}
		level /= count;
		// A voice's pitch glides and jitters from one frame to the next; a tone (a horn, a buzz,
		// a ringing glass, or a note of music) holds perfectly still, however many notes it plays.
		let pairs = 0;
		for (let i = 1; i < this.#bargeLength; i++) {
			const a = this.#barge[this.#bargeSlot(i - 1)]!;
			const b = this.#barge[this.#bargeSlot(i)]!;
			if (!a || !b) continue;
			const ratio = Math.max(a, b) / Math.min(a, b);
			folded[pairs++] = Math.abs(Math.log(ratio / Math.round(ratio)));
		}
		if (pairs < 4 || percentile(folded.subarray(0, pairs), 0.5) < this.options.glide) return false;
		// The tracker slipping to twice or three times the period (or half) is not movement,
		// and neither is a stray reading or two where Wisp's echo blurs the pitch.
		const middle = percentile(lags.subarray(0, count), 0.5);
		for (let i = 0; i < count; i++) folded[i] = lags[i]!;
		for (let i = 0; i < count; i++) {
			const lag = folded[i]!;
			folded[i] = lag >= middle ? lag / Math.round(lag / middle) : lag * Math.round(middle / lag);
		}
		const sorted = folded.subarray(0, count);
		const spread = percentile(sorted, 0.9) - percentile(sorted, 0.1);
		if (spread / middle < this.options.pitchSpread) return false;
		// Speech comes in syllables; an engine, a vacuum, or music drones on (from its start,
		// so switching on isn't mistaken for a syllable).
		let since = 0;
		for (let i = this.#firstClear(); i < this.#bargeLength; i++) {
			lags[since++] = this.#bargeDb[this.#bargeSlot(i)]!;
		}
		const levels = lags.subarray(0, since);
		const swing = percentile(levels, 0.9) - percentile(levels, 0.1);
		if (swing < this.options.levelSwingDb) return false;
		// …and its loudness changes sharply at their edges, where an engine passing swells slowly.
		let edge = 0;
		for (let i = Math.max(3, this.#firstClear() - 2); i < this.#bargeLength; i++) {
			const step = this.#bargeDb[this.#bargeSlot(i)]! - this.#bargeDb[this.#bargeSlot(i - 3)]!;
			edge = Math.max(edge, Math.abs(step));
		}
		if (edge < this.options.edgeDb) return false;
		return minDb === undefined || level >= minDb;
	}

	#beginTurn() {
		this.inTurn = true;
		this.#confirmed = false;
		this.#eager = false;
		this.#silentMs = 0;
		this.#turnMs = 0;
		this.#levelSum = 0;
		this.#levelFrames = 0;
		this.#recent = 0;
	}

	/** Ready for the next turn. What it learned about the room and the visitor stays. */
	reset() {
		this.inTurn = false;
		this.#confirmed = false;
		this.#recent = 0;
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
		this.#bargeLength = 0;
		this.#bargeCount = 0;
		this.#ducked = false;
	}
}

/** Slides a 40 ms window on by one frame. */
function shift(window: Float32Array, frame: Float32Array) {
	window.copyWithin(0, FRAME_SAMPLES);
	window.set(
		frame.length > FRAME_SAMPLES ? frame.subarray(0, FRAME_SAMPLES) : frame,
		FRAME_SAMPLES,
	);
}

/** How many bits are set. */
function bits(value: number): number {
	let count = 0;
	for (let v = value; v; v &= v - 1) count++;
	return count;
}
