import {
	SecretWord,
	dropQuestion,
	reachedEnd,
	selectionThought,
	type TrickThought,
} from "../../lib/wisp/tricks";
import type { Point } from "../../lib/wisp/spatial";
import type { WispLife } from "./life";

export interface TrickHost {
	life: () => WispLife | null;
	closed: () => boolean;
	owns: (node: Node) => boolean;
	think: (thought: TrickThought) => void;
	celebrate: () => void;
	sparkle: () => void;
}

const SELECTION_PAUSE_MS = 700;
const SELECTIONS_PER_VISIT = 3;
const SELECTION_GAP_MS = 20_000;
const TWIRL_GAP_MS = 8_000;
const CONTACT = 'a[href^="mailto:"], [data-wisp-target="contact-email"]';
const DROP_TARGETS =
	'[data-wisp-target], a[href^="/work/"], article, li, h1, h2, h3, figure, main section[id]';

function typing(target: EventTarget | null): boolean {
	return (
		target instanceof HTMLElement &&
		(target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName))
	);
}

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

export function markDrop(element: HTMLElement | null) {
	if (marked === element) return;
	marked?.removeAttribute("data-wisp-drop");
	marked = element;
	element?.setAttribute("data-wisp-drop", "");
}
