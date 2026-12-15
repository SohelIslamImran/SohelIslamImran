import { describe, expect, it } from "bun:test";
import { moonPath, orbitPoint } from "./moon";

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
});
