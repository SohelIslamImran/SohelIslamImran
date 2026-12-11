import type { Random } from "./motion";
import type { Point } from "./spatial";

/**
 * Where Wisp sits, and when it may do something.
 *
 * Wisp lives on the page's typography, not over it: it perches at the end of
 * a heading's last line (where a full stop would go), on the top edge of a
 * card, or at home, the headline's own full stop. The page finds the spots
 * and drops any where Wisp would cover text (`stage.ts`); this scores the
 * rest. A good perch is a comfortable hop away (not a twitch, not a trek),
 * away from the pointer, somewhere it hasn't just been, and, when the
 * visitor is scrolling on, ahead of them in the direction they are going.
 *
 * `Attention` is how much Wisp may do. It notices when the visitor is
 * reading (slow scrolling, or a still pointer and no play) and keeps still
 * then; otherwise it earns an idle act (a glance, a stretch, a hop) every
 * forty seconds, banking three at most. Blinking and breathing are free:
 * those are life, not acts.
 */

/** `dot`: tucked into a full stop on the page (the email's, or hiding in a game). */
export type PerchKind = "home" | "line" | "edge" | "float" | "dot";

/** A place to stand: the point under Wisp's body, in viewport pixels. */
export interface PerchSpot extends Point {
	kind: PerchKind;
	/** The element it belongs to, to recognise the spot again after a scroll. */
	element?: Element;
}

export interface Box {
	left: number;
	right: number;
	top: number;
	bottom: number;
}

/** The space Wisp takes standing at `x, y` (its feet): the body, with room to breathe and stretch. */
export function footprint(x: number, y: number, radius: number): Box {
	return {
		left: x - radius * 1.2,
		right: x + radius * 1.2,
		top: y - radius * 2.4,
		bottom: y - 2,
	};
}

export function overlaps(a: Box, b: Box): boolean {
	return a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
}

export function inside(inner: Box, outer: Box): boolean {
	return (
		inner.left >= outer.left &&
		inner.right <= outer.right &&
		inner.top >= outer.top &&
		inner.bottom <= outer.bottom
	);
}

export interface PerchContext {
	/** Where Wisp stands now (viewport). */
	from: Point;
	pointer?: Point | null;
	/** Spots it sat on lately (viewport), to keep it from shuttling between two. */
	recent?: readonly Point[];
	/** Prefer spots near this point (where it was set down, a thing it's showing). */
	near?: Point;
	/** "low" while the visitor scrolls down: perches ahead of them. */
	prefer?: "any" | "low";
	viewportHeight: number;
	random: Random;
}

/** A hop of about this many pixels feels like going somewhere without a trek. */
const COMFORTABLE_HOP = 280;

export function scorePerch(spot: PerchSpot, ctx: PerchContext): number {
	const d = Math.hypot(spot.x - ctx.from.x, spot.y - ctx.from.y);
	let score = -Math.abs(d - COMFORTABLE_HOP) / 320;
	if (ctx.near) score -= Math.hypot(spot.x - ctx.near.x, spot.y - ctx.near.y) / 300;
	if (ctx.pointer && Math.hypot(spot.x - ctx.pointer.x, spot.y - ctx.pointer.y) < 120) score -= 1.5;
	if (ctx.recent?.some((q) => Math.hypot(q.x - spot.x, q.y - spot.y) < 30)) score -= 0.8;
	if (ctx.prefer === "low") score += (spot.y / Math.max(1, ctx.viewportHeight)) * 0.8;
	// Staying put is not a hop.
	if (d < 40) score -= 2;
	return score + ctx.random() * 0.3;
}

/** The best of `spots` (already clear of text and inside the window), or null. */
export function pickPerch(spots: readonly PerchSpot[], ctx: PerchContext): PerchSpot | null {
	let best: PerchSpot | null = null;
	let bestScore = Number.NEGATIVE_INFINITY;
	for (const spot of spots) {
		const score = scorePerch(spot, ctx);
		if (score > bestScore) {
			bestScore = score;
			best = spot;
		}
	}
	return best;
}

/** Scrolling slower than this (px/s) is reading; faster is skimming past. */
const READING_SPEED = 450;
/** Idle acts banked at most, and seconds to earn one. */
const BUDGET_MAX = 3;
const BUDGET_EVERY_S = 40;

export class Attention {
	budget = BUDGET_MAX;
	#scrollAt = Number.NEGATIVE_INFINITY;
	#scrollY: number | undefined;
	#velocity = 0;
	#pointerAt = Number.NEGATIVE_INFINITY;
	#engagedAt = Number.NEGATIVE_INFINITY;

	/** Page scroll position at time `now` (s). */
	feedScroll(y: number, now: number) {
		if (this.#scrollY !== undefined) {
			const dt = Math.max(1 / 240, now - this.#scrollAt);
			const v = (y - this.#scrollY) / dt;
			// A jump (an anchor, a restored position) is not the visitor scrolling.
			if (Math.abs(v) < 40_000) this.#velocity += (v - this.#velocity) * 0.35;
		}
		this.#scrollY = y;
		this.#scrollAt = now;
	}

	feedPointer(now: number) {
		this.#pointerAt = now;
	}

	/** The visitor played with Wisp, talked to it, or it did something they asked. */
	engage(now: number) {
		this.#engagedAt = now;
	}

	/** Smoothed scroll speed in px/s, positive scrolling down; decays when the page stops. */
	get scrollVelocity() {
		return this.#velocity;
	}

	scrolling(now: number) {
		return now - this.#scrollAt < 0.15;
	}

	reading(now: number) {
		const slowScroll = this.scrolling(now) && Math.abs(this.#velocity) < READING_SPEED;
		const still = now - this.#pointerAt > 3 && now - this.#engagedAt > 8;
		return slowScroll || still;
	}

	/** Seconds since the visitor last played with Wisp. */
	sinceEngaged(now: number) {
		return now - this.#engagedAt;
	}

	step(dt: number, now: number) {
		if (now - this.#scrollAt > 0.12) this.#velocity *= Math.exp(-dt * 8);
		if (!this.reading(now)) this.budget = Math.min(BUDGET_MAX, this.budget + dt / BUDGET_EVERY_S);
	}

	/** Take one idle act from the budget, if there is one. */
	spend(): boolean {
		if (this.budget < 1) return false;
		this.budget -= 1;
		return true;
	}
}
