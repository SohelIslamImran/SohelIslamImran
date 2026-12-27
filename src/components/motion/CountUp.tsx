import { useRef } from "react";
import { cn } from "@/lib/utils";
import { prefersReducedMotion, useEnterViewportOnce } from "./hooks";
import { tween } from "./tween";

export interface ParsedCount {
	prefix: string;
	value: number;
	decimals: number;
	grouped: boolean;
	suffix: string;
}

export function parseCount(text: string): ParsedCount | null {
	const match = /^(\D*?)(\d[\d,]*(?:\.\d+)?)([\s\S]*)$/u.exec(text);
	if (!match) return null;
	const [, prefix = "", digits = "", suffix = ""] = match;
	if (/^(?:19|20)\d{2}$/u.test(digits) && /[a-z]/iu.test(prefix)) return null;
	const value = Number(digits.replaceAll(",", ""));
	if (!Number.isFinite(value)) return null;
	return {
		prefix,
		value,
		decimals: digits.includes(".") ? (digits.split(".")[1]?.length ?? 0) : 0,
		grouped: digits.includes(","),
		suffix,
	};
}

export function formatCount(parsed: ParsedCount, current: number): string {
	const number = new Intl.NumberFormat("en-US", {
		minimumFractionDigits: parsed.decimals,
		maximumFractionDigits: parsed.decimals,
		useGrouping: parsed.grouped,
	}).format(current);
	return `${parsed.prefix}${number}${parsed.suffix}`;
}

function setText(element: HTMLElement, text: string) {
	const node = element.firstChild;
	if (node && node.nodeType === Node.TEXT_NODE) node.nodeValue = text;
	else element.textContent = text;
}

function countedBefore(value: string): boolean {
	const key = `count-up:${value}`;
	try {
		if (sessionStorage.getItem(key)) return true;
		sessionStorage.setItem(key, "1");
	} catch {
		return false;
	}
	return false;
}

interface CountUpProps {
	value: string;
	duration?: number;
	className?: string;
}

export function CountUp({ value, duration = 1.4, className }: CountUpProps) {
	const rootRef = useRef<HTMLSpanElement>(null);
	const liveRef = useRef<HTMLSpanElement>(null);
	const parsed = parseCount(value);

	useEnterViewportOnce(
		rootRef,
		(wasVisibleOnMount) => {
			const live = liveRef.current;
			if (!parsed || !live || wasVisibleOnMount || prefersReducedMotion()) return;
			if (countedBefore(value)) return;
			setText(live, formatCount(parsed, 0));
			const stop = tween(
				parsed.value,
				duration,
				(latest) => {
					setText(live, formatCount(parsed, parsed.decimals ? latest : Math.round(latest)));
				},
				() => {
					setText(live, value);
				},
			);
			return () => {
				stop();
				setText(live, value);
			};
		},
		{ rootMargin: "0px" },
	);

	return (
		<span ref={rootRef} data-slot="count-up" className={cn("inline-grid tabular-nums", className)}>
			<span aria-hidden="true" className="invisible col-start-1 row-start-1">
				{value}
			</span>
			<span ref={liveRef} aria-hidden="true" className="col-start-1 row-start-1">
				{value}
			</span>
			<span className="sr-only">{value}</span>
		</span>
	);
}
