import { describe, expect, it } from "bun:test";
import {
	MIN_LEAD_S,
	RATE_EASE,
	blend,
	easedRate,
	estimateSeconds,
	leadSeconds,
} from "./speech-plan";

describe("speech plan", () => {
	it("starts fast sources almost at once", () => {
		expect(leadSeconds(4, 3, 1.2)).toBe(MIN_LEAD_S);
		expect(leadSeconds(4, 1.2, 1.2)).toBe(MIN_LEAD_S);
	});

	it("holds back a slower source just enough to play to the end", () => {
		const total = 4;
		const speed = 0.8;
		const rate = 1.2;
		const lead = leadSeconds(total, speed, rate);
		// Without headroom it would still finish making audio before playback reaches the end.
		expect(lead / speed + total / rate).toBeGreaterThanOrEqual(total / speed);
		expect(lead).toBeLessThan(total);
	});

	it("holds enough to last from one chunk to the next", () => {
		const rate = 1.24;
		for (const [speed, grain] of [
			[2.3, 0.24],
			[1.2, 0.24],
			[0.9, 0.24],
			[2.3, 0.96],
		] as const) {
			const lead = leadSeconds(3, speed, rate, grain);
			// What is in hand plays for longer than the next chunk takes to arrive.
			expect(lead / rate).toBeGreaterThanOrEqual(grain / speed);
			expect(lead).toBeGreaterThan(leadSeconds(3, speed, rate));
		}
		// A fast voice with small chunks still starts almost at once.
		expect(leadSeconds(3, 2.6, rate, 0.24)).toBeLessThan(0.25);
		// Pocket's old 0.96 s chunks: the first 0.24 s alone could never carry it.
		expect(leadSeconds(3, 2.3, rate, 0.96)).toBeGreaterThan(0.5);
	});

	it("never starts a source that makes nothing", () => {
		expect(leadSeconds(2, 0, 1)).toBe(Number.POSITIVE_INFINITY);
	});

	it("keeps the character's rate for a voice made fast enough", () => {
		expect(easedRate(1.24, 4)).toBe(1.24);
		expect(easedRate(1.24, 1.24)).toBe(1.24);
		expect(easedRate(1.24, 0)).toBe(1.24);
	});

	it("eases a slower voice down towards its speed, by a semitone at most", () => {
		expect(easedRate(1.24, 1.2)).toBeCloseTo(1.2);
		expect(easedRate(1.24, 0.85)).toBeCloseTo(1.24 - RATE_EASE);
		expect(easedRate(1.12, 0.9)).toBeCloseTo(1.12 - RATE_EASE);
		// Never deeper than the voice itself.
		expect(easedRate(1.03, 0.85)).toBe(1);
		expect(easedRate(1, 0.5)).toBe(1);
	});

	it("holds back less of each sentence once the rate eases, and still never runs dry", () => {
		const total = 4;
		for (const speed of [0.85, 1, 1.15]) {
			const rate = easedRate(1.24, speed);
			const lead = leadSeconds(total, speed, rate);
			expect(lead).toBeLessThan(leadSeconds(total, speed, 1.24));
			expect(lead / speed + total / rate).toBeGreaterThanOrEqual(total / speed);
		}
		// The creature on a 0.85× device held back ~41% of every sentence; now under 37%.
		expect(leadSeconds(1, 0.85, 1.24)).toBeCloseTo(0.41, 2);
		expect(leadSeconds(1, 0.85, easedRate(1.24, 0.85))).toBeLessThan(0.37);
	});

	it("estimates sentence length from its text", () => {
		expect(estimateSeconds("Hello there, friend!", 14)).toBeCloseTo(20 / 14 + 0.25);
		expect(estimateSeconds("   ")).toBeCloseTo(0.25);
	});

	it("blends measurements gently", () => {
		expect(blend(undefined, 2)).toBe(2);
		expect(blend(2, 4, 0.5)).toBe(3);
		expect(blend(2, Number.NaN)).toBe(2);
	});
});
