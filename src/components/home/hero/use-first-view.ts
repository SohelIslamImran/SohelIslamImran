import { useEffect, useState, type RefObject } from "react";

export type FirstView = "load" | "scroll" | null;

/**
 * When the element is first well inside the viewport: "load" when it already
 * is on the first check after hydration, "scroll" when the visitor brings it
 * in later, null until then. A hidden tab doesn't count. Stops watching after.
 */
export function useFirstView(
	ref: RefObject<HTMLElement | null>,
	enabled: boolean,
	threshold = 0.4,
): FirstView {
	const [view, setView] = useState<FirstView>(null);

	useEffect(() => {
		const element = ref.current;
		if (!element || !enabled || view || typeof IntersectionObserver === "undefined") return;
		let first = true;
		let inView = false;
		const settle = () => {
			if (!inView || document.visibilityState === "hidden") return;
			setView(first ? "load" : "scroll");
			observer.disconnect();
			document.removeEventListener("visibilitychange", settle);
		};
		const observer = new IntersectionObserver(
			([entry]) => {
				inView = entry?.isIntersecting ?? false;
				settle();
				first = false;
			},
			{ threshold },
		);
		observer.observe(element);
		document.addEventListener("visibilitychange", settle);
		return () => {
			observer.disconnect();
			document.removeEventListener("visibilitychange", settle);
		};
	}, [ref, enabled, threshold, view]);

	return view;
}
