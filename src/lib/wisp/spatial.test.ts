import { describe, expect, it } from "vitest";
import { Spring, blinkLid, nextBlink } from "./motion";
import { offerKeyFor, offersFor } from "./persona";
import { choosePerch, overlapArea, type Obstacle, type PerchInput } from "./spatial";

const seeded = (start = 7) => {
	let s = start;
	return () => {
		s = (s * 16807) % 2147483647;
		return s / 2147483647;
	};
};

// A centred reading column, a nav bar, and a button on the right.
const column: Obstacle = { x: 360, y: 80, w: 720, h: 900, weight: 1 };
const button: Obstacle = { x: 1200, y: 600, w: 160, h: 48, weight: 1.8 };

function input(patch: Partial<PerchInput> = {}): PerchInput {
	return {
		viewport: { w: 1440, h: 900 },
		size: 68,
		obstacles: [column, button],
		current: { x: 1300, y: 800 },
		mode: "wander",
		insets: { top: 76, right: 4, bottom: 8, left: 4 },
		random: seeded(),
		...patch,
	};
}

const covers = (p: { x: number; y: number }, o: Obstacle) =>
	overlapArea({ x: p.x - 34, y: p.y - 34, w: 68, h: 68 }, o) > 0;

describe("choosePerch", () => {
	it("never lands on the reading column or a control when space exists", () => {
		for (let i = 1; i < 30; i++) {
			const perch = choosePerch(input({ random: seeded(i) }));
			expect(covers(perch, column)).toBe(false);
			expect(covers(perch, button)).toBe(false);
		}
	});

	it("hugs a side edge while the visitor reads", () => {
		const perch = choosePerch(input({ mode: "reading" }));
		expect(Math.min(perch.x, 1440 - perch.x)).toBeLessThan(120);
	});

	it("settles low with room for captions when talking", () => {
		const perch = choosePerch(input({ mode: "talking", obstacles: [] }));
		expect(perch.y).toBeGreaterThan(900 * 0.5);
		expect(perch.x).toBeGreaterThan(1440 * 0.35);
	});

	it("stays inside the safe area", () => {
		const perch = choosePerch(
			input({
				viewport: { w: 375, h: 700 },
				obstacles: [],
				insets: { top: 8, right: 4, bottom: 92, left: 4 },
			}),
		);
		expect(perch.y).toBeLessThanOrEqual(700 - 92 - 34);
		expect(perch.x).toBeGreaterThanOrEqual(34);
	});
});

describe("motion", () => {
	it("springs settle on their target", () => {
		const spring = new Spring(0, 120, 14);
		spring.target = 100;
		for (let i = 0; i < 240; i++) spring.step(1 / 60);
		expect(spring.value).toBeCloseTo(100, 1);
		expect(spring.settled(0.1)).toBe(true);
	});

	it("blinks close and reopen quickly", () => {
		expect(blinkLid(-1)).toBe(1);
		expect(blinkLid(0.06)).toBeCloseTo(0, 1);
		expect(blinkLid(0.5)).toBe(1);
	});

	it("keeps blink intervals in a natural range", () => {
		const random = seeded(3);
		for (let i = 0; i < 100; i++) {
			const { delay } = nextBlink(random, 0.5);
			expect(delay).toBeGreaterThanOrEqual(0.9);
			expect(delay).toBeLessThanOrEqual(9);
		}
	});
});

describe("offers", () => {
	it("picks offers by home section, route, or project page", () => {
		expect(offerKeyFor("/", "work")).toBe("work");
		expect(offerKeyFor("/work/kuno")).toBe("project");
		expect(offerKeyFor("/story")).toBe("/story");
		expect(offerKeyFor("/unknown")).toBe("idle");
		expect(offersFor("contact").length).toBeGreaterThan(0);
	});
});
