import { useEffect, useRef, type MouseEvent, type ReactNode } from "react";
import { animateDisclosure, isDisclosureClosing } from "@/components/motion/disclosure";
import { cn } from "@/lib/utils";

function holdInPlace(element: HTMLElement) {
	const top = element.getBoundingClientRect().top;
	if (top < 0 || top > window.innerHeight) return;
	const until = performance.now() + 360;
	const abort = new AbortController();
	const stop = () => abort.abort();
	window.addEventListener("wheel", stop, { passive: true, signal: abort.signal });
	window.addEventListener("touchmove", stop, { passive: true, signal: abort.signal });
	const step = () => {
		if (abort.signal.aborted) return;
		const drift = element.getBoundingClientRect().top - top;
		if (Math.abs(drift) >= 1) window.scrollBy({ top: drift, behavior: "instant" });
		if (performance.now() < until) window.requestAnimationFrame(step);
		else stop();
	};
	window.requestAnimationFrame(step);
}

const groups = new Map<string, Set<HTMLDetailsElement>>();
const closers = new WeakMap<HTMLDetailsElement, () => void>();

export function SmoothDetails({
	group,
	defaultOpen = false,
	summary,
	children,
	className,
	summaryClassName,
	contentClassName,
	onOpenChange,
}: {
	group?: string;
	defaultOpen?: boolean;
	summary: ReactNode;
	children: ReactNode;
	className?: string;
	summaryClassName?: string;
	contentClassName?: string;
	onOpenChange?: (open: boolean) => void;
}) {
	const detailsRef = useRef<HTMLDetailsElement>(null);
	const contentRef = useRef<HTMLDivElement>(null);

	useEffect(() => {
		const details = detailsRef.current;
		if (!details) return;
		const close = () => {
			if (!details.open) return;
			animate(false);
		};
		closers.set(details, close);
		if (group) {
			const set = groups.get(group) ?? new Set();
			set.add(details);
			groups.set(group, set);
		}
		return () => {
			closers.delete(details);
			if (group) groups.get(group)?.delete(details);
		};
	});

	const animate = (opening: boolean) => {
		const details = detailsRef.current;
		const content = contentRef.current;
		if (details && content) animateDisclosure(details, content, opening);
	};

	const onSummaryClick = (event: MouseEvent<HTMLElement>) => {
		const details = detailsRef.current;
		if (!details) return;
		event.preventDefault();
		const opening = !details.open || isDisclosureClosing(contentRef.current);
		if (opening && group) {
			for (const other of groups.get(group) ?? []) {
				if (other === details || !other.open) continue;
				holdInPlace(event.currentTarget);
				closers.get(other)?.();
			}
		}
		animate(opening);
	};

	return (
		<details
			ref={detailsRef}
			open={defaultOpen}
			onToggle={(event) => onOpenChange?.(event.currentTarget.open)}
			className={className}
		>
			<summary
				onClick={onSummaryClick}
				className={cn("list-none [&::-webkit-details-marker]:hidden", summaryClassName)}
			>
				{summary}
			</summary>
			<div ref={contentRef} className={contentClassName}>
				{children}
			</div>
		</details>
	);
}
