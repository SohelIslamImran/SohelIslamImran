import { describe, expect, it } from "bun:test";
import { Dyn, ScrollSway, easeInOut, glideDuration, heartbeat } from "./motion";

/** Scrolls at `speed` px/s for `seconds`, then rests for `rest`; returns every offset. */
function simulate(sway: ScrollSway, speed: number, seconds: number, rest: number): number[] {
	const out: number[] = [];
	const dt = 1 / 60;
	let t = 0;
	for (; t < seconds; t += dt) {
		sway.feed(speed * dt, t);
		out.push(sway.step(dt, t));
	}
	for (const end = t + rest; t < end; t += dt) out.push(sway.step(dt, t));
	return out;
}

describe("ScrollSway", () => {
	it("is carried up with content while scrolling down, a few pixels at most", () => {
		const offsets = simulate(new ScrollSway(), 1500, 0.6, 0);
		const last = offsets.at(-1) ?? 0;
		expect(last).toBeLessThan(-4);
		expect(Math.min(...offsets)).toBeGreaterThanOrEqual(-14);
	});

	it("eases back to rest without overshooting the other way", () => {
		const offsets = simulate(new ScrollSway(), 2000, 0.5, 2);
		// No swing past rest: never noticeably positive after scrolling down.
		expect(Math.max(...offsets)).toBeLessThan(0.25);
		expect(Math.abs(offsets.at(-1) ?? 1)).toBeLessThan(0.2);
	});

	it("moves smoothly: no frame-to-frame jump", () => {
		const offsets = simulate(new ScrollSway(), 4000, 0.3, 1);
		for (let i = 1; i < offsets.length; i++) {
			expect(Math.abs((offsets[i] ?? 0) - (offsets[i - 1] ?? 0))).toBeLessThan(1.5);
		}
	});

	it("saturates softly on a very fast fling", () => {
		const offsets = simulate(new ScrollSway(), 20000, 1, 0);
		expect(Math.min(...offsets)).toBeGreaterThanOrEqual(-14);
		expect(Math.min(...offsets)).toBeLessThan(-12);
	});

	it("ignores jumps such as a route change", () => {
		const sway = new ScrollSway();
		sway.feed(-5000, 0, 900);
		let value = 0;
		for (let t = 0; t < 1; t += 1 / 60) value = sway.step(1 / 60, t);
		expect(value).toBe(0);
	});

	it("resets to rest", () => {
		const sway = new ScrollSway();
		simulate(sway, 1500, 0.5, 0);
		sway.reset();
		expect(sway.value).toBe(0);
	});
});

describe("page glide", () => {
	it("eases in and out between 0 and 1", () => {
		expect(easeInOut(0)).toBe(0);
		expect(easeInOut(1)).toBe(1);
		expect(easeInOut(0.5)).toBeCloseTo(0.5);
		expect(easeInOut(0.1)).toBeLessThan(0.1);
		expect(easeInOut(0.9)).toBeGreaterThan(0.9);
		expect(easeInOut(-1)).toBe(0);
		expect(easeInOut(2)).toBe(1);
	});

	it("takes longer for longer trips, within limits", () => {
		const short = glideDuration(120, 800);
		const screen = glideDuration(800, 800);
		const far = glideDuration(8000, 800);
		expect(short).toBeGreaterThanOrEqual(380);
		expect(screen).toBeGreaterThan(short);
		expect(far).toBeGreaterThan(screen);
		expect(glideDuration(100_000, 800)).toBe(1100);
		expect(glideDuration(-800, 800)).toBe(screen);
	});
});

describe("Dyn", () => {
	it("follows a step to the target and settles there", () => {
		const d = new Dyn(3, 1, 0);
		let y = 0;
		for (let i = 0; i < 240; i++) y = d.step(1 / 60, 10);
		expect(y).toBeCloseTo(10, 2);
	});

	it("overshoots when underdamped, and never when critically damped", () => {
		const under = new Dyn(3, 0.4, 0);
		const critical = new Dyn(3, 1, 0);
		let peakUnder = 0;
		let peakCritical = 0;
		for (let i = 0; i < 240; i++) {
			peakUnder = Math.max(peakUnder, under.step(1 / 60, 1));
			peakCritical = Math.max(peakCritical, critical.step(1 / 60, 1));
		}
		expect(peakUnder).toBeGreaterThan(1.05);
		expect(peakCritical).toBeLessThan(1.001);
	});

	it("stays finite through a long frame", () => {
		const d = new Dyn(8, 0.5, 2);
		d.step(1 / 60, 0);
		const y = d.step(0.5, 1000);
		expect(Number.isFinite(y)).toBe(true);
		expect(Math.abs(y)).toBeLessThan(5000);
	});

	it("snaps without carrying old velocity", () => {
		const d = new Dyn(2, 1, 0);
		for (let i = 0; i < 10; i++) d.step(1 / 60, 50);
		d.snap(3);
		expect(d.step(1 / 60, 3)).toBeCloseTo(3, 5);
	});
});

describe("heartbeat", () => {
	it("beats twice per cycle, the first beat stronger", () => {
		const lub = heartbeat(0.05);
		const dub = heartbeat(0.24);
		const rest = heartbeat(0.6);
		expect(lub).toBeGreaterThan(dub);
		expect(dub).toBeGreaterThan(0.4);
		expect(rest).toBeLessThan(0.01);
	});
});
