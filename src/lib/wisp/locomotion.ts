import { clamp, easeInOut } from "./motion";
import type { Point } from "./spatial";

/**
 * How Wisp gets about the page: it hops, like something small with a body,
 * not a cursor that slides. A short trip is a hop (a crouch, a ballistic arc,
 * a squashy landing); a long one is a glide on a curve, shedding motes
 * behind it. Thrown, it flies under gravity and bounces off the edges of the
 * window until it runs out of puff. Pure maths in page pixels (y down), so
 * the paths can be tested without a browser.
 */

export type FlightKind = "hop" | "glide";

export interface Flight {
	kind: FlightKind;
	from: Point;
	to: Point;
	/** Seconds of crouch before take-off. */
	windup: number;
	/** Seconds in the air. */
	duration: number;
	/** Height of the arc above the higher end, px. */
	apex: number;
}

/** Trips longer than this glide instead of hopping. */
export const GLIDE_FROM_PX = 520;

export function planFlight(from: Point, to: Point, apex?: number): Flight {
	const distance = Math.hypot(to.x - from.x, to.y - from.y);
	const kind: FlightKind = distance > GLIDE_FROM_PX ? "glide" : "hop";
	return {
		kind,
		from: { ...from },
		to: { ...to },
		windup: 0.16,
		duration:
			kind === "glide"
				? clamp(0.7 + distance / 1800, 0.8, 1.5)
				: clamp(0.34 + distance / 1500, 0.36, 0.75),
		apex: apex ?? clamp(30 + distance * 0.3, 34, 150),
	};
}

/** Where a flight is at progress `u` (0 take-off … 1 landing). */
export function flightAt(flight: Flight, u: number): Point {
	const t = clamp(u, 0, 1);
	const { from, to, apex } = flight;
	if (flight.kind === "hop") {
		return {
			x: from.x + (to.x - from.x) * t,
			y: from.y + (to.y - from.y) * t - apex * 4 * t * (1 - t),
		};
	}
	const e = easeInOut(t);
	const cx = (from.x + to.x) / 2;
	const cy = Math.min(from.y, to.y) - apex;
	return {
		x: (1 - e) ** 2 * from.x + 2 * (1 - e) * e * cx + e * e * to.x,
		y: (1 - e) ** 2 * from.y + 2 * (1 - e) * e * cy + e * e * to.y,
	};
}

export interface Bounds {
	left: number;
	right: number;
	top: number;
	bottom: number;
}

export interface Fling {
	x: number;
	y: number;
	vx: number;
	vy: number;
	bounces: number;
	time: number;
}

const GRAVITY = 1100;
const AIR = 0.5;
const RESTITUTION = 0.55;
const FLOOR_RESTITUTION = 0.5;
/** Throws are capped, so a flick off a trackpad doesn't fire Wisp into orbit. */
export const MAX_THROW = 2600;

export function startFling(x: number, y: number, vx: number, vy: number): Fling {
	return {
		x,
		y,
		vx: clamp(vx, -MAX_THROW, MAX_THROW),
		vy: clamp(vy, -MAX_THROW, MAX_THROW),
		bounces: 0,
		time: 0,
	};
}

/**
 * Advance a throw by `dt`. Returns whether it bounced this step and whether
 * it is spent (three bounces, slow after a bounce, or four seconds aloft).
 */
export function stepFling(
	fling: Fling,
	dt: number,
	bounds: Bounds,
): { bounced: boolean; done: boolean } {
	fling.time += dt;
	fling.vy += GRAVITY * dt;
	const air = Math.exp(-AIR * dt);
	fling.vx *= air;
	fling.vy *= air;
	fling.x += fling.vx * dt;
	fling.y += fling.vy * dt;
	let bounced = false;
	if (fling.x < bounds.left) {
		fling.x = bounds.left;
		fling.vx = Math.abs(fling.vx) * RESTITUTION;
		bounced = true;
	} else if (fling.x > bounds.right) {
		fling.x = bounds.right;
		fling.vx = -Math.abs(fling.vx) * RESTITUTION;
		bounced = true;
	}
	if (fling.y < bounds.top) {
		fling.y = bounds.top;
		fling.vy = Math.abs(fling.vy) * RESTITUTION;
		bounced = true;
	} else if (fling.y > bounds.bottom) {
		fling.y = bounds.bottom;
		fling.vy = -Math.abs(fling.vy) * FLOOR_RESTITUTION;
		bounced = true;
	}
	if (bounced) fling.bounces++;
	const speed = Math.hypot(fling.vx, fling.vy);
	const done = fling.bounces >= 3 || (fling.bounces > 0 && speed < 160) || fling.time > 4;
	return { bounced, done };
}
