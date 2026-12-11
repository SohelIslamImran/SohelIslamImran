import type { Rgb } from "../../lib/wisp/palette";
import { footprint, inside, overlaps, type Box, type PerchSpot } from "../../lib/wisp/perch";

/**
 * The page as Wisp's world: where its home is, where it can sit, and what it
 * must not cover. Everything here reads the live DOM in viewport pixels;
 * the choices are made in `lib/wisp/perch.ts`.
 *
 * **Home** is the full stop at the end of the page's headline. The home page
 * marks it (`[data-wisp-home]`, a span round the headline's last mark, so
 * Wisp can take its place and leave the line without it while it is out);
 * elsewhere it is the end of `main h1`: its own full stop if it has one, or
 * the spot where a full stop would go. The dot is measured from the font
 * itself (canvas text metrics), so asleep Wisp is exactly that full stop:
 * same size, same baseline, same ink.
 *
 * **Perches** are where a full stop could be: the end of a heading's last
 * line, plus the top edges of anything marked `[data-perch]` (cards).
 * **Clearance** samples the page under Wisp's footprint: it never sits on
 * text, links, buttons, fields or media, nor on the site's dock. With
 * nowhere to sit it hovers low in a margin; a phone has none, so there it
 * peeks in from the window's edge, covering as little as it can.
 */

const HOME_SELECTOR = "main [data-wisp-home], [data-wisp-home]:not(html)";
const HEADING_SELECTOR = "main h1, main h2, main h3";
const PERCH_SELECTOR = "main [data-perch]";
const UNTOUCHABLE =
	"a, button, input, select, textarea, label, summary, [role=button], [role=link], [contenteditable], img, video, canvas, svg, iframe, pre, code, [data-slot=nav-dock]";
/**
 * Text that is no place to hide: home, text hidden from assistive tech or
 * inert, and text that changes by itself or at a click (tab panels, live
 * regions), which would leave Wisp on a spot the words have left.
 */
const NO_HIDING =
	"[data-wisp-home], [aria-hidden=true], [inert], [role=tabpanel], [aria-live], [role=status], [role=log], [role=timer], [role=marquee]";
/** Wisp's own layer: looked through when checking what the page shows. */
const BODY = ".wisp";
/** Wisp's layer and its presence layer (captions, whispers). */
const OWN_LAYERS = ".wisp, .wisp-presence";

export interface Home {
	/** Centre of the dot and the baseline under it, viewport px. */
	x: number;
	y: number;
	/** Radius of the dot, px. */
	radius: number;
	element: Element;
	/** The page marked it (`[data-wisp-home]`): Wisp may hide the real glyph while it is out. */
	marked: boolean;
	/** The page has a full stop there (marked, or the h1's own); else Wisp is one. */
	glyph: boolean;
	/** The full stop's character in the page's text, to measure it again as the layout moves. */
	text?: { node: Text; index: number };
}

let measure: CanvasRenderingContext2D | null | undefined;
const metrics = new Map<string, { ascent: number; radius: number; inkMid: number }>();

/**
 * Wisp asleep is a round dot 1.1x as wide as the font's full stop (whose
 * glyph may be square: a circle as wide as a square looks lighter), centred
 * on the glyph's ink and sitting on the baseline. The headline's own dot is
 * drawn the same way before Wisp loads (`styles/wisp-home.css`), so the two
 * are the same circle.
 */
export const ROUND_DOT = 1.1;

