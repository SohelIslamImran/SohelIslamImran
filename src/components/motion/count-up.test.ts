import { describe, expect, it } from "bun:test";
import { formatCount, parseCount } from "./CountUp";
import { cubicBezier } from "./tween";

describe("cubicBezier", () => {
	it("matches the CSS keyword curves", () => {
		const linear = cubicBezier(0, 0, 1, 1);
		const ease = cubicBezier(0.25, 0.1, 0.25, 1);
		for (const x of [0.1, 0.37, 0.5, 0.92]) expect(linear(x)).toBeCloseTo(x, 5);
		expect(ease(0.25)).toBeCloseTo(0.40851, 4);
		expect(ease(0.5)).toBeCloseTo(0.8024, 4);
		expect(ease(0.75)).toBeCloseTo(0.96046, 4);
	});

	it("starts and ends exactly and never decreases for the count-up curve", () => {
		const easeOut = cubicBezier(0.22, 1, 0.36, 1);
		expect(easeOut(0)).toBe(0);
		expect(easeOut(1)).toBe(1);
		let previous = 0;
		for (let step = 1; step <= 200; step++) {
			const value = easeOut(step / 200);
			expect(value).toBeGreaterThanOrEqual(previous);
			expect(value).toBeLessThanOrEqual(1);
			previous = value;
		}
	});
});

describe("count formatting", () => {
	it("keeps the prefix, suffix, decimals, and grouping of the final value", () => {
		const parsed = parseCount("$1,234.5k");
		expect(parsed).toEqual({ prefix: "$", value: 1234.5, decimals: 1, grouped: true, suffix: "k" });
		expect(parsed && formatCount(parsed, 12.25)).toBe("$12.3k");
		expect(parseCount("soon")).toBeNull();
		expect(parseCount("Since 2021")).toBeNull();
		expect(parseCount("2,021")?.value).toBe(2021);
	});
});
