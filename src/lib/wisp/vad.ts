export const FRAME_SAMPLES = 320;
export const FRAME_MS = 20;

export interface VadOptions {
	onsetDb: number;
	minDb: number;
	onsetFrames: number;
	onsetWindow: number;
	hangoverMs: number;
	eagerMs: number;
	shortTurnHangoverMs: number;
	echoMarginDb: number;
	measuredEchoMarginDb: number;
	voicingMin: number;
	bargeInFrames: number;
	bargeWindow: number;
	duckFrames: number;
	nearDb: number;
	nearMeanDb: number;
	farDb: number;
	farTurnDb: number;
	othersDb: number;
	maxTurnMs: number;
	minVoicedMs: number;
	maxEchoFrames: number;
	echoDecayDb: number;
	pitchSpread: number;
	levelSwingDb: number;
	glide: number;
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

const TAIL_FRAMES = 12;
const HISTORY = 160;
const MEASURE_EVERY = 25;
const MEASURE_MIN_ACTIVE = 30;
const OUTPUT_FLOOR_DB = -70;
const UNMEASURED_COUPLING = 0;
const PRE_ROLL_EXTRA = 8;
const UNDUCK_FRAMES = 12;
const UNKNOWN = -1;
const OTHERS_BELOW = 3;
const OTHERS_CAP = 6;
const NONSTOP_BELOW = 4;
const OTHERS_GONE = 50;
const OTHERS_FADE = 0.02;
const UNKNOWN_VOICE_EXTRA_FRAMES = 5;
export const UNHEARD_VOICE_DB = -22;

export type VadEvent =
	| { type: "start"; preRollFrames: number }
	| { type: "eager"; voicedMs: number; durationMs: number; silentMs: number }
	| { type: "resume" }
	| { type: "end"; voicedMs: number; durationMs: number; silentMs: number }
	| { type: "discard" }
	| { type: "duck" }
	| { type: "unduck" }
	| { type: "barge-in"; preRollFrames: number };

export function frameDb(frame: Float32Array): number {
	let sum = 0;
	for (let i = 0; i < frame.length; i++) sum += frame[i]! * frame[i]!;
	const rms = Math.sqrt(sum / Math.max(1, frame.length));
	return rms > 0 ? 20 * Math.log10(rms) : -120;
}

export function zeroCrossings(frame: Float32Array): number {
	let crossings = 0;
	for (let i = 1; i < frame.length; i++) {
		if (frame[i - 1]! >= 0 !== frame[i]! >= 0) crossings++;
	}
	return crossings / frame.length;
}

const decimated = new Float32Array(FRAME_SAMPLES);
const MIN_LAG = 20;
const MAX_LAG = 114;
const MIN_HIGH_LAG = 4;
const correlation = new Float64Array(MAX_LAG + 5);
const energy = new Float64Array(FRAME_SAMPLES + 1);
const HIGH_TONE_SHARE = 0.95;
let pitchLag = 0;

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
	if (high >= best * HIGH_TONE_SHARE) {
		pitchLag = 0;
		return 0;
	}
	const before = correlation[bestLag - 1]!;
	const after = correlation[bestLag + 1]!;
	const curve = before - 2 * best + after;
	pitchLag = bestLag + (curve < 0 ? (0.5 * (before - after)) / curve : 0);
	return best;
}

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

function percentile(values: Float64Array, q: number): number {
	values.sort();
	return values[Math.min(values.length - 1, Math.floor(q * values.length))] ?? 0;
}

