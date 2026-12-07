import { describe, expect, it } from "bun:test";
import { CLOSED_MOUTH, speechMouth, syllables, wordMouth, wordSeconds } from "./mouth";

const RATE = 48_000;
const BINS = 512;

/** A frame of a steady tone at `db` dBFS, and a spectrum with energy at `peaks` Hz. */
function frame(db: number, peaks: number[]) {
	const amplitude = 10 ** (db / 20) * Math.SQRT2;
	const time = new Float32Array(1024);
	for (let i = 0; i < time.length; i++) time[i] = amplitude * Math.sin(i * 0.3);
	const freq = new Float32Array(BINS).fill(-120);
	const binHz = RATE / 2 / BINS;
	for (const hz of peaks) {
		const bin = Math.round(hz / binHz);
		for (let k = -2; k <= 2; k++) freq[bin + k] = -30;
	}
	return { time, freq };
}

describe("speechMouth", () => {
	it("stays shut in silence", () => {
		const { time, freq } = frame(-80, []);
		expect(speechMouth(time, freq, RATE)).toEqual(CLOSED_MOUTH);
	});

	it("opens wider for louder speech", () => {
		const soft = frame(-42, [500, 1500]);
		const loud = frame(-22, [500, 1500]);
		const a = speechMouth(soft.time, soft.freq, RATE).open;
		const b = speechMouth(loud.time, loud.freq, RATE).open;
		expect(a).toBeGreaterThan(0);
		expect(b).toBeGreaterThan(a);
	});

	it("is wide for a bright 'ee' and round for a dark 'oo'", () => {
		const ee = frame(-25, [300, 2200]);
		const oo = frame(-25, [320, 700]);
		const wide = speechMouth(ee.time, ee.freq, RATE).width;
		const round = speechMouth(oo.time, oo.freq, RATE).width;
		expect(wide).toBeGreaterThan(0.6);
		expect(round).toBeLessThan(0.4);
	});

	it("shows teeth on a hiss", () => {
		const s = frame(-30, [5000, 6500]);
		const shape = speechMouth(s.time, s.freq, RATE);
		expect(shape.hiss).toBeGreaterThan(0.5);
	});
});

describe("wordMouth", () => {
	it("counts syllables by vowel groups, ignoring a silent e", () => {
		expect(syllables("hello")).toEqual(["e", "o"]);
		expect(syllables("make")).toEqual(["a"]);
		expect(syllables("rhythm")).toEqual(["y"]);
		expect(syllables("hmm")).toEqual(["a"]);
	});

	it("opens and closes once per syllable", () => {
		const seconds = wordSeconds("hello", 1);
		const opens = [0.15, 0.65].map((f) => wordMouth("hello", f * seconds, seconds).open);
		const closes = [0.49, 0.99].map((f) => wordMouth("hello", f * seconds, seconds).open);
		for (const open of opens) expect(open).toBeGreaterThan(0.4);
		for (const close of closes) expect(close).toBeLessThan(0.15);
	});

	it("shapes the lips by vowel and is shut outside the word", () => {
		const seconds = wordSeconds("see", 1);
		expect(wordMouth("see", seconds * 0.3, seconds).width).toBeGreaterThan(0.8);
		expect(wordMouth("you", seconds * 0.3, seconds).width).toBeLessThan(0.3);
		expect(wordMouth("see", seconds + 0.1, seconds)).toEqual(CLOSED_MOUTH);
	});
});
