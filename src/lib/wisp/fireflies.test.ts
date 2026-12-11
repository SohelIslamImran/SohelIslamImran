import { describe, expect, it } from "bun:test";
import { Swarm } from "./fireflies";

const R = 24;
const seeded = (seed: number) => () => {
	seed = (seed * 1664525 + 1013904223) >>> 0;
	return seed / 4294967296;
};

function run(swarm: Swarm, seconds: number, x = 0, y = 0, dt = 1 / 60) {
	for (let t = 0; t < seconds; t += dt) swarm.step(dt, x, y, R);
}

const reach = (swarm: Swarm, x: number, y: number) =>
	Math.max(...swarm.views(R).map((fly) => Math.hypot(fly.x - x, fly.y - y)));

describe("Swarm", () => {
	it("keeps its fireflies close round Wisp, passing in front and behind", () => {
		const swarm = new Swarm(5, seeded(3));
		swarm.place(0, 0, R);
		let front = false;
		let behind = false;
		for (let t = 0; t < 12; t += 1 / 60) {
			swarm.step(1 / 60, 0, 0, R);
			expect(reach(swarm, 0, 0)).toBeLessThanOrEqual(2.35 * R + 1e-6);
			for (const fly of swarm.views(R)) {
				if (fly.z > 0.3) front = true;
				if (fly.z < -0.3) behind = true;
			}
		}
		expect(front && behind).toBe(true);
	});

	it("trails behind when Wisp darts off, and catches up", () => {
		const swarm = new Swarm(5, seeded(4));
		swarm.place(0, 0, R);
		run(swarm, 1);
		run(swarm, 0.05, 400, 0);
		// Still near where Wisp was, at the edge of their reach.
		expect(reach(swarm, 400, 0)).toBeGreaterThan(1.9 * R);
		run(swarm, 3, 400, 0);
		expect(reach(swarm, 400, 0)).toBeLessThan(2.3 * R);
	});

	it("scatters at a start and drifts back", () => {
		const swarm = new Swarm(5, seeded(5));
		swarm.place(0, 0, R);
		run(swarm, 1);
		swarm.scatter(0, 0, 1);
		run(swarm, 0.1);
		expect(reach(swarm, 0, 0)).toBeGreaterThan(2 * R);
		run(swarm, 4);
		expect(reach(swarm, 0, 0)).toBeLessThan(2.3 * R);
	});

	it("lets one be swallowed, once, and brings it back later", () => {
		const swarm = new Swarm(5, seeded(6));
		swarm.place(0, 0, R);
		run(swarm, 1);
		expect(swarm.gulp(0, 6)).toBe(true);
		// Only one at a time.
		expect(swarm.gulp(0, 6)).toBe(false);
		let swallowed = 0;
		for (let t = 0; t < 2; t += 1 / 60) {
			swarm.step(1 / 60, 0, 0, R);
			if (swarm.swallowed) swallowed++;
		}
		expect(swallowed).toBe(1);
		const dark = swarm.views(R).filter((fly) => fly.light < 0.02).length;
		expect(dark).toBe(1);
		run(swarm, 5);
		expect(swarm.views(R).every((fly) => fly.light > 0.05)).toBe(true);
	});

	it("moves with Wisp's frame when it rides the window", () => {
		const swarm = new Swarm(5, seeded(7));
		swarm.place(0, 0, R);
		const before = swarm.views(R).map((fly) => fly.y);
		swarm.shift(0, 500);
		swarm.views(R).forEach((fly, i) => expect(fly.y - before[i]!).toBeCloseTo(500, 6));
	});

	it("fades out with Wisp's presence", () => {
		const swarm = new Swarm(5, seeded(8));
		swarm.place(0, 0, R);
		swarm.presence = 0;
		run(swarm, 2);
		expect(swarm.views(R).every((fly) => fly.light < 0.01)).toBe(true);
	});
});
