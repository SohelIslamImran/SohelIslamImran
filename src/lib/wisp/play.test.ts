import { describe, expect, it } from "bun:test";
import {
	ChaseTracker,
	CircleTracker,
	PLAY_RULES,
	PlayPlanner,
	boredom,
	dodgeSpot,
	followSpot,
	peekSpot,
	type PlayContext,
} from "./play";

const base: PlayContext = {
	now: 100,
	sinceMount: 60,
	idle: 1,
	reading: false,
	energy: 0.8,
	bias: 1,
	roam: true,
	playful: true,
	pointer: "browsing",
	known: false,
};
const bounds = {
	viewport: { w: 1280, h: 800 },
	insets: { top: 76, right: 4, bottom: 8, left: 4 },
	size: 150,
};

describe("PlayPlanner", () => {
	it("never plays while the visitor reads", () => {
		expect(new PlayPlanner().weights({ ...base, reading: true, idle: 40 })).toEqual({});
	});

	it("follows a browsing pointer, and only a mouse that is moving calmly", () => {
		const planner = new PlayPlanner();
		expect(planner.weights(base).follow).toBeGreaterThan(0);
		expect(planner.weights({ ...base, pointer: "none" }).follow).toBeUndefined();
		expect(planner.weights({ ...base, pointer: "resting" }).follow).toBeUndefined();
	});

	it("keeps games off when the owner switches play or roaming off", () => {
		const planner = new PlayPlanner();
		const bored = { ...base, idle: 40 };
		const off = planner.weights({ ...bored, playful: false });
		expect(off.follow ?? off.peek ?? off.beckon ?? off.doodle).toBeUndefined();
		const corner = planner.weights({ ...bored, roam: false });
		expect(corner.follow ?? corner.peek ?? corner.beckon ?? corner.meander).toBeUndefined();
	});

	it("only asks for attention from a visitor who hasn't met Wisp, and not at once", () => {
		const planner = new PlayPlanner();
		const ignored = { ...base, idle: 12 };
		expect(planner.weights(ignored).beckon).toBeGreaterThan(0);
		expect(planner.weights({ ...ignored, known: true }).beckon).toBeUndefined();
		expect(planner.weights({ ...ignored, sinceMount: 10 }).beckon).toBeUndefined();
	});

	it("peeks and sighs only when bored", () => {
		const planner = new PlayPlanner();
		expect(planner.weights({ ...base, idle: 5 }).peek).toBeUndefined();
		expect(planner.weights({ ...base, idle: 5 }).sigh).toBeUndefined();
		expect(planner.weights({ ...base, idle: 40 }).peek).toBeGreaterThan(0);
		expect(planner.weights({ ...base, idle: 40 }).sigh).toBeGreaterThan(0);
	});

	it("waits out cooldowns and caps the attention-seeking games per visit", () => {
		const planner = new PlayPlanner();
		const ctx = { ...base, idle: 12 };
		planner.mark("beckon", ctx.now);
		expect(planner.weights(ctx).beckon).toBeUndefined();
		const later = { ...ctx, now: ctx.now + PLAY_RULES.beckon.cooldown };
		expect(planner.weights(later).beckon).toBeGreaterThan(0);
		planner.mark("beckon", later.now);
		const muchLater = { ...ctx, now: later.now + 1000 };
		expect(planner.weights(muchLater).beckon).toBeUndefined();
	});

	it("gets bored gradually", () => {
		expect(boredom(10)).toBe(0);
		expect(boredom(30)).toBeCloseTo(0.5);
		expect(boredom(120)).toBe(1);
	});
});

describe("followSpot", () => {
	it("trails behind a moving pointer and never sits on it", () => {
		const pointer = { x: 600, y: 400 };
		const spot = followSpot(bounds, pointer, { x: 300, y: 0 }, 1)!;
		expect(spot.x).toBeLessThan(pointer.x);
		expect(Math.hypot(spot.x - pointer.x, spot.y - pointer.y)).toBeGreaterThan(bounds.size * 0.7);
	});

	it("waits beside a resting pointer on the chosen side", () => {
		expect(followSpot(bounds, { x: 600, y: 400 }, { x: 0, y: 0 }, -1)!.x).toBeLessThan(600);
		expect(followSpot(bounds, { x: 600, y: 400 }, { x: 0, y: 0 }, 1)!.x).toBeGreaterThan(600);
	});

	it("stays on screen, switching sides at an edge", () => {
		const spot = followSpot(bounds, { x: 1200, y: 400 }, { x: -300, y: 0 }, 1)!;
		expect(spot.x).toBeLessThan(1200);
		expect(spot.x).toBeLessThanOrEqual(bounds.viewport.w - 4 - bounds.size * 0.3);
		const top = followSpot(bounds, { x: 600, y: 90 }, { x: 0, y: 300 }, 1)!;
		expect(top.y).toBeGreaterThanOrEqual(bounds.insets.top + bounds.size * 0.3);
		expect(Math.hypot(top.x - 600, top.y - 90)).toBeGreaterThanOrEqual(bounds.size * 0.7);
	});

	it("gives up when every spot would sit on the pointer", () => {
		const tiny = {
			...bounds,
			viewport: { w: 200, h: 200 },
			insets: { top: 0, right: 0, bottom: 0, left: 0 },
		};
		expect(followSpot(tiny, { x: 100, y: 100 }, { x: 0, y: 0 }, 1)).toBeUndefined();
	});
});

