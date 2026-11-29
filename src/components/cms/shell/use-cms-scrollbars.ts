import { useEffect } from "react";

export function useCmsScrollbars() {
	useEffect(() => {
		const pending = new Map<HTMLElement, number>();
		const root = document.documentElement;

		function onScroll(event: Event) {
			const target = event.target === document ? root : event.target;
			if (!(target instanceof HTMLElement)) return;
			if (target !== root && !target.closest(".cms-root, .cms-overlay, .cms-field-popup")) {
				return;
			}

			if (!pending.has(target)) target.dataset.cmsScrolling = "";
			window.clearTimeout(pending.get(target));
			pending.set(
				target,
				window.setTimeout(() => {
					delete target.dataset.cmsScrolling;
					pending.delete(target);
				}, 550),
			);
		}

		document.addEventListener("scroll", onScroll, true);
		return () => {
			document.removeEventListener("scroll", onScroll, true);
			for (const [element, timer] of pending) {
				window.clearTimeout(timer);
				delete element.dataset.cmsScrolling;
			}
		};
	}, []);
}