/** A full stop's metrics in a font: ascent above the baseline, dot radius, ink centre. */
function dotMetrics(font: string, size: number) {
	const known = metrics.get(font);
	if (known) return known;
	if (measure === undefined) measure = document.createElement("canvas").getContext("2d");
	const out = { ascent: size * 0.9, radius: size * 0.058 * ROUND_DOT, inkMid: size * 0.118 };
	if (measure) {
		measure.font = font;
		// Unspaced, like the home dot (wisp-home.css): the ink's place within the glyph's own box.
		measure.letterSpacing = "0px";
		const m = measure.measureText(".");
		if (m.fontBoundingBoxAscent > 0) out.ascent = m.fontBoundingBoxAscent;
		let width = m.actualBoundingBoxRight + m.actualBoundingBoxLeft;
		let inkMid = -m.actualBoundingBoxLeft + width / 2;
		// WebKit reports the glyph's whole advance as its ink: a full stop's ink
		// is about as wide as it is tall, centred in its advance.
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
	// Measured once the page's fonts are in; until then, a guess that isn't kept.
	if (document.fonts?.status !== "loading") metrics.set(font, out);
	return out;
}

/** The box of one character of a text node, viewport px. */
function charRect(node: Text, index: number): DOMRect {
	const range = document.createRange();
	range.setStart(node, index);
	range.setEnd(node, index + 1);
	return range.getBoundingClientRect();
}

/** The last non-blank text node inside `root`, and the index of its last visible character. */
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

/**
 * Measures a full stop set in `element`'s font, whose glyph box (from a
 * Range) is `rect`. Returns its centre, baseline and radius.
 */
function dotIn(element: Element, rect: DOMRect, glyph: boolean): Omit<Home, "element" | "marked"> {
	const style = getComputedStyle(element);
	const size = Number.parseFloat(style.fontSize) || 16;
	const font = `${style.fontStyle} ${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
	const { ascent, radius, inkMid } = dotMetrics(font, size);
	// A text box starts at the font's ascent above the baseline.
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
			// The disc on show is the one to match: its size is right in every engine.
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

/** A full stop in `element`'s text (its last one, as in an email's `.com`), measured like home. */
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

/**
 * Whether `element`'s text is what shows at its full stop, looking through
 * the layers `through` matches: laid out there but not painted there
 * (screen-reader-only text, a clipped box, something on top) is not a full
 * stop anyone can see.
 */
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

/**
 * A full stop measured again where it is now (the words moved: a font swap,
 * a scroll effect), or null once it is gone: its text changed or left the
 * page, or it is hidden, inert or covered. Off stage (scrolled away, or
 * under the dock) it is taken on trust, since there is nothing to look at.
 * Wisp's own layers don't count as covering it.
 */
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

/** Sentence-ending full stops on screen, away from `away` (viewport px): places to hide in. */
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
			// Under a caption counts as covered: the dot has to be in plain sight.
			if (!shows(parent, dot, BODY)) continue;
			out.push({ ...dot, element: parent, marked: false, text: { node, index } });
		}
	}
	return out;
}

/** The colour the headline's full stop is drawn in, sRGB 0–1. */
export function inkOf(element: Element): Rgb {
	const color = getComputedStyle(element).color;
	const read = readColor(color);
	if (read && read[3] > 0.1) return [read[0], read[1], read[2]];
	// Gradient text (`text-accent-gradient`): the gradient's end, where the full stop sits.
	const probe = document.createElement("span");
	probe.style.color = "color-mix(in srgb, var(--theme-accent-text) 55%, var(--theme-ink))";
	probe.style.display = "none";
	document.body.appendChild(probe);
	const mixed = readColor(getComputedStyle(probe).color);
	probe.remove();
	return mixed ? [mixed[0], mixed[1], mixed[2]] : [0.5, 0.5, 0.55];
}

let pixel: CanvasRenderingContext2D | null | undefined;
/** Any CSS colour the browser understands, as sRGB 0–1 plus alpha, via one canvas pixel. */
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
	// getImageData() gives straight (unpremultiplied) colour: nothing to divide out.
	return [r / 255, g / 255, b / 255, a / 255];
}

/**
 * The part of the window the visitor can see, minus the site's dock, where
 * Wisp may stand: the visual viewport where there is one, so a phone's
 * keyboard (iOS keeps the layout viewport behind it) or a pinch zoom never
 * leaves Wisp out of sight. In the window's (layout viewport) pixels.
 */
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

function lastLineRect(element: Element): DOMRect | undefined {
	const range = document.createRange();
	range.selectNodeContents(element);
	return [...range.getClientRects()].filter((r) => r.width > 1).at(-1);
}

function visible(element: Element) {
	const r = element.getBoundingClientRect();
	return r.bottom > 0 && r.top < window.innerHeight && r.width > 0;
}

/** Where Wisp would stand on a heading: just past the end of its last line, on the baseline. */
function lineSpot(heading: Element, radius: number): PerchSpot | null {
	const r = lastLineRect(heading);
	if (!r) return null;
	const size = Number.parseFloat(getComputedStyle(heading).fontSize) || 20;
	return {
		element: heading,
		kind: "line",
		x: r.right + radius + size * 0.25,
		y: r.bottom - size * 0.24,
	};
}

/** Where Wisp would stand on a card: its top edge, a little in from either corner. */
function edgeSpots(card: Element, radius: number): PerchSpot[] {
	const r = card.getBoundingClientRect();
	const inset = Math.min(r.width * 0.22, 56) + radius;
	return [
		{ element: card, kind: "edge", x: r.right - inset, y: r.top + 1 },
		{ element: card, kind: "edge", x: r.left + inset, y: r.top + 1 },
	];
}

/** Candidate perches in view, before clearance (viewport px, at Wisp's feet). */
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

/** The same perch measured again (the layout moved), nearest to `x` (viewport px). */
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

/** Text boxes of an element's own text, measured once per check. */
function textRects(element: Element, cache: Map<Element, DOMRect[]>): DOMRect[] {
	let list = cache.get(element);
	if (list) return list;
	list = [];
	for (const child of element.childNodes) {
		if (child.nodeType !== Node.TEXT_NODE || !child.textContent?.trim()) continue;
		const range = document.createRange();
		range.selectNodeContents(child);
		list.push(...range.getClientRects());
	}
	cache.set(element, list);
	return list;
}

/**
 * How much standing in `box` would cover: 0 for nothing; each sample over
 * text counts 1, over a control, media or the dock 3. Stops counting at
 * `limit`. `own` is the element the spot belongs to (a card Wisp sits on the
 * edge of is fine to touch). `layer` is Wisp's own layer, ignored. Samples
 * outside the window count nothing (a peek from the edge covers only what
 * shows).
 */
export function coverage(box: Box, layer: Element, own?: Element, limit = Infinity): number {
	const texts = new Map<Element, DOMRect[]>();
	const cols = 3;
	const rows = 3;
	let score = 0;
	for (let i = 0; i < cols; i++) {
		for (let j = 0; j < rows; j++) {
			const x = box.left + ((box.right - box.left) * (i + 0.5)) / cols;
			const y = box.top + ((box.bottom - box.top) * (j + 0.5)) / rows;
			const hit = document.elementsFromPoint(x, y).find((el) => !layer.contains(el));
			if (!hit || hit === document.body || hit === document.documentElement) continue;
			if (hit.closest(UNTOUCHABLE)) score += 3;
			else if (own && own.contains(hit) && own.matches("[data-perch]")) continue;
			else if (textRects(hit, texts).some((r) => overlaps(box, r))) score += 1;
			if (score >= limit) return score;
		}
	}
	return score;
}

/** Whether standing in `box` would cover anything at all (see `coverage`). */
export function blocked(box: Box, layer: Element, own?: Element): boolean {
	return coverage(box, layer, own, 1) > 0;
}

/**
 * Clear spots by one element (`perch` actions), best first: where its full
 * stop would go when it ends in a line of text, then its top edge. Empty when
 * sitting by it would cover something or leave the window.
 */
export function spotsBy(element: Element, radius: number, layer: Element): PerchSpot[] {
	const bounds = stageBounds();
	const line = element.matches("[data-perch], figure, picture, img, video, canvas, svg, pre")
		? null
		: lineSpot(element, radius);
	return [...(line ? [line] : []), ...edgeSpots(element, radius)].filter((spot) => {
		const box = footprint(spot.x, spot.y, radius);
		return inside(box, bounds) && !blocked(box, layer, element);
	});
}

/** Perches in view where Wisp fits and covers nothing. */
export function clearPerches(radius: number, layer: Element): PerchSpot[] {
	const bounds = stageBounds();
	return findPerches(radius).filter((spot) => {
		const box = footprint(spot.x, spot.y, radius);
		return inside(box, bounds) && !blocked(box, layer, spot.element);
	});
}

/** Where to hover, viewport px at the feet; `peek` when tucked half behind the window's edge. */
export interface FloatSpot {
	x: number;
	y: number;
	peek: boolean;
}

/**
 * A spot to hover in when there is nowhere to sit (a page of solid text, or
 * mid-scroll): low in a margin where nothing is covered. Without a margin (a
 * phone), it peeks in from the window's right edge, mostly in view, covering
 * as little as it can, and never sits on a control if anywhere else will do.
 */
export function floatSpot(radius: number, layer: Element, peek = true): FloatSpot {
	const bounds = stageBounds();
	const main = document.querySelector("main")?.getBoundingClientRect();
	const vw = document.documentElement.clientWidth;
	const content = main && main.width < vw - 200 ? main : undefined;
	const right = content ? vw - content.right : 0;
	const left = content ? content.left : 0;
	const height = bounds.bottom - bounds.top;
	const shares = [0.72, 0.86, 0.5, 0.32, 0.62, 0.42];
	const candidates: { x: number; peek: boolean }[] = [];
	if (right > radius * 5) candidates.push({ x: vw - right / 2, peek: false });
	if (left > radius * 5) candidates.push({ x: left / 2, peek: false });
	if (peek) candidates.push({ x: vw - radius * 0.55, peek: true });
	candidates.push({ x: bounds.right - radius * 1.6, peek: false });
	let best: FloatSpot | undefined;
	let least = Infinity;
	for (const candidate of candidates) {
		for (const share of shares) {
			const y = bounds.top + height * share;
			const score = coverage(footprint(candidate.x, y, radius), layer, undefined, least);
			if (score < least) {
				least = score;
				best = { x: candidate.x, y, peek: candidate.peek };
				if (score === 0) return best;
			}
		}
	}
	return best ?? { x: bounds.right - radius * 1.6, y: bounds.top + height * 0.72, peek: false };
}
