/**
 * Wisp's playful side, as pure rules the life engine asks about. The engine
 * owns the body; this decides when a game is welcome and where to be for it.
 *
 * Plays, from calm to cheeky:
 * - `meander`: a lazy float around its perch, like a light in a breeze.
 * - `doodle`: a small figure-eight in place, when it has nothing to do.
 * - `sigh`: inhale, slump, droop: bored, and a little theatrical about it.
 * - `follow`: trails a calmly moving mouse pointer for a few seconds, never on it.
 * - `peek`: hides half behind the nearest edge, then pops out.
 * - `beckon`: two hops and a wiggle, for a visitor who hasn't met it yet.
 *
 * The rules keep play delightful rather than needy: never while the visitor
 * reads or talks to Wisp, cooldowns between games, and a cap per page visit
 * for the attention-seeking ones.
 */

import { clamp } from "./motion";
import type { Point } from "./spatial";

export type Play = "meander" | "doodle" | "sigh" | "follow" | "peek" | "beckon";

export interface PlayContext {
	/** Seconds, any monotonic clock. */
	now: number;
	/** Seconds since Wisp appeared. */
	sinceMount: number;
	/** Seconds since the visitor last moved, scrolled, typed, or tapped. */
	idle: number;
	/** The visitor is scrolling through content at reading speed. */
	reading: boolean;
	/** Wisp's own energy drive, 0–1. */
	energy: number;
	/** The CMS energy multiplier (calm 0.55, lively 1, bouncy 1.5). */
	bias: number;
	/** `wisp.motion.roam`: Wisp may leave its corner. */
	roam: boolean;
	/** `wisp.motion.playful`: games with the visitor. */
	playful: boolean;
	/** A mouse pointer, if any: resting, browsing at a calm speed, or none (touch, stale, fast). */
	pointer: "none" | "resting" | "browsing";
	/** The visitor has tapped Wisp during this visit, so it needn't ask for attention. */
	known: boolean;
}

interface PlayRule {
	/** Seconds before the same play may start again. */
	cooldown: number;
	/** Most starts per page visit. */
	perVisit?: number;
}

export const PLAY_RULES: Record<Play, PlayRule> = {
	meander: { cooldown: 8 },
	doodle: { cooldown: 25 },
	sigh: { cooldown: 45, perVisit: 4 },
	follow: { cooldown: 40, perVisit: 4 },
	peek: { cooldown: 70, perVisit: 2 },
	beckon: { cooldown: 50, perVisit: 2 },
};

/** Nobody has played with Wisp for a while: 0 below 15 s idle, 1 at 45 s. */
export function boredom(idle: number): number {
	return clamp((idle - 15) / 30, 0, 1);
}

export class PlayPlanner {
	#last = new Map<Play, number>();
	#count = new Map<Play, number>();

