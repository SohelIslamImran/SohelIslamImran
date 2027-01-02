import type { Rgb } from "../../lib/wisp/palette";
import { footprint, inside, overlaps, type Box, type PerchSpot } from "../../lib/wisp/perch";

const HOME_SELECTOR = "main [data-wisp-home], [data-wisp-home]:not(html)";
const CLEARANCE = 8;
const HEADING_SELECTOR = "main h1, main h2, main h3";
const PERCH_SELECTOR = "main [data-perch]";
const UNTOUCHABLE =
	"a, button, input, select, textarea, label, summary, [role=button], [role=link], [contenteditable], img, video, canvas, svg, iframe, pre, code, [data-slot=nav-dock]";
const SIDE_ROOM = 100;
const NARROW = 768;
export const NARROW_RIDE = 0.28;
const KEEP_CLEAR = `${UNTOUCHABLE}, [data-wisp-clear]`;
const NO_HIDING =
	"[data-wisp-home], [aria-hidden=true], [inert], [role=tabpanel], [aria-live], [role=status], [role=log], [role=timer], [role=marquee]";
const BODY = ".wisp";
const OWN_LAYERS = ".wisp, .wisp-presence";

export interface Home {
	x: number;
	y: number;
	radius: number;
	element: Element;
	marked: boolean;
	glyph: boolean;
	text?: { node: Text; index: number };
}

let measure: CanvasRenderingContext2D | null | undefined;
const metrics = new Map<string, { ascent: number; radius: number; inkMid: number }>();

export const ROUND_DOT = 1.1;

function dotMetrics(font: string, size: number) {
	const known = metrics.get(font);
	if (known) return known;
	if (measure === undefined) measure = document.createElement("canvas").getContext("2d");
	const out = { ascent: size * 0.9, radius: size * 0.058 * ROUND_DOT, inkMid: size * 0.118 };
	if (measure) {
		measure.font = font;
		measure.letterSpacing = "0px";
		const m = measure.measureText(".");
		if (m.fontBoundingBoxAscent > 0) out.ascent = m.fontBoundingBoxAscent;
		let width = m.actualBoundingBoxRight + m.actualBoundingBoxLeft;
		let inkMid = -m.actualBoundingBoxLeft + width / 2;
		const height = m.actualBoundingBoxAscent + m.actualBoundingBoxDescent;
		if (m.actualBoundingBoxLeft === 0 && width >= m.width - 0.5 && height > 0 && height < width) {
			width = height;
			inkMid = m.width / 2;
		}
		if (width > 0) {
			out.radius = (width / 2) * ROUND_DOT;
			out.inkMid = inkMid;
		}
	}
	if (document.fonts?.status !== "loading") metrics.set(font, out);
	return out;
}

function charRect(node: Text, index: number): DOMRect {
	const range = document.createRange();
	range.setStart(node, index);
	range.setEnd(node, index + 1);
	return range.getBoundingClientRect();
}

function lastCharacter(root: Element): { node: Text; index: number } | null {
	const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
	let last: { node: Text; index: number } | null = null;
	for (let node = walker.nextNode() as Text | null; node; node = walker.nextNode() as Text | null) {
		const text = node.data;
		const index = text.trimEnd().length - 1;
		if (index >= 0) last = { node, index };
	}
	return last;
}

