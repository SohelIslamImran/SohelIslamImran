import { useCallback, useEffect, useState, type RefObject } from "react";

export interface ScrollEdges {
	canScrollLeft: boolean;
	canScrollRight: boolean;
	overflows: boolean;
}

const initialEdges: ScrollEdges = { canScrollLeft: false, canScrollRight: false, overflows: false };

export function measureScrollEdges(scrollLeft: number, scrollWidth: number, clientWidth: number) {
	const epsilon = 1;
	const maxScroll = scrollWidth - clientWidth;
	return {
		overflows: maxScroll > epsilon,
		canScrollLeft: scrollLeft > epsilon,
		canScrollRight: scrollLeft < maxScroll - epsilon,
	};
}

function measure(element: HTMLElement): ScrollEdges {
	return measureScrollEdges(element.scrollLeft, element.scrollWidth, element.clientWidth);
}

export function useScrollEdges(ref: RefObject<HTMLElement | null>): ScrollEdges {
	const [edges, setEdges] = useState<ScrollEdges>(initialEdges);

	const sync = useCallback(() => {
		const element = ref.current;
		if (!element) return;
		const next = measure(element);
		setEdges((current) =>
			current.canScrollLeft === next.canScrollLeft &&
			current.canScrollRight === next.canScrollRight &&
			current.overflows === next.overflows
				? current
				: next,
		);
	}, [ref]);

	useEffect(() => {
		const element = ref.current;
		if (!element) return;
		sync();
		element.addEventListener("scroll", sync, { passive: true });
		const observer = new ResizeObserver(sync);
		observer.observe(element);
		for (const child of element.children) observer.observe(child);
		window.addEventListener("resize", sync);
		return () => {
			element.removeEventListener("scroll", sync);
			observer.disconnect();
			window.removeEventListener("resize", sync);
		};
	}, [ref, sync]);

	return edges;
}
