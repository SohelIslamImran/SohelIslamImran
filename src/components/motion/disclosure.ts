import { prefersReducedMotion } from "./hooks";

const EASE = "cubic-bezier(0.22, 1, 0.36, 1)";
const OPEN_MS = 250;
const CLOSE_MS = 200;

const running = new WeakMap<HTMLElement, { animation: Animation; opening: boolean }>();

export function isDisclosureClosing(content: HTMLElement | null): boolean {
	return content ? running.get(content)?.opening === false : false;
}

export function animateDisclosure(
	details: HTMLDetailsElement,
	content: HTMLElement,
	opening: boolean,
): void {
	if (!opening && !details.open) return;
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
