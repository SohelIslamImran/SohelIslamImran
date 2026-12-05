import { prefersReducedMotion } from "./hooks";

/** `--ease-trace` in tailwind.css: strong ease-out. */
const EASE = "cubic-bezier(0.22, 1, 0.36, 1)";
const OPEN_MS = 250;
const CLOSE_MS = 200;

const running = new WeakMap<HTMLElement, { animation: Animation; opening: boolean }>();

/** True while `content` is animating closed, so a tap mid-close reopens it. */
export function isDisclosureClosing(content: HTMLElement | null): boolean {
	return content ? running.get(content)?.opening === false : false;
}

/**
 * Opens or closes a native `<details>` with a height and opacity animation on
 * `content` (everything after the summary, in one wrapper). It starts from the
 * on-screen height and opacity, so a reversal mid-flight never jumps. Under
 * reduced motion the change is instant. `data-state` on `details` flips at
 * once; style indicators on `[open]:not([data-state=closed])`.
 */
export function animateDisclosure(
	details: HTMLDetailsElement,
	content: HTMLElement,
	opening: boolean,
): void {
	if (!opening && !details.open) return;
	// Set at once, so indicators (a chevron) turn with the tap, not after the close.
	details.dataset.state = opening ? "open" : "closed";
	const current = running.get(content);
	const from = details.open ? content.getBoundingClientRect().height : 0;
	const fromOpacity = details.open ? Number(getComputedStyle(content).opacity) : 0;
	current?.animation.cancel();
	if (prefersReducedMotion() || typeof content.animate !== "function") {
		details.open = opening;
		return;
	}
	if (opening) details.open = true;
	const to = opening ? content.scrollHeight : 0;
	const animation = content.animate(
		// Height is the one layout property a disclosure has to animate: the content
		// below must move with it, and no transform does that. 250ms, one element.
		[
			// react-doctor-disable-next-line react-doctor/no-layout-property-animation
			{ height: `${from}px`, opacity: fromOpacity },
			// react-doctor-disable-next-line react-doctor/no-layout-property-animation
			{ height: `${to}px`, opacity: opening ? 1 : 0 },
		],
		{ duration: opening ? OPEN_MS : CLOSE_MS, easing: EASE },
	);
	content.style.overflow = "clip";
	running.set(content, { animation, opening });
	animation.onfinish = () => {
		running.delete(content);
		content.style.overflow = "";
		if (!opening) details.open = false;
	};
	animation.oncancel = () => {
		content.style.overflow = "";
	};
}
