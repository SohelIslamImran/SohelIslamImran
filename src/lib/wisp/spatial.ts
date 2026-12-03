import type { Random } from "./motion";

/**
 * Where should Wisp sit? Candidate perches on a grid are scored against a map
 * of what is on screen. Text, media, and especially controls are expensive to
 * cover. The mode decides what else matters: hugging an edge while the visitor
 * reads, staying near the pointer when they are playing, sitting near a section
 * Wisp wants to talk about, or settling somewhere with room for captions.
 */

export interface Point {
	x: number;
	y: number;
}

export interface Rect {
	x: number;
	y: number;
	w: number;
	h: number;
}

export interface Obstacle extends Rect {
	weight: number;
}

export type PerchMode = "wander" | "reading" | "engaged" | "talking" | "offer";

export interface PerchInput {
	viewport: { w: number; h: number };
	/** Side of the square Wisp occupies, glow excluded. */
	size: number;
	obstacles: readonly Obstacle[];
	current: Point;
	pointer?: Point;
	focus?: Rect;
	mode: PerchMode;
	/** Space reserved at the viewport edges (site header, dock). */
	insets: { top: number; right: number; bottom: number; left: number };
	random: Random;
}

export interface Perch extends Point {
	cost: number;
}

export const OBSTACLE_WEIGHTS = {
	text: 1,
	media: 0.7,
	control: 1.8,
	chrome: 3,
} as const;

export function overlapArea(a: Rect, b: Rect): number {
	const w = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x);
	const h = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
	return w > 0 && h > 0 ? w * h : 0;
}

function distanceToRect(p: Point, r: Rect): number {
	const dx = Math.max(r.x - p.x, 0, p.x - (r.x + r.w));
	const dy = Math.max(r.y - p.y, 0, p.y - (r.y + r.h));
	return Math.hypot(dx, dy);
}

export function perchCost(input: PerchInput, at: Point): number {
	const { viewport, size, obstacles, current, pointer, focus, mode } = input;
	const diagonal = Math.hypot(viewport.w, viewport.h);
	const body: Rect = { x: at.x - size / 2, y: at.y - size / 2, w: size, h: size };
	const area = size * size;

	let cost = 0;
	for (const obstacle of obstacles) {
		// Controls get a margin and a flat penalty: even a sliver over a button blocks a click.
		const control = obstacle.weight >= OBSTACLE_WEIGHTS.control;
		const pad = control ? 6 : 0;
		const covered = overlapArea(body, {
			x: obstacle.x - pad,
			y: obstacle.y - pad,
			w: obstacle.w + pad * 2,
			h: obstacle.h + pad * 2,
		});
		if (covered) cost += (covered / area) * obstacle.weight * 4 + (control ? 1.5 : 0);
	}

	const edge = Math.min(at.x, viewport.w - at.x) / (viewport.w / 2);
	const travel = Math.hypot(at.x - current.x, at.y - current.y);

	switch (mode) {
		case "reading":
			cost += edge * 2.2 + (travel / diagonal) * 1.5;
			break;
		case "engaged":
			if (pointer) {
				const d = Math.hypot(at.x - pointer.x, at.y - pointer.y);
				cost += (d / diagonal) * 3 + (d < size * 1.3 ? 1.2 : 0);
			}
			break;
		case "talking": {
			// Lower half, away from the left edge, so the caption has room above or beside.
			cost += Math.max(0, 0.55 - at.y / viewport.h) * 3;
			cost += Math.max(0, 0.35 - at.x / viewport.w) * 2;
			cost += (travel / diagonal) * 0.6;
			break;
		}
		case "offer":
			cost += (travel / diagonal) * 0.4;
			break;
		default:
			cost += edge * 0.6 + (travel / diagonal) * 1.1 + (travel < size * 1.5 ? 0.8 : 0);
	}

	if (focus) cost += (distanceToRect(at, focus) / diagonal) * 4;

	if (pointer && mode !== "engaged") {
		const d = Math.hypot(at.x - pointer.x, at.y - pointer.y);
		const radius = size * 2;
		if (d < radius) cost += 1.5 * (1 - d / radius);
	}
	return cost;
}

/** Picks a perch centre. Chooses among the best few so behaviour stays a little surprising. */
export function choosePerch(input: PerchInput): Perch {
	const { viewport, size, insets, random } = input;
	const margin = 10;
	const minX = insets.left + size / 2 + margin;
	const maxX = viewport.w - insets.right - size / 2 - margin;
	const minY = insets.top + size / 2 + margin;
	const maxY = viewport.h - insets.bottom - size / 2 - margin;
	if (maxX <= minX || maxY <= minY) {
		return { x: viewport.w - size, y: viewport.h - size, cost: 0 };
	}
	const step = Math.max(28, size * 0.6);
	const candidates: Perch[] = [];
	for (let y = minY; y <= maxY + 0.5; y += step) {
		for (let x = minX; x <= maxX + 0.5; x += step) {
			const at = { x: Math.min(x, maxX), y: Math.min(y, maxY) };
			candidates.push({ ...at, cost: perchCost(input, at) + random() * 0.25 });
		}
	}
	// Always consider the exact edges so a perch can hug the side of the screen.
	for (let y = minY; y <= maxY + 0.5; y += step) {
		for (const x of [minX, maxX]) {
			const at = { x, y: Math.min(y, maxY) };
			candidates.push({ ...at, cost: perchCost(input, at) + random() * 0.25 });
		}
	}
	candidates.sort((a, b) => a.cost - b.cost);
	const pool = candidates.slice(0, 4);
	const weights = pool.map((c) => Math.exp(-(c.cost - pool[0]!.cost) * 3));
	let pick = random() * weights.reduce((sum, w) => sum + w, 0);
	for (let i = 0; i < pool.length; i++) {
		pick -= weights[i]!;
		if (pick <= 0) return pool[i]!;
	}
	return pool[0]!;
}

