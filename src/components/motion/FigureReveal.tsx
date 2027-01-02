import { useRef } from "react";
import { cn } from "@/lib/utils";
import { prefersReducedMotion, useEnterViewportOnce } from "./hooks";

const REVEAL_MS = 620;

export function FigureReveal({ value, className }: { value: string; className?: string }) {
	const rootRef = useRef<HTMLSpanElement>(null);
	useEnterViewportOnce(
		rootRef,
		(wasVisibleOnMount) => {
			if (wasVisibleOnMount || prefersReducedMotion()) return;
			rootRef.current?.animate(
				[
					{ clipPath: "inset(0 0 100% 0)", translate: "0 0.4em" },
					{ clipPath: "inset(-10% 0 -10% 0)", translate: "0 0" },
				],
				{ duration: REVEAL_MS, easing: "cubic-bezier(0.22, 1, 0.36, 1)" },
			);
		},
		{ rootMargin: "0px" },
	);
	return (
		<span ref={rootRef} className={cn("inline-block tabular-nums", className)}>
			{value}
		</span>
	);
}