export class VoiceActivityDetector {
	readonly options: VadOptions;
	noiseDb = -62;
	coupling: number | undefined;
	delay: number | undefined;
	voiceDb: number | undefined;
	othersDb: number | undefined;
	inTurn = false;
	#confirmed = false;
	#speaking = false;
	#othersAgo = 0;
	#othersBefore: number | undefined;
	#recent = 0;
	#silentMs = 0;
	#voicedMs = 0;
	#speechMs = 0;
	#sinceSpeech = TAIL_FRAMES + 1;
	#levelSum = 0;
	#levelFrames = 0;
	#turnMs = 0;
	#barge: Float32Array;
	#bargeDb: Float64Array;
	#bargeAt = 0;
	#bargeLength = 0;
	#bargeCount = 0;
	#sinceClear = 0;
	#ducked = false;
	#eager = false;
	#window = new Float32Array(FRAME_SAMPLES * 2);
	#window2 = new Float32Array(FRAME_SAMPLES * 2);
	#played: Float32Array;
	#out = new Float32Array(HISTORY).fill(OUTPUT_FLOOR_DB);
	#outLag = new Float32Array(HISTORY);
	#in = new Float32Array(HISTORY).fill(-90);
	#frames = 0;
	#a: Float64Array;
	#b: Float64Array;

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

	echoDb(): number {
		const { maxEchoFrames, echoDecayDb } = this.options;
		const delay = this.delay;
		const first = delay === undefined ? 0 : Math.max(0, delay - 2);
		const last = delay === undefined ? maxEchoFrames : delay + 2;
		const end = Math.min(HISTORY - 1, last + Math.ceil(40 / echoDecayDb));
		let loudest = -120;
		for (let lag = first; lag <= end; lag++) {
			const out = this.#outAt(lag);
			if (out <= OUTPUT_FLOOR_DB) continue;
			loudest = Math.max(loudest, out - Math.max(0, lag - last) * echoDecayDb);
		}
		return loudest <= -120 ? -120 : loudest + (this.coupling ?? UNMEASURED_COUPLING);
	}

