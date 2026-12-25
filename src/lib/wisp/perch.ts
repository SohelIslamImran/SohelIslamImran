import type { Random } from "./motion";
import type { Point } from "./spatial";

export type PerchKind = "home" | "line" | "edge" | "float" | "dot";

export interface PerchSpot extends Point {
	kind: PerchKind;
	element?: Element;
}

export interface Box {
	left: number;
	right: number;
	top: number;
	bottom: number;
}

export function footprint(x: number, y: number, radius: number): Box {
	return {
		left: x - radius * 1.7,
		right: x + radius * 1.7,
		top: y - radius * 2.86,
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
	from: Point;
	pointer?: Point | null;
	recent?: readonly Point[];
	near?: Point;
	prefer?: "any" | "low";
	viewportHeight: number;
	random: Random;
}

const COMFORTABLE_HOP = 280;

export function scorePerch(spot: PerchSpot, ctx: PerchContext): number {
	const d = Math.hypot(spot.x - ctx.from.x, spot.y - ctx.from.y);
	let score = -Math.abs(d - COMFORTABLE_HOP) / 320;
	if (ctx.near) score -= Math.hypot(spot.x - ctx.near.x, spot.y - ctx.near.y) / 300;
	if (ctx.pointer && Math.hypot(spot.x - ctx.pointer.x, spot.y - ctx.pointer.y) < 120) score -= 1.5;
	if (ctx.recent?.some((q) => Math.hypot(q.x - spot.x, q.y - spot.y) < 30)) score -= 0.8;
	if (ctx.prefer === "low") score += (spot.y / Math.max(1, ctx.viewportHeight)) * 0.8;
	if (d < 40) score -= 2;
	return score + ctx.random() * 0.3;
}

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

const READING_SPEED = 450;
const BUDGET_MAX = 3;
const BUDGET_EVERY_S = 40;

export class Attention {
	budget = BUDGET_MAX;
	#scrollAt = Number.NEGATIVE_INFINITY;
	#scrollY: number | undefined;
	#velocity = 0;
	#pointerAt = Number.NEGATIVE_INFINITY;
	#engagedAt = Number.NEGATIVE_INFINITY;

	feedScroll(y: number, now: number) {
		if (this.#scrollY !== undefined) {
			const dt = Math.max(1 / 240, now - this.#scrollAt);
			const v = (y - this.#scrollY) / dt;
			if (Math.abs(v) < 40_000) this.#velocity += (v - this.#velocity) * 0.35;
		}
		this.#scrollY = y;
		this.#scrollAt = now;
	}

	feedPointer(now: number) {
		this.#pointerAt = now;
	}

	engage(now: number) {
		this.#engagedAt = now;
	}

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

	sinceEngaged(now: number) {
		return now - this.#engagedAt;
	}

	step(dt: number, now: number) {
		if (now - this.#scrollAt > 0.12) this.#velocity *= Math.exp(-dt * 8);
		if (!this.reading(now)) this.budget = Math.min(BUDGET_MAX, this.budget + dt / BUDGET_EVERY_S);
	}

	spend(): boolean {
		if (this.budget < 1) return false;
		this.budget -= 1;
		return true;
	}
}
