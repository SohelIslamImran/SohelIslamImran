import { useCallback, useRef } from "react";
import { animate, useMotionValue } from "motion/react";
import { REDUCED, SPRING_SNAPPY } from "../motion";
import { useLiveReducedMotion } from "./use-live-reduced-motion";

/** Keep one highlight in the list's coordinate space, even while the list scrolls. */
export function useSlidingRowHighlight() {
	const y = useMotionValue(0);
	const height = useMotionValue(0);
	const opacity = useMotionValue(0);
	const previous = useRef<number | null>(null);
	const reduce = useLiveReducedMotion();

	const move = useCallback(
		(row: HTMLElement | null) => {
			if (!row?.offsetHeight) {
				if (previous.current !== null) animate(opacity, 0, REDUCED);
				previous.current = null;
				return;
			}
			const top = row.offsetTop;
			height.set(row.offsetHeight);
			if (previous.current === null) animate(opacity, 1, REDUCED);
			if (previous.current === null || reduce) {
				y.jump(top);
			} else if (previous.current !== top) {
				animate(y, top, SPRING_SNAPPY);
			}
			previous.current = top;
		},
		[height, opacity, reduce, y],
	);

	return { move, style: { y, height, opacity } };
}
