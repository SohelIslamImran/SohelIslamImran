import { describe, expect, it } from "bun:test";
import { Spring, blinkLid, nextBlink } from "./motion";
import { offerKeyFor, offersFor } from "./offers";
import {
	bubbleRect,
	chooseBubbleSide,
	choosePerch,
	distanceToRect,
	OBSTACLE_WEIGHTS,
	overlapArea,
	type BubbleInput,
	type Obstacle,
	type PerchInput,
} from "./spatial";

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
		// The lid gathers speed as it drops: less than halfway down at half the closing time.
		expect(blinkLid(0.035)).toBeGreaterThan(0.5);
		// Shut long enough for a 30 fps frame to land on it.
		expect(blinkLid(0.07)).toBe(0);
		expect(blinkLid(0.099)).toBe(0);
		// It lifts slower than it fell, easing open, and is done well under a third of a second.
		expect(blinkLid(0.15)).toBeGreaterThan(0.6);
		expect(blinkLid(0.25)).toBe(1);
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

describe("chooseBubbleSide", () => {
	const base: BubbleInput = {
		viewport: { w: 1200, h: 800 },
		anchor: { x: 600, y: 400 },
		body: 33,
		gap: 12,
		size: { w: 280, h: 90 },
		obstacles: [],
	};

	it("measures how far a point is from a box", () => {
		const box = { x: 10, y: 10, w: 20, h: 20 };
		expect(distanceToRect({ x: 15, y: 15 }, box)).toBe(0);
		expect(distanceToRect({ x: 0, y: 15 }, box)).toBe(10);
		expect(distanceToRect({ x: 33, y: 34 }, box)).toBe(5);
	});

	it("never keeps the words far from Wisp, even held inside the screen", () => {
		// Near the bottom edge, a spot beside Wisp lined up with its bottom would be held up
		// the screen; one pushed past the detach limit isn't offered.
		const low: BubbleInput = { ...base, anchor: { x: 600, y: 780 }, size: { w: 280, h: 400 } };
		const placed = chooseBubbleSide(low);
		expect(distanceToRect(low.anchor, placed.rect)).toBeLessThanOrEqual(low.body + low.gap + 40);
	});

	it("only offers sides where the bubble fits", () => {
		expect(bubbleRect({ ...base, anchor: { x: 100, y: 400 } }, "left")).toBeUndefined();
		expect(bubbleRect({ ...base, anchor: { x: 100, y: 400 } }, "right")).toBeDefined();
	});

	it("prefers a side over above or below on wide screens", () => {
		expect(["left", "right"]).toContain(chooseBubbleSide(base).side);
	});

	it("moves off a button or headline when another side is clear", () => {
		const left = bubbleRect(base, "left")!;
		const button: Obstacle = { ...left, weight: 1.8 };
		expect(chooseBubbleSide({ ...base, obstacles: [button] }).side).not.toBe("left");
	});

	it("stays put unless another side is clearly better", () => {
		const right = bubbleRect(base, "right")!;
		const speck: Obstacle = { x: right.x, y: right.y, w: 20, h: 20, weight: 1 };
		expect(chooseBubbleSide({ ...base, obstacles: [speck], current: "right" }).side).toBe("right");
	});

	it("holds a side it just moved to while it still fits", () => {
		const left = bubbleRect(base, "left")!;
		const corner: Obstacle = { ...left, w: left.w / 2, h: left.h / 2, weight: 1.8 };
		const input = { ...base, obstacles: [corner], current: "left" as const };
		expect(chooseBubbleSide({ ...input, hold: true }).side).toBe("left");
		expect(chooseBubbleSide(input).side).not.toBe("left");
	});

	it("leaves a held side once the page lies under it and a clear spot is free", () => {
		const left = bubbleRect(base, "left")!;
		const button: Obstacle = { ...left, weight: 1.8 };
		const input = { ...base, obstacles: [button], current: "left" as const, hold: true };
		expect(chooseBubbleSide(input).side).not.toBe("left");
	});

	it("chooses between above and below on a phone by what is covered", () => {
		const phone: BubbleInput = {
			...base,
			viewport: { w: 390, h: 844 },
			anchor: { x: 330, y: 500 },
			size: { w: 300, h: 100 },
		};
		const top = bubbleRect(phone, "top")!;
		const headline: Obstacle = { ...top, weight: 1 };
		expect(chooseBubbleSide({ ...phone, obstacles: [headline] }).side).toBe("bottom");
	});

	it("slides along a side to clear the headline", () => {
		const phone: BubbleInput = {
			...base,
			viewport: { w: 390, h: 844 },
			anchor: { x: 360, y: 400 },
			size: { w: 280, h: 60 },
		};
		// The headline starts just below Wisp's middle; the page's header sits above.
		const headline: Obstacle = { x: 0, y: 418, w: 390, h: 300, weight: OBSTACLE_WEIGHTS.headline };
		const header: Obstacle = { x: 0, y: 0, w: 390, h: 300, weight: OBSTACLE_WEIGHTS.chrome };
		const placed = chooseBubbleSide({ ...phone, obstacles: [headline, header] });
		expect(placed).toMatchObject({ side: "left", slide: 1 });
		expect(placed.rect.y + placed.rect.h).toBeLessThanOrEqual(headline.y);
	});

	it("covers paragraph text before the headline", () => {
		const phone: BubbleInput = {
			...base,
			viewport: { w: 390, h: 844 },
			anchor: { x: 200, y: 400 },
			size: { w: 300, h: 80 },
		};
		const top = bubbleRect(phone, "top")!;
		const bottom = bubbleRect(phone, "bottom")!;
		// Too tall to clear by going above it.
		const headline: Obstacle = {
			...top,
			y: top.y - 200,
			h: top.h + 200,
			weight: OBSTACLE_WEIGHTS.headline,
		};
		const paragraph: Obstacle = { ...bottom, weight: OBSTACLE_WEIGHTS.text };
		expect(chooseBubbleSide({ ...phone, obstacles: [headline, paragraph] }).side).toBe("bottom");
	});

	it("moves a little further from Wisp to clear the headline", () => {
		const phone: BubbleInput = {
			...base,
			viewport: { w: 390, h: 844 },
			anchor: { x: 370, y: 230 },
			size: { w: 288, h: 57 },
		};
		// The headline runs beside and below Wisp from a little above it; room above that.
		const headline: Obstacle = { x: 20, y: 150, w: 350, h: 170, weight: OBSTACLE_WEIGHTS.headline };
		const placed = chooseBubbleSide({ ...phone, obstacles: [headline] });
		expect(placed).toMatchObject({ side: "top", slide: 3 });
		expect(placed.rect.y + placed.rect.h).toBeLessThanOrEqual(headline.y);
		expect(bubbleRect(phone, "top", 0)!.y - placed.rect.y).toBeLessThanOrEqual(96);
	});

	it("holds its slide as well as its side", () => {
		const left2 = bubbleRect(base, "left", 2)!;
		const button: Obstacle = {
			...left2,
			w: left2.w / 2,
			h: left2.h / 2,
			weight: OBSTACLE_WEIGHTS.control,
		};
		const input = { ...base, obstacles: [button], current: "left" as const, slide: 2 };
		expect(chooseBubbleSide({ ...input, hold: true })).toMatchObject({ side: "left", slide: 2 });
		expect(chooseBubbleSide(input)).not.toMatchObject({ side: "left", slide: 2 });
	});
});