	/**
	 * Relative weights for the plays welcome right now; absent means not now.
	 * The life engine mixes them with its own behaviours (look, hop, fly…).
	 */
	weights(ctx: PlayContext): Partial<Record<Play, number>> {
		const out: Partial<Record<Play, number>> = {};
		const bored = boredom(ctx.idle);
		const offer = (play: Play, weight: number) => {
			if (weight > 0 && this.#ready(play, ctx.now)) out[play] = weight;
		};
		if (ctx.reading) {
			// Reading is the visitor's time: at most a quiet sigh once they stop.
			return out;
		}
		if (ctx.roam) offer("meander", 0.7 * (0.6 + ctx.energy * 0.6));
		if (ctx.playful) offer("doodle", 0.35 * ctx.bias * (0.3 + bored));
		if (bored > 0.5) offer("sigh", 0.45 * bored);
		if (!ctx.playful || !ctx.roam || ctx.sinceMount < 15) return out;
		if (ctx.pointer === "browsing" && ctx.idle < 3) offer("follow", 0.55 * ctx.bias);
		if (bored > 0.3 && ctx.sinceMount > 20) offer("peek", 0.5 * ctx.bias * bored);
		if (!ctx.known && ctx.idle > 6 && ctx.idle < 40 && ctx.sinceMount > 20) offer("beckon", 0.6);
		return out;
	}

	/** Record that a play started. */
	mark(play: Play, now: number) {
		this.#last.set(play, now);
		this.#count.set(play, (this.#count.get(play) ?? 0) + 1);
	}

	#ready(play: Play, now: number): boolean {
		const rule = PLAY_RULES[play];
		if (now - (this.#last.get(play) ?? -Infinity) < rule.cooldown) return false;
		return rule.perVisit === undefined || (this.#count.get(play) ?? 0) < rule.perVisit;
	}
}

export interface Bounds {
	viewport: { w: number; h: number };
	insets: { top: number; right: number; bottom: number; left: number };
	/** Wisp's size in pixels (the canvas square). */
	size: number;
}

/** Wisp's body fits inside this radius of its centre; keep it on screen. */
const BODY = 0.3;

/**
 * Where to float while trailing the pointer: a body's length behind its
 * motion and a little above, or beside it when it rests (then the other side
 * if a screen edge is in the way). Returns nothing when every spot would put
 * Wisp on the pointer: then it stops following.
 */
export function followSpot(
	bounds: Bounds,
	pointer: Point,
	velocity: Point,
	side: 1 | -1,
): Point | undefined {
	const { viewport, insets, size } = bounds;
	const distance = size * 0.95;
	const speed = Math.hypot(velocity.x, velocity.y);
	const beside = (s: number) => ({ x: pointer.x + s * distance, y: pointer.y - size * 0.35 });
	const candidates =
		speed > 80
			? [
					{
						x: pointer.x - (velocity.x / speed) * distance,
						y: pointer.y - (velocity.y / speed) * distance - size * 0.2,
					},
					beside(side),
					beside(-side),
				]
			: [beside(side), beside(-side)];
	const r = size * BODY;
	for (const spot of candidates) {
		const clamped = {
			x: clamp(spot.x, insets.left + r, viewport.w - insets.right - r),
			y: clamp(spot.y, insets.top + r, viewport.h - insets.bottom - r),
		};
		if (Math.hypot(clamped.x - pointer.x, clamped.y - pointer.y) >= size * 0.7) return clamped;
	}
	return undefined;
}

/** Half hidden behind the left or right edge, at the given height, clear of the dock. */
export function peekSpot(bounds: Bounds, side: "left" | "right", y: number): Point {
	const { viewport, insets, size } = bounds;
	const r = size * BODY;
	return {
		x: side === "right" ? viewport.w - size * 0.06 : size * 0.06,
		y: clamp(y, insets.top + r * 1.4, viewport.h - insets.bottom - r * 1.4),
	};
}

/**
 * Notices a pointer drawing circles around Wisp (the visitor is teasing it).
 * Feed it pointer positions relative to Wisp's centre; it says yes once the
 * pointer has gone one and a quarter turns round within a few seconds,
 * without wandering off or pausing.
 */
export class CircleTracker {
	#angle: number | undefined;
	#turned = 0;
	#since = 0;
	#at = 0;

	constructor(
		readonly size: number,
		readonly seconds = 3,
	) {}

	feed(dx: number, dy: number, now: number): boolean {
		const distance = Math.hypot(dx, dy);
		if (
			distance < this.size * 0.45 ||
			distance > this.size * 3.2 ||
			now - this.#at > 0.4 ||
			now - this.#since > this.seconds
		) {
			this.#reset(now);
		}
		this.#at = now;
		const angle = Math.atan2(dy, dx);
		if (this.#angle !== undefined) {
			let step = angle - this.#angle;
			if (step > Math.PI) step -= Math.PI * 2;
			if (step < -Math.PI) step += Math.PI * 2;
			// A reversal starts a new circle.
			if (
				this.#turned !== 0 &&
				Math.sign(step) !== Math.sign(this.#turned) &&
				Math.abs(step) > 0.05
			) {
				this.#reset(now);
			} else this.#turned += step;
		}
		this.#angle = angle;
		if (Math.abs(this.#turned) >= Math.PI * 2.5) {
			this.#reset(now);
			return true;
		}
		return false;
	}

	#reset(now: number) {
		this.#angle = undefined;
		this.#turned = 0;
		this.#since = now;
	}
}

/**
 * Notices a visitor chasing Wisp with the mouse: several quick runs at it
 * within a few seconds. Then Wisp plays tag. Feed it every pointer move with
 * the distance to Wisp and how fast the pointer is closing in.
 */
export class ChaseTracker {
	#runs = 0;
	#first = -Infinity;
	#last = -Infinity;

	constructor(
		readonly size: number,
		readonly runs = 3,
		readonly seconds = 6,
	) {}

	feed(distance: number, closingSpeed: number, now: number): boolean {
		if (distance > this.size * 1.8 || closingSpeed < 1100 || now - this.#last < 0.5) return false;
		this.#last = now;
		if (now - this.#first > this.seconds) {
			this.#first = now;
			this.#runs = 0;
		}
		this.#runs++;
		if (this.#runs < this.runs) return false;
		this.reset();
		return true;
	}

	/** The pointer reached Wisp: those runs were a visitor reaching for it, not a chase. */
	reset() {
		this.#runs = 0;
		this.#first = -Infinity;
	}
}

/**
 * Where to slip to when the pointer reaches for Wisp in a game of tag: a
 * body and a half straight away from it, kept on screen. Cornered, Wisp
 * slides along the edge instead, whichever way leaves more room.
 */
export function dodgeSpot(bounds: Bounds, here: Point, pointer: Point): Point {
	const { viewport, insets, size } = bounds;
	const r = size * BODY;
	const box = {
		left: insets.left + r,
		right: viewport.w - insets.right - r,
		top: insets.top + r,
		bottom: viewport.h - insets.bottom - r,
	};
	const inside = (p: Point) => ({
		x: clamp(p.x, box.left, box.right),
		y: clamp(p.y, box.top, box.bottom),
	});
	let dx = here.x - pointer.x;
	let dy = here.y - pointer.y;
	const length = Math.hypot(dx, dy) || 1;
	dx /= length;
	dy /= length;
	const reach = size * 1.5;
	const away = inside({ x: here.x + dx * reach, y: here.y + dy * reach });
	if (Math.hypot(away.x - pointer.x, away.y - pointer.y) >= size) return away;
	// Cornered: slide sideways, perpendicular to the pointer.
	const left = inside({ x: here.x - dy * reach * 1.4, y: here.y + dx * reach * 1.4 });
	const right = inside({ x: here.x + dy * reach * 1.4, y: here.y - dx * reach * 1.4 });
	const gap = (p: Point) => Math.hypot(p.x - pointer.x, p.y - pointer.y);
	return gap(left) >= gap(right) ? left : right;
}
