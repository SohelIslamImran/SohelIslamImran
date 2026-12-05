import { useEffect, useRef, type MouseEvent, type ReactNode } from "react";
import { animateDisclosure, isDisclosureClosing } from "@/components/motion/disclosure";
import { cn } from "@/lib/utils";

/** Open disclosures per group, so opening one can close the others smoothly. */
const groups = new Map<string, Set<HTMLDetailsElement>>();
const closers = new WeakMap<HTMLDetailsElement, () => void>();

/**
 * A native `<details>` that opens and closes with a height animation in every
 * browser. Without JavaScript it is a plain disclosure; find-in-page still
 * opens it. Disclosures that share a `group` behave as an accordion. Under
 * reduced motion the change is instant (see `animateDisclosure`).
 */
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
				if (other !== details && other.open) closers.get(other)?.();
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
