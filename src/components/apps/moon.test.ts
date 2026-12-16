import { describe, expect, it } from "bun:test";
import { monthPhases, moonPath, orbitPoint } from "./moon";

describe("budget moon", () => {
	it("draws a full moon, a half moon and nothing", () => {
		expect(moonPath(1, 10)).toBe("M0 -10A10 10 0 0 0 0 10A10 10 0 0 0 0 -10Z");
		expect(moonPath(0.5, 10)).toBe("M0 -10A10 10 0 0 0 0 10A0 10 0 0 1 0 -10Z");
		expect(moonPath(0, 10)).toBe("M0 -10A10 10 0 0 0 0 10A10 10 0 0 1 0 -10Z");
	});

	it("clamps an overspent or unspent budget", () => {
		expect(moonPath(-0.4, 10)).toBe(moonPath(0, 10));
		expect(moonPath(1.3, 10)).toBe(moonPath(1, 10));
	});

	it("starts the month at the top of the orbit and runs clockwise", () => {
		const top = orbitPoint(0, 30, 100);
		const right = orbitPoint(7.5, 30, 100);
		expect(top.x).toBeCloseTo(0);
		expect(top.y).toBeCloseTo(-100);
		expect(right.x).toBeCloseTo(100);
		expect(right.y).toBeCloseTo(0);
	});

	it("wanes evenly through the month and bites on bill days", () => {
		const month = monthPhases(600, 30, [
			{ label: "Rent", day: 1, amount: 180 },
			{ label: "Gym", day: 20, amount: 30 },
		]);
		expect(month).toHaveLength(30);
		expect(month[0]).toEqual({ day: 1, share: (600 - 13 - 180) / 600, bill: "Rent" });
		expect(month[1]?.bill).toBeUndefined();
		expect(month[18]!.share - month[19]!.share).toBeCloseTo((13 + 30) / 600);
		expect(month[29]?.share).toBeCloseTo(0);
	});
});
