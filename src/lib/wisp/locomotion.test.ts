import { describe, expect, it } from "bun:test";
import { GLIDE_FROM_PX, flightAt, planFlight, startFling, stepFling } from "./locomotion";

describe("planFlight", () => {
	it("hops short trips and glides long ones", () => {
		expect(planFlight({ x: 0, y: 0 }, { x: 200, y: 0 }).kind).toBe("hop");
		expect(planFlight({ x: 0, y: 0 }, { x: GLIDE_FROM_PX + 10, y: 0 }).kind).toBe("glide");
	});

	it("takes off and lands where it should", () => {
		for (const to of [
			{ x: 180, y: -40 },
			{ x: 900, y: 300 },
		]) {
			const flight = planFlight({ x: 10, y: 20 }, to);
			expect(flightAt(flight, 0)).toEqual({ x: 10, y: 20 });
			const end = flightAt(flight, 1);
			expect(end.x).toBeCloseTo(to.x, 6);
			expect(end.y).toBeCloseTo(to.y, 6);
		}
	});

	it("arcs above both ends, highest mid-hop", () => {
		const flight = planFlight({ x: 0, y: 100 }, { x: 200, y: 100 }, 50);
		const mid = flightAt(flight, 0.5);
		expect(mid.y).toBeCloseTo(50, 6);
		expect(flightAt(flight, 0.25).y).toBeGreaterThan(mid.y);
	});

	it("keeps trips brisk", () => {
		const far = planFlight({ x: 0, y: 0 }, { x: 4000, y: 3000 });
		expect(far.duration).toBeLessThanOrEqual(1.5);
		const near = planFlight({ x: 0, y: 0 }, { x: 10, y: 0 });
		expect(near.duration).toBeGreaterThanOrEqual(0.36);
	});
});

describe("fling", () => {
	const bounds = { left: 0, right: 400, top: 0, bottom: 600 };

	it("falls, bounces off the floor, and comes to rest inside the window", () => {
		const fling = startFling(200, 100, 1800, -600);
		let bounced = 0;
		let done = false;
		for (let i = 0; i < 600 && !done; i++) {
			const step = stepFling(fling, 1 / 60, bounds);
			if (step.bounced) bounced++;
			done = step.done;
			expect(fling.x).toBeGreaterThanOrEqual(bounds.left);
			expect(fling.x).toBeLessThanOrEqual(bounds.right);
			expect(fling.y).toBeLessThanOrEqual(bounds.bottom);
		}
		expect(done).toBe(true);
		expect(bounced).toBeGreaterThan(0);
	});

	it("caps a wild throw", () => {
		const fling = startFling(0, 0, 99_000, -99_000);
		expect(Math.abs(fling.vx)).toBeLessThanOrEqual(2600);
		expect(Math.abs(fling.vy)).toBeLessThanOrEqual(2600);
	});
});