	threshold(echo = this.echoDb()): number {
		const base = Math.max(this.options.minDb, this.noiseDb + this.options.onsetDb);
		if (echo <= -100) return base;
		const margin =
			this.delay === undefined ? this.options.echoMarginDb : this.options.measuredEchoMarginDb;
		return Math.max(base, echo + margin);
	}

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
		const voiced = db > threshold && zeroCrossings(frame) < 0.42;
		const periodic = voiced ? periodicity(this.#window) : 0;
		const lag = voiced ? pitchLag : 0;
		const pitched = periodic >= options.voicingMin && !this.#echoPitch(lag);
		const known = this.voiceDb;
		const othersBefore = this.othersDb;
		const others = this.#hearOthers(pitched, db, speaking);

		if (!voiced && !this.inTurn && echo < this.noiseDb) {
			const rate = db < this.noiseDb ? 0.2 : 0.012;
			this.noiseDb += (Math.max(-90, Math.min(-25, db)) - this.noiseDb) * rate;
		}

		if (speaking !== this.#speaking) {
			this.#speaking = speaking;
			this.#clearBarge();
		}
		if (speaking) {
			const clear = pitched && (known === undefined || db >= known - options.nearDb);
			if (clear && !this.#bargeCount) this.#othersBefore = othersBefore;
			this.#pushBarge(clear ? lag : 0, db);
			const needed = options.bargeInFrames + (known === undefined ? UNKNOWN_VOICE_EXTRA_FRAMES : 0);
			if (
				this.#bargeCount >= needed &&
				this.#soundsLikeSpeech(known === undefined ? undefined : known - options.nearMeanDb)
			) {
				const preRollFrames = this.#bargeLength - this.#firstClear() + PRE_ROLL_EXTRA;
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
		const speech =
			pitched &&
			(known === undefined || db >= known - options.farDb) &&
			(others === undefined || db >= others + options.othersDb);
		this.#sinceSpeech = speech ? 0 : this.#sinceSpeech + 1;
		this.#pushBarge(speech ? lag : 0, db);
		if (!this.inTurn) {
			this.#recent = ((this.#recent << 1) | +speech) & ((1 << options.onsetWindow) - 1);
			if (bits(this.#recent) >= options.onsetFrames) {
				this.#beginTurn();
				this.#voicedMs = options.onsetFrames * FRAME_MS;
				this.#speechMs = this.#voicedMs;
			}
			return undefined;
		}

		this.#turnMs += FRAME_MS;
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
			if (!confirmed) return undefined;
			if (speechMs < options.minVoicedMs) return { type: "discard" };
			if (
				known !== undefined &&
				level !== undefined &&
				(level < known - options.farTurnDb ||
					(durationMs >= options.maxTurnMs && level < known - NONSTOP_BELOW))
			) {
				this.othersDb = Math.min(level, known - OTHERS_CAP);
				return { type: "discard" };
			}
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

	#hearOthers(pitched: boolean, db: number, speaking: boolean): number | undefined {
		const known = this.voiceDb;
		let others = this.othersDb;
		if (others === undefined) this.#othersAgo = 0;
		else if (pitched && db < others + this.options.othersDb) this.#othersAgo = 0;
		else this.#othersAgo++;
		if (known !== undefined && pitched && db < known - OTHERS_BELOW && speaking) {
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
		this.#outLag[slot] = outDb > OUTPUT_FLOOR_DB && typeof playback !== "number" ? UNKNOWN : 0;
		this.#in[slot] = Math.max(-90, micDb);
		this.#frames++;
		if (this.#frames % MEASURE_EVERY === 0) this.#measure();
	}

	#measure() {
		const count = Math.min(this.#frames, HISTORY);
		let active = 0;
		for (let i = 0; i < count; i++) if (this.#outAt(i) > OUTPUT_FLOOR_DB) active++;
		if (active < MEASURE_MIN_ACTIVE) return;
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
		this.coupling = Math.min(6, percentile(this.#a.subarray(0, gaps), 0.75));
	}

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

	#bargeSlot(i: number): number {
		const size = this.#barge.length;
		return (this.#bargeAt - this.#bargeLength + i + size) % size;
	}

	#firstClear(): number {
		let i = 0;
		while (i < this.#bargeLength && !this.#barge[this.#bargeSlot(i)]) i++;
		return i;
	}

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
		let pairs = 0;
		for (let i = 1; i < this.#bargeLength; i++) {
			const a = this.#barge[this.#bargeSlot(i - 1)]!;
			const b = this.#barge[this.#bargeSlot(i)]!;
			if (!a || !b) continue;
			const ratio = Math.max(a, b) / Math.min(a, b);
			folded[pairs++] = Math.abs(Math.log(ratio / Math.round(ratio)));
		}
		if (pairs < 4 || percentile(folded.subarray(0, pairs), 0.5) < this.options.glide) return false;
		const middle = percentile(lags.subarray(0, count), 0.5);
		for (let i = 0; i < count; i++) folded[i] = lags[i]!;
		for (let i = 0; i < count; i++) {
			const lag = folded[i]!;
			folded[i] = lag >= middle ? lag / Math.round(lag / middle) : lag * Math.round(middle / lag);
		}
		const sorted = folded.subarray(0, count);
		const spread = percentile(sorted, 0.9) - percentile(sorted, 0.1);
		if (spread / middle < this.options.pitchSpread) return false;
		let since = 0;
		for (let i = this.#firstClear(); i < this.#bargeLength; i++) {
			lags[since++] = this.#bargeDb[this.#bargeSlot(i)]!;
		}
		const levels = lags.subarray(0, since);
		const swing = percentile(levels, 0.9) - percentile(levels, 0.1);
		if (swing < this.options.levelSwingDb) return false;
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

function shift(window: Float32Array, frame: Float32Array) {
	window.copyWithin(0, FRAME_SAMPLES);
	window.set(
		frame.length > FRAME_SAMPLES ? frame.subarray(0, FRAME_SAMPLES) : frame,
		FRAME_SAMPLES,
	);
}

function bits(value: number): number {
	let count = 0;
	for (let v = value; v; v &= v - 1) count++;
	return count;
}