describe("peekSpot", () => {
	it("hides half behind the edge, clear of the dock", () => {
		const right = peekSpot(bounds, "right", 20);
		expect(right.x).toBeGreaterThan(bounds.viewport.w - bounds.size * 0.1);
		expect(right.y).toBeGreaterThan(bounds.insets.top);
		expect(peekSpot(bounds, "left", 400).x).toBeLessThan(bounds.size * 0.1);
	});
});

describe("CircleTracker", () => {
	const circle = (tracker: CircleTracker, turns: number, radius: number, seconds: number) => {
		const steps = Math.round(turns * 40);
		let fired = false;
		for (let i = 0; i <= steps; i++) {
			const a = (i / 40) * Math.PI * 2;
			fired ||= tracker.feed(Math.cos(a) * radius, Math.sin(a) * radius, (i / steps) * seconds);
		}
		return fired;
	};

	it("notices a pointer circling Wisp", () => {
		expect(circle(new CircleTracker(150), 1.5, 200, 2)).toBe(true);
	});

	it("ignores half circles, far circles, and slow ones", () => {
		expect(circle(new CircleTracker(150), 0.9, 200, 1)).toBe(false);
		expect(circle(new CircleTracker(150), 2, 900, 2)).toBe(false);
		expect(circle(new CircleTracker(150), 1.5, 200, 8)).toBe(false);
	});

	it("ignores a pointer passing by in a line", () => {
		const tracker = new CircleTracker(150);
		let fired = false;
		for (let i = 0; i < 60; i++) fired ||= tracker.feed(-300 + i * 10, 120, i * 0.02);
		expect(fired).toBe(false);
	});
});

describe("ChaseTracker", () => {
	it("starts tag after three quick runs at Wisp within a few seconds", () => {
		const chase = new ChaseTracker(150);
		expect(chase.feed(200, 1500, 0)).toBe(false);
		expect(chase.feed(200, 1500, 1)).toBe(false);
		expect(chase.feed(200, 1500, 2)).toBe(true);
		// And starts counting afresh.
		expect(chase.feed(200, 1500, 3)).toBe(false);
	});

	it("ignores slow or distant pointers, one run counted once, and old runs", () => {
		const chase = new ChaseTracker(150);
		expect(chase.feed(200, 600, 0)).toBe(false);
		expect(chase.feed(400, 1500, 0)).toBe(false);
		chase.feed(200, 1500, 0);
		chase.feed(200, 1500, 0.2); // the same run
		chase.feed(200, 1500, 1);
		expect(chase.feed(200, 1500, 8)).toBe(false); // the first two were too long ago
	});

	it("forgets runs that ended on Wisp: the visitor was reaching for it", () => {
		const chase = new ChaseTracker(150);
		chase.feed(200, 1500, 0);
		chase.feed(200, 1500, 1);
		chase.reset();
		expect(chase.feed(200, 1500, 2)).toBe(false);
	});
});

describe("dodgeSpot", () => {
	it("slips straight away from the pointer, staying on screen", () => {
		const spot = dodgeSpot(bounds, { x: 600, y: 400 }, { x: 500, y: 400 });
		expect(spot.x).toBeGreaterThan(600);
		expect(spot.y).toBeCloseTo(400);
	});

	it("slides along the edge when cornered instead of into the pointer", () => {
		const here = { x: 1230, y: 400 };
		const pointer = { x: 1130, y: 400 };
		const spot = dodgeSpot(bounds, here, pointer);
		expect(spot.x).toBeLessThanOrEqual(bounds.viewport.w - bounds.insets.right);
		expect(Math.hypot(spot.x - pointer.x, spot.y - pointer.y)).toBeGreaterThan(bounds.size);
	});
});