// ── Caption bubble ──────────────────────────────────────────────────────────

export type BubbleSide = "left" | "right" | "top" | "bottom";

export interface BubbleInput {
	viewport: { w: number; h: number };
	/** Wisp's centre. */
	anchor: Point;
	/** Distance from the centre to the edge of Wisp's body. */
	body: number;
	gap: number;
	size: { w: number; h: number };
	obstacles: readonly Obstacle[];
	/** The side the bubble is on now, kept unless another is clearly better. */
	current?: BubbleSide;
	/** Keep `current` whatever the cost while it still fits (it moved there a moment ago). */
	hold?: boolean;
}

export interface BubblePlacement {
	side: BubbleSide;
	rect: Rect;
}

const BUBBLE_MARGIN = 8;
/** How much less content another side must cover before the bubble jumps there. */
const BUBBLE_STICKINESS = 0.12;
/** On wide screens a bubble beside Wisp reads better than one above or below. */
const BUBBLE_STACKED_PENALTY = 0.06;

/** Where the bubble would sit on `side`, or undefined when it doesn't fit there. */
export function bubbleRect(input: BubbleInput, side: BubbleSide): Rect | undefined {
	const { viewport: vp, anchor, body, gap, size } = input;
	const m = BUBBLE_MARGIN;
	const clampY = (y: number) => Math.min(Math.max(y, m), vp.h - size.h - m);
	const clampX = (x: number) => Math.min(Math.max(x, m), vp.w - size.w - m);
	switch (side) {
		case "left":
			if (anchor.x - body - gap < size.w + m) return undefined;
			return { x: anchor.x - body - gap - size.w, y: clampY(anchor.y - size.h * 0.62), ...size };
		case "right":
			if (vp.w - anchor.x - body - gap < size.w + m) return undefined;
			return { x: anchor.x + body + gap, y: clampY(anchor.y - size.h * 0.62), ...size };
		case "top":
			if (anchor.y - body - gap < size.h + m) return undefined;
			return { x: clampX(anchor.x - size.w / 2), y: anchor.y - body - gap - size.h, ...size };
		case "bottom":
			if (vp.h - anchor.y - body - gap < size.h + m) return undefined;
			return { x: clampX(anchor.x - size.w / 2), y: anchor.y + body + gap, ...size };
	}
}

/** Share of the bubble that covers content, weighted like perches (controls cost most). */
export function bubbleCost(rect: Rect, obstacles: readonly Obstacle[]): number {
	let covered = 0;
	for (const obstacle of obstacles) covered += overlapArea(rect, obstacle) * obstacle.weight;
	return covered / Math.max(1, rect.w * rect.h);
}

/**
 * Picks the side of Wisp for its caption bubble: one that fits, covering as
 * little of the page (especially buttons and links) as possible, and staying
 * put unless another side is clearly better, so the bubble doesn't hop about.
 */
export function chooseBubbleSide(input: BubbleInput): BubblePlacement {
	const wide = input.viewport.w >= 640;
	const sides: BubbleSide[] = ["left", "right", "top", "bottom"];
	const options = sides
		.map((side) => ({ side, rect: bubbleRect(input, side) }))
		.filter((option): option is BubblePlacement => !!option.rect);
	if (!options.length) {
		// Nowhere fits cleanly (a tiny viewport): below, held inside the screen.
		const { viewport: vp, anchor, body, gap, size } = input;
		const m = BUBBLE_MARGIN;
		return {
			side: "bottom",
			rect: {
				x: Math.min(Math.max(anchor.x - size.w / 2, m), vp.w - size.w - m),
				y: Math.min(Math.max(anchor.y + body + gap, m), vp.h - size.h - m),
				...size,
			},
		};
	}
	const current = options.find((option) => option.side === input.current);
	if (current && input.hold) return current;
	const besideFits = options.some((o) => o.side === "left" || o.side === "right");
	const cost = (option: BubblePlacement) =>
		bubbleCost(option.rect, input.obstacles) +
		(wide && besideFits && (option.side === "top" || option.side === "bottom")
			? BUBBLE_STACKED_PENALTY
			: 0);
	let best = options[0]!;
	let bestCost = cost(best);
	for (const option of options.slice(1)) {
		const value = cost(option);
		if (value < bestCost) {
			best = option;
			bestCost = value;
		}
	}
	if (current && cost(current) <= bestCost + BUBBLE_STICKINESS) return current;
	return best;
}
