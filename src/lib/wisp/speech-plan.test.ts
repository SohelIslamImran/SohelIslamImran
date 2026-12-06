import { describe, expect, it } from "bun:test";
import { MIN_LEAD_S, blend, estimateSeconds, leadSeconds } from "./speech-plan";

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

	it("never starts a source that makes nothing", () => {
		expect(leadSeconds(2, 0, 1)).toBe(Number.POSITIVE_INFINITY);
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