function dotIn(element: Element, rect: DOMRect, glyph: boolean): Omit<Home, "element" | "marked"> {
	const style = getComputedStyle(element);
	const size = Number.parseFloat(style.fontSize) || 16;
	const font = `${style.fontStyle} ${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
	const { ascent, radius, inkMid } = dotMetrics(font, size);
	const baseline = rect.top + Math.min(ascent, rect.height);
	const left = glyph ? rect.left : rect.right + size * 0.02;
	return { x: left + inkMid, y: baseline, radius, glyph };
}

export function findHome(): Home | null {
	const marked = document.querySelector(HOME_SELECTOR);
	if (marked) {
		const range = document.createRange();
		range.selectNodeContents(marked);
		const rect = [...range.getClientRects()].filter((r) => r.width > 0).at(-1);
		if (rect) {
			const home = dotIn(marked, rect, true);
			const disc = Number.parseFloat(getComputedStyle(marked, "::after").width);
			if (disc > 0) home.radius = disc / 2;
			return { ...home, element: marked, marked: true };
		}
	}
	const heading = document.querySelector("main h1");
	if (!heading || heading.matches(".sr-only")) return null;
	const last = lastCharacter(heading);
	if (!last) return null;
	const rect = charRect(last.node, last.index);
	if (!rect.width && !rect.height) return null;
	const char = last.node.data[last.index];
	const parent = last.node.parentElement ?? heading;
	return { ...dotIn(parent, rect, char === "."), element: heading, marked: false };
}

export function dotOf(element: Element): Home | null {
	const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
	let found: { node: Text; index: number } | null = null;
	for (let node = walker.nextNode() as Text | null; node; node = walker.nextNode() as Text | null) {
		const index = node.data.lastIndexOf(".");
		if (index >= 0) found = { node, index };
	}
	if (!found) return null;
	const rect = charRect(found.node, found.index);
	if (!rect.width) return null;
	const parent = found.node.parentElement ?? element;
	return { ...dotIn(parent, rect, true), element: parent, marked: false, text: found };
}

function shows(
	element: Element,
	dot: { x: number; y: number; radius: number },
	through: string,
): boolean {
	const hit = document
		.elementsFromPoint(dot.x, dot.y - dot.radius)
		.find((el) => !el.closest(through));
	return !!hit && (element.contains(hit) || hit.contains(element));
}

export function measureDot(dot: Home): Home | null {
	const at = dot.text;
	if (!at) return dot;
	const parent = at.node.parentElement;
	if (!parent || !at.node.isConnected || at.node.data[at.index] !== ".") return null;
	if (parent.closest("[inert]")) return null;
	if (parent.checkVisibility?.({ opacityProperty: true, visibilityProperty: true }) === false) {
		return null;
	}
	const rect = charRect(at.node, at.index);
	if (!rect.width) return null;
	const next = { ...dot, ...dotIn(parent, rect, true) };
	const bounds = stageBounds();
	const onStage =
		next.x > bounds.left &&
		next.x < bounds.right &&
		next.y - next.radius * 2 > bounds.top &&
		next.y < bounds.bottom;
	return !onStage || shows(parent, next, OWN_LAYERS) ? next : null;
}

export function hidingDots(radius: number, away: { x: number; y: number }): Home[] {
	const main = document.querySelector("main");
	if (!main) return [];
	const bounds = stageBounds();
	const out: Home[] = [];
	const walker = document.createTreeWalker(main, NodeFilter.SHOW_TEXT);
	let checked = 0;
	for (let node = walker.nextNode() as Text | null; node; node = walker.nextNode() as Text | null) {
		const parent = node.parentElement;
		if (!parent || !node.data.includes(".") || parent.closest(UNTOUCHABLE)) continue;
		if (parent.closest(NO_HIDING)) continue;
		const box = parent.getBoundingClientRect();
		if (box.bottom < bounds.top || box.top > bounds.bottom) continue;
		if (++checked > 400) break;
		for (const match of node.data.matchAll(/\p{L}\.(?=\s|$)/gu)) {
			const index = match.index + 1;
			const rect = charRect(node, index);
			if (!rect.width) continue;
			const dot = dotIn(parent, rect, true);
			const inside =
				dot.x > bounds.left + radius &&
				dot.x < bounds.right - radius &&
				dot.y > bounds.top + radius * 2 &&
				dot.y < bounds.bottom - radius;
			if (!inside || Math.hypot(dot.x - away.x, dot.y - away.y) <= radius * 8) continue;
			if (!shows(parent, dot, BODY)) continue;
			out.push({ ...dot, element: parent, marked: false, text: { node, index } });
		}
	}
	return out;
}

export function inkOf(element: Element): Rgb {
	const color = getComputedStyle(element).color;
	const read = readColor(color);
	if (read && read[3] > 0.1) return [read[0], read[1], read[2]];
	const probe = document.createElement("span");
	probe.style.color = "color-mix(in srgb, var(--theme-accent-text) 55%, var(--theme-ink))";
	probe.style.display = "none";
	document.body.appendChild(probe);
	const mixed = readColor(getComputedStyle(probe).color);
	probe.remove();
	return mixed ? [mixed[0], mixed[1], mixed[2]] : [0.5, 0.5, 0.55];
}

let pixel: CanvasRenderingContext2D | null | undefined;
export function readColor(value: string): [number, number, number, number] | null {
	if (pixel === undefined) {
		const canvas = document.createElement("canvas");
		canvas.width = canvas.height = 1;
		pixel = canvas.getContext("2d", { willReadFrequently: true });
	}
	if (!pixel || !value) return null;
	pixel.clearRect(0, 0, 1, 1);
	pixel.fillStyle = "#000";
	pixel.fillStyle = value;
	pixel.fillRect(0, 0, 1, 1);
	const [r = 0, g = 0, b = 0, a = 0] = pixel.getImageData(0, 0, 1, 1).data;
	if (!a) return [0, 0, 0, 0];
	return [r / 255, g / 255, b / 255, a / 255];
}

export function stageBounds(): Box {
	const vw = document.documentElement.clientWidth;
	const vh = window.innerHeight;
	const box = { left: 6, right: vw - 6, top: 6, bottom: vh - 6 };
	const visual = window.visualViewport;
	if (visual && visual.width > 0 && visual.height > 0) {
		box.left = Math.max(box.left, visual.offsetLeft + 6);
		box.right = Math.min(box.right, visual.offsetLeft + visual.width - 6);
		box.top = Math.max(box.top, visual.offsetTop + 6);
		box.bottom = Math.min(box.bottom, visual.offsetTop + visual.height - 6);
	}
	const dock = document.querySelector("[data-slot=nav-dock]")?.getBoundingClientRect();
	if (dock && dock.height > 0) {
		if (dock.top + dock.height / 2 < vh / 2) box.top = Math.max(box.top, dock.bottom + 6);
		else box.bottom = Math.min(box.bottom, dock.top - 6);
	}
	return box;
}

function visible(element: Element) {
	const r = element.getBoundingClientRect();
	return r.bottom > 0 && r.top < window.innerHeight && r.width > 0;
}

function glyphRects(element: Element): DOMRect[] {
	const rects: DOMRect[] = [];
	const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
	const range = document.createRange();
	for (let node = walker.nextNode(); node; node = walker.nextNode()) {
		if (!node.textContent?.trim()) continue;
		range.selectNodeContents(node);
		for (const rect of range.getClientRects()) if (rect.width > 1) rects.push(rect);
	}
	return rects;
}

const LINE_DROPS = [0.24, 0.14, 0.04];
const LINE_DESCENT = 0.22;

function lineSpot(heading: Element, radius: number): PerchSpot | null {
	const rects = glyphRects(heading);
	const r = rects.at(-1);
	if (!r) return null;
	const size = Number.parseFloat(getComputedStyle(heading).fontSize) || 20;
	const lines = rects.map((rect) =>
		rect.bottom < r.top + 1
			? new DOMRect(rect.x, rect.y, rect.width, rect.height - size * LINE_DESCENT)
			: rect,
	);
	const room = stageBounds().right - radius * 1.7 - 8;
	let first: PerchSpot | null = null;
	for (const drop of LINE_DROPS) {
		const y = r.bottom - size * drop;
		const edge = lines.reduce(
			(right, rect) =>
				rect.bottom > y - radius * 2.86 - CLEARANCE ? Math.max(right, rect.right) : right,
			r.right,
		);
		const x = Math.max(edge + radius * 1.25, Math.min(edge + radius * 1.7 + 9, room));
		const spot: PerchSpot = { element: heading, kind: "line", x, y };
		first ??= spot;
		const box = footprint(x, y, radius);
		const clear = {
			left: box.left - CLEARANCE,
			right: box.right + CLEARANCE,
			top: box.top - CLEARANCE,
			bottom: box.bottom + CLEARANCE,
		};
		if (!lines.some((line) => overlaps(clear, line))) return spot;
	}
	return first;
}

function edgeSpots(card: Element, radius: number): PerchSpot[] {
	const r = card.getBoundingClientRect();
	const bounds = stageBounds();
	const inset = Math.min(r.width * 0.22, 56) + radius;
	const keep = (x: number) =>
		Math.min(Math.max(x, bounds.left + radius * 1.7 + 8), bounds.right - radius * 1.7 - 8);
	return [
		{ element: card, kind: "edge", x: keep(r.right - inset), y: r.top + 1 },
		{ element: card, kind: "edge", x: keep(r.left + inset), y: r.top + 1 },
	];
}

export function findPerches(radius: number): PerchSpot[] {
	const out: PerchSpot[] = [];
	for (const heading of document.querySelectorAll(HEADING_SELECTOR)) {
		if (!visible(heading)) continue;
		const spot = lineSpot(heading, radius);
		if (spot) out.push(spot);
	}
	for (const card of document.querySelectorAll(PERCH_SELECTOR)) {
		if (visible(card)) out.push(...edgeSpots(card, radius));
	}
	return out;
}

export function respot(
	element: Element,
	kind: PerchSpot["kind"],
	radius: number,
	x: number,
): PerchSpot | null {
	if (kind === "line") return lineSpot(element, radius);
	if (kind !== "edge") return null;
	const [a, b] = edgeSpots(element, radius);
	if (!a || !b) return null;
	return Math.abs(a.x - x) <= Math.abs(b.x - x) ? a : b;
}

const NEARBY_ELEMENTS = 24;

function textRects(element: Element, cache: Map<Element, DOMRect[]>): DOMRect[] {
	let list = cache.get(element);
	if (list) return list;
	list = [];
	const owners =
		element.querySelectorAll("*").length <= NEARBY_ELEMENTS
			? [element, ...element.querySelectorAll("*")]
			: [element];
	for (const owner of owners) {
		for (const child of owner.childNodes) {
			if (child.nodeType !== Node.TEXT_NODE || !child.textContent?.trim()) continue;
			const range = document.createRange();
			range.selectNodeContents(child);
			list.push(...range.getClientRects());
		}
	}
	cache.set(element, list);
	return list;
}

export function coverage(box: Box, layer: Element, limit = Infinity): number {
	const texts = new Map<Element, DOMRect[]>();
	const vw = document.documentElement.clientWidth;
	const beside = vw - (contentColumn(vw)?.right ?? vw) > SIDE_ROOM;
	const cols = 3;
	const rows = 3;
	let score = 0;
	for (let i = 0; i < cols; i++) {
		for (let j = 0; j < rows; j++) {
			const x = box.left + ((box.right - box.left) * (i + 0.5)) / cols;
			const y = box.top + ((box.bottom - box.top) * (j + 0.5)) / rows;
			const hit = document.elementsFromPoint(x, y).find((el) => !layer.contains(el));
			if (!hit || hit === document.body || hit === document.documentElement) continue;
			if (hit.closest(KEEP_CLEAR) || (beside && hit.closest("[data-wisp-column]"))) score += 3;
			else if (textRects(hit, texts).some((r) => overlaps(box, r))) score += 3;
			if (score >= limit) return score;
		}
	}
	return score;
}

export function blocked(box: Box, layer: Element): boolean {
	const clear = {
		left: box.left - CLEARANCE,
		right: box.right + CLEARANCE,
		top: box.top - CLEARANCE,
		bottom: box.bottom + CLEARANCE,
	};
	return coverage(clear, layer, 1) > 0;
}

export function spotsBy(element: Element, radius: number, layer: Element): PerchSpot[] {
	const bounds = stageBounds();
	const line = element.matches("[data-perch], figure, picture, img, video, canvas, svg, pre")
		? null
		: lineSpot(element, radius);
	return [...(line ? [line] : []), ...edgeSpots(element, radius)].filter((spot) => {
		const box = footprint(spot.x, spot.y, radius);
		return inside(box, bounds) && !blocked(box, layer) && !onCard(box, layer);
	});
}

export function clearPerches(radius: number, layer: Element, onCards = false): PerchSpot[] {
	const bounds = stageBounds();
	return findPerches(radius).filter((spot) => {
		const box = footprint(spot.x, spot.y, radius);
		return inside(box, bounds) && !blocked(box, layer) && (onCards || !onCard(box, layer));
	});
}

export function narrow(): boolean {
	return document.documentElement.clientWidth < NARROW;
}

export interface FloatSpot {
	x: number;
	y: number;
	score: number;
	covers: number;
}

function contentColumn(vw: number): { left: number; right: number } | undefined {
	const main = document.querySelector("main");
	if (!main) return undefined;
	const rect = main.getBoundingClientRect();
	const style = getComputedStyle(main);
	const left = rect.left + Number.parseFloat(style.paddingLeft);
	const right = rect.right - Number.parseFloat(style.paddingRight);
	return right - left < vw - 120 ? { left, right } : undefined;
}

function onCard(box: Box, layer: Element): boolean {
	const vw = document.documentElement.clientWidth;
	const xs = [box.left + 2, (box.left + box.right) / 2, box.right - 2];
	const ys = [box.top + 2, (box.top + box.bottom) / 2, box.bottom - 2];
	for (const x of xs) {
		if (x < 0 || x >= vw) continue;
		for (const y of ys) {
			let el = document.elementsFromPoint(x, y).find((hit) => !layer.contains(hit)) ?? null;
			while (el && el !== document.body && !el.matches("main")) {
				if (surface(el)) return true;
				el = el.parentElement;
			}
		}
	}
	return false;
}

function surface(element: Element): boolean {
	const rect = element.getBoundingClientRect();
	const vw = document.documentElement.clientWidth;
	if (rect.width >= vw * 0.6 && rect.height >= window.innerHeight * 1.5) return false;
	const style = getComputedStyle(element);
	const fill = readColor(style.backgroundColor);
	if (fill && fill[3] > 0.04) return true;
	return Number.parseFloat(style.borderTopWidth) > 0 && style.borderTopStyle !== "none";
}

export function rideColumn(radius: number): number {
	const vw = document.documentElement.clientWidth;
	const content = contentColumn(vw);
	const right = content ? vw - content.right : 0;
	return right > radius * 3.5 ? vw - right / 2 : vw - radius * NARROW_RIDE * 1.3;
}

export function floatSpot(radius: number, layer: Element): FloatSpot {
	const bounds = stageBounds();
	const vw = document.documentElement.clientWidth;
	const content = contentColumn(vw);
	const right = content ? vw - content.right : 0;
	const left = content ? content.left : 0;
	const height = bounds.bottom - bounds.top;
	const shares = [
		0.32, 0.19, 0.72, 0.86, 0.5, 0.62, 0.42, 0.13, 0.25, 0.37, 0.46, 0.56, 0.67, 0.78, 0.92,
	];
	const candidates: { x: number }[] = [];
	if (right > radius * 3.5) candidates.push({ x: vw - right / 2 });
	if (left > radius * 3.5) candidates.push({ x: left / 2 });
	candidates.push({ x: bounds.right - radius * 1.85 });
	if (vw < NARROW) {
		candidates.push({ x: bounds.left + radius * 1.85 }, { x: vw / 2 });
	}
	let best: FloatSpot | undefined;
	let least = Infinity;
	for (const candidate of candidates) {
		for (const share of shares) {
			const y = bounds.top + height * share;
			const box = footprint(candidate.x, y, radius);
			const covers = coverage(box, layer, least);
			const score = covers + (onCard(box, layer) ? 3 : 0);
			if (score < least) {
				least = score;
				best = { x: candidate.x, y, score, covers };
				if (score === 0) return best;
			}
		}
	}
	return (
		best ?? {
			x: bounds.right - radius * 1.6,
			y: bounds.top + height * 0.72,
			score: Infinity,
			covers: Infinity,
		}
	);
}
