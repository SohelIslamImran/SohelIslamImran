import type { Random } from "./motion";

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
	size: number;
	obstacles: readonly Obstacle[];
	current: Point;
	pointer?: Point;
	focus?: Rect;
	mode: PerchMode;
	insets: { top: number; right: number; bottom: number; left: number };
	random: Random;
}

export interface Perch extends Point {
	cost: number;
}

export const OBSTACLE_WEIGHTS = {
	text: 1,
	title: 2,
	media: 0.7,
	control: 1.8,
	headline: 3,
	chrome: 3,
} as const;

export function overlapArea(a: Rect, b: Rect): number {
	const w = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x);
	const h = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
	return w > 0 && h > 0 ? w * h : 0;
}

export function distanceToRect(p: Point, r: Rect): number {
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

export type BubbleSide = "left" | "right" | "top" | "bottom";

export interface BubbleInput {
	viewport: { w: number; h: number };
	anchor: Point;
	body: number;
	gap: number;
	size: { w: number; h: number };
	obstacles: readonly Obstacle[];
	current?: BubbleSide;
	slide?: number;
	hold?: boolean;
}

export interface BubblePlacement {
	side: BubbleSide;
	slide: number;
	rect: Rect;
}

const BUBBLE_MARGIN = 8;
const BUBBLE_STICKINESS = 0.12;
const BUBBLE_BURIED = 0.5;
const BUBBLE_CLEAR = 0.05;
const BUBBLE_STACKED_PENALTY = 0.06;
const BUBBLE_SLIDE_PENALTY = 0.04;
const BUBBLE_PUSH_MAX = 96;
const BUBBLE_PUSH_COST = 0.002;
const BUBBLE_TOUCH_PENALTY = 0.5;
const SLIDES = [0, 1, 2, 3] as const;
const BUBBLE_DETACH_MAX = 40;

export function bubbleRect(input: BubbleInput, side: BubbleSide, slide = 0): Rect | undefined {
	const { viewport: vp, anchor, body, gap, size } = input;
	const m = BUBBLE_MARGIN;
	const clampY = (y: number) => Math.min(Math.max(y, m), vp.h - size.h - m);
	const clampX = (x: number) => Math.min(Math.max(x, m), vp.w - size.w - m);
	const besideY = clampY(
		slide === 1
			? anchor.y + body * 0.5 - size.h
			: slide === 2
				? anchor.y - body * 0.5
				: anchor.y - size.h * 0.62,
	);
	const stackedX = clampX(
		slide === 1 ? anchor.x + body - size.w : slide === 2 ? anchor.x - body : anchor.x - size.w / 2,
	);
	if (slide === 3) return pushedRect(input, side);
	switch (side) {
		case "left":
			if (anchor.x - body - gap < size.w + m) return undefined;
			return { x: anchor.x - body - gap - size.w, y: besideY, ...size };
		case "right":
			if (vp.w - anchor.x - body - gap < size.w + m) return undefined;
			return { x: anchor.x + body + gap, y: besideY, ...size };
		case "top":
			if (anchor.y - body - gap < size.h + m) return undefined;
			return { x: stackedX, y: anchor.y - body - gap - size.h, ...size };
		case "bottom":
			if (vp.h - anchor.y - body - gap < size.h + m) return undefined;
			return { x: stackedX, y: anchor.y + body + gap, ...size };
	}
}

function pushedRect(input: BubbleInput, side: BubbleSide): Rect | undefined {
	if (side !== "top" && side !== "bottom") return undefined;
	const start = bubbleRect(input, side, 0);
	if (!start) return undefined;
	const rect = { ...start };
	const heavy = input.obstacles.filter((o) => o.weight >= OBSTACLE_WEIGHTS.control);
	for (let pass = 0; pass < 2; pass++) {
		for (const obstacle of heavy) {
			if (!overlapArea(rect, obstacle)) continue;
			rect.y =
				side === "top"
					? Math.min(rect.y, obstacle.y - BUBBLE_MARGIN - rect.h)
					: Math.max(rect.y, obstacle.y + obstacle.h + BUBBLE_MARGIN);
		}
	}
	const pushed = Math.abs(rect.y - start.y);
	if (!pushed || pushed > BUBBLE_PUSH_MAX) return undefined;
	if (rect.y < BUBBLE_MARGIN || rect.y + rect.h > input.viewport.h - BUBBLE_MARGIN)
		return undefined;
	if (heavy.some((obstacle) => overlapArea(rect, obstacle))) return undefined;
	return rect;
}

export function bubbleCost(rect: Rect, obstacles: readonly Obstacle[]): number {
	let covered = 0;
	let touched = false;
	for (const obstacle of obstacles) {
		const area = overlapArea(rect, obstacle);
		covered += area * obstacle.weight;
		if (area && obstacle.weight >= OBSTACLE_WEIGHTS.headline) touched = true;
	}
	return covered / Math.max(1, rect.w * rect.h) + (touched ? BUBBLE_TOUCH_PENALTY : 0);
}

export function chooseBubbleSide(input: BubbleInput): BubblePlacement {
	const wide = input.viewport.w >= 640;
	const sides: BubbleSide[] = ["left", "right", "top", "bottom"];
	const options = sides.flatMap((side) =>
		SLIDES.flatMap((slide) => {
			const rect = bubbleRect(input, side, slide);
			if (!rect) return [];
			const reach = input.body + input.gap + BUBBLE_DETACH_MAX;
			if (slide !== 3 && distanceToRect(input.anchor, rect) > reach) return [];
			return [{ side, slide, rect }];
		}),
	);
	if (!options.length) {
		const { viewport: vp, anchor, body, gap, size } = input;
		const m = BUBBLE_MARGIN;
		return {
			side: "bottom",
			slide: 0,
			rect: {
				x: Math.min(Math.max(anchor.x - size.w / 2, m), vp.w - size.w - m),
				y: Math.min(Math.max(anchor.y + body + gap, m), vp.h - size.h - m),
				...size,
			},
		};
	}
	const current = options.find(
		(option) => option.side === input.current && option.slide === (input.slide ?? 0),
	);
	if (current && input.hold) {
		const covered = bubbleCost(current.rect, input.obstacles);
		const least = Math.min(...options.map((o) => bubbleCost(o.rect, input.obstacles)));
		if (covered < BUBBLE_BURIED || covered - least < BUBBLE_CLEAR + BUBBLE_STICKINESS)
			return current;
	}
	const besideFits = options.some((o) => o.side === "left" || o.side === "right");
	const centre = input.anchor.y;
	const cost = (option: BubblePlacement) =>
		bubbleCost(option.rect, input.obstacles) +
		(option.slide ? BUBBLE_SLIDE_PENALTY : 0) +
		(option.slide === 3
			? BUBBLE_PUSH_COST *
				(option.side === "top"
					? centre - input.body - input.gap - (option.rect.y + option.rect.h)
					: option.rect.y - (centre + input.body + input.gap))
			: 0) +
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
