import {
	SecretWord,
	dropQuestion,
	reachedEnd,
	selectionThought,
	type TrickThought,
} from "../../lib/wisp/tricks";
import type { Point } from "../../lib/wisp/spatial";
import type { WispLife } from "./life";

/**
 * Page tricks, in the browser (rules and lines: `src/lib/wisp/tricks.ts`).
 * A separate chunk, loaded a few seconds after Wisp appears when the CMS
 * allows tricks, so it never weighs on the companion's first load. Everything
 * here is silent: thoughts, glances, and Wisp's own reaction sounds after
 * the visitor's opt-in tap.
 */

export interface TrickHost {
	life: () => WispLife | null;
	/** No conversation is open. */
	closed: () => boolean;
	/** The node is part of Wisp (its body, bubble, or thought). */
	owns: (node: Node) => boolean;
	/** A silent thought bubble; tapping it asks the question. */
	think: (thought: TrickThought) => void;
	/** Confetti and a spin (respects the CMS celebrations switch). */
	celebrate: () => void;
	sparkle: () => void;
}

const SELECTION_PAUSE_MS = 700;
const SELECTIONS_PER_VISIT = 3;
const SELECTION_GAP_MS = 20_000;
const TWIRL_GAP_MS = 8_000;
const CONTACT = 'a[href^="mailto:"], [data-wisp-target="contact-email"]';
/** Things worth asking about when Wisp is dropped on them, most specific first. */
const DROP_TARGETS =
	'[data-wisp-target], a[href^="/work/"], article, li, h1, h2, h3, figure, main section[id]';

function typing(target: EventTarget | null): boolean {
	return (
		target instanceof HTMLElement &&
		(target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName))
	);
}

/** Starts every page trick; returns the cleanup. */
export function startTricks(host: TrickHost): () => void {
	const stops: (() => void)[] = [];
	const on = <K extends keyof DocumentEventMap>(
		type: K,
		listener: (event: DocumentEventMap[K]) => void,
		target: Document | Window = document,
	) => {
		target.addEventListener(type, listener as EventListener, { passive: true });
		stops.push(() => target.removeEventListener(type, listener as EventListener));
	};

	// Select some text and pause: "want me to explain this bit?"
	let selectionTimer = 0;
	let selections = 0;
	let lastSelection = -Infinity;
	let lastText = "";
	on("selectionchange", () => {
		window.clearTimeout(selectionTimer);
		selectionTimer = window.setTimeout(() => {
			const selection = document.getSelection();
			if (!selection || selection.isCollapsed || !selection.rangeCount || !host.closed()) return;
			const anchor = selection.anchorNode;
			if (!anchor || host.owns(anchor) || typing(anchor.parentElement)) return;
			const text = selection.toString();
			const now = performance.now();
			if (selections >= SELECTIONS_PER_VISIT || now - lastSelection < SELECTION_GAP_MS) return;
			if (text === lastText) return;
			const thought = selectionThought(text);
			if (!thought) return;
			const rect = selection.getRangeAt(0).getBoundingClientRect();
			if (!rect.width || rect.bottom < 0 || rect.top > window.innerHeight) return;
			selections++;
			lastSelection = now;
			lastText = text;
			host.life()?.wonder({ x: rect.x, y: rect.y, w: rect.width, h: rect.height });
			host.think(thought);
		}, SELECTION_PAUSE_MS);
	});
	stops.push(() => window.clearTimeout(selectionTimer));

	// Type "wisp" anywhere (outside a text field): a loop-the-loop.
	const secret = new SecretWord();
	let lastTwirl = -Infinity;
	on("keydown", (event) => {
		if (typing(event.target) || event.metaKey || event.ctrlKey || event.altKey) return;
		if (!secret.feed(event.key) || !host.closed()) return;
		const now = performance.now();
		if (now - lastTwirl < TWIRL_GAP_MS) return;
		lastTwirl = now;
		host.life()?.twirl();
		host.sparkle();
	});

	// The very end of a long page: a little cheer, once per page.
	let cheered = "";
	on(
		"scroll",
		() => {
			const page = location.pathname;
			if (cheered === page || !host.closed()) return;
			const height = document.documentElement.scrollHeight;
			if (!reachedEnd(window.scrollY, window.innerHeight, height)) return;
			cheered = page;
			host.life()?.react("proud", 2);
			host.sparkle();
		},
		window,
	);

	// The visitor reaches for the email: Wisp is delighted (once a visit).
	let contacted = false;
	const contact = (target: EventTarget | null) => {
		if (contacted || !host.closed() || !(target instanceof Element)) return;
		if (!target.closest(CONTACT)) return;
		contacted = true;
		host.celebrate();
	};
	on("click", (event) => contact(event.target));
	on("copy", () => {
		const text = document.getSelection()?.toString() ?? "";
		if (/\S+@\S+\.\S+/.test(text)) contact(document.querySelector(CONTACT));
	});

	return () => {
		for (const stop of stops) stop();
		markDrop(null);
	};
}

let marked: HTMLElement | null = null;

/** What Wisp would land on at this point (never Wisp itself), with a label to ask about. */
export function dropTarget(
	point: Point,
	owns: (node: Node) => boolean,
): { element: HTMLElement; question: string } | null {
	for (const hit of document.elementsFromPoint(point.x, point.y)) {
		if (owns(hit)) continue;
		const element = hit.closest<HTMLElement>(DROP_TARGETS);
		if (!element || element === document.body) return null;
		const heading = element.matches("h1, h2, h3")
			? element
			: element.querySelector<HTMLElement>("h1, h2, h3, strong");
		const label =
			element.getAttribute("aria-label") ?? heading?.textContent ?? element.textContent ?? "";
		const question = dropQuestion(label);
		return question ? { element, question } : null;
	}
	return null;
}

/** Outlines what Wisp is being carried over, so the visitor sees what a drop will ask about. */
export function markDrop(element: HTMLElement | null) {
	if (marked === element) return;
	marked?.removeAttribute("data-wisp-drop");
	marked = element;
	element?.setAttribute("data-wisp-drop", "");
}
