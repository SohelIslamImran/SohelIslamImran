import { describe, expect, it } from "bun:test";
import { Attention, footprint, inside, overlaps, pickPerch, type PerchSpot } from "./perch";

const still = () => 0.5;
const base = { from: { x: 100, y: 400 }, viewportHeight: 800, random: still };

describe("pickPerch", () => {
	it("prefers a comfortable hop over a twitch or a trek", () => {
		const spots: PerchSpot[] = [
			{ x: 110, y: 400, kind: "line" },
			{ x: 380, y: 400, kind: "line" },
			{ x: 1400, y: 400, kind: "line" },
		];
		expect(pickPerch(spots, base)?.x).toBe(380);
	});

	it("keeps away from the pointer and from where it just was", () => {
		const spots: PerchSpot[] = [
			{ x: 380, y: 400, kind: "line" },
			{ x: 100, y: 120, kind: "edge" },
		];
		expect(pickPerch(spots, { ...base, pointer: { x: 390, y: 410 } })?.x).toBe(100);
		expect(pickPerch(spots, { ...base, recent: [{ x: 380, y: 400 }] })?.x).toBe(100);
	});

	it("looks ahead while the visitor scrolls down", () => {
		const spots: PerchSpot[] = [
			{ x: 100, y: 130, kind: "line" },
			{ x: 100, y: 670, kind: "line" },
		];
		expect(pickPerch(spots, { ...base, prefer: "low" })?.y).toBe(670);
	});

	it("returns null with nowhere to go", () => {
		expect(pickPerch([], base)).toBeNull();
	});
});

describe("footprint", () => {
	it("covers the body above the feet, with room to stretch", () => {
		const fp = footprint(100, 200, 24);
		expect(fp.bottom).toBeLessThan(200);
		expect(fp.top).toBeLessThan(200 - 24 * 2.2);
		expect(fp.top).toBeGreaterThan(200 - 24 * 3);
		expect(overlaps(fp, { left: 90, right: 110, top: 150, bottom: 160 })).toBe(true);
		expect(overlaps(fp, { left: 200, right: 300, top: 150, bottom: 160 })).toBe(false);
		expect(inside(fp, { left: 0, right: 400, top: 0, bottom: 400 })).toBe(true);
	});
});

describe("Attention", () => {
	it("treats a slow scroll or a still visitor as reading", () => {
		const a = new Attention();
		a.feedPointer(0);
		a.engage(0);
		expect(a.reading(1)).toBe(false);
		expect(a.reading(9)).toBe(true);
		a.feedPointer(9);
		a.feedScroll(0, 9);
		a.feedScroll(5, 9.02);
		expect(a.reading(9.05)).toBe(true);
	});

	it("skimming past is not reading", () => {
		const a = new Attention();
		a.feedPointer(0);
		let y = 0;
		for (let t = 0; t < 0.3; t += 0.016) {
			y += 40;
			a.feedScroll(y, t);
		}
		expect(Math.abs(a.scrollVelocity)).toBeGreaterThan(450);
		expect(a.reading(0.3)).toBe(false);
	});

	it("earns one act every forty seconds, three at most, and none while reading", () => {
		const a = new Attention();
		expect(a.spend()).toBe(true);
		expect(a.spend()).toBe(true);
		expect(a.spend()).toBe(true);
		expect(a.spend()).toBe(false);
		for (let t = 0; t < 41; t += 0.5) {
			a.feedPointer(t);
			a.step(0.5, t);
		}
		expect(a.spend()).toBe(true);
		expect(a.spend()).toBe(false);
		// Reading: nothing earned.
		for (let t = 100; t < 200; t += 0.5) a.step(0.5, t);
		expect(a.spend()).toBe(false);
	});
});
