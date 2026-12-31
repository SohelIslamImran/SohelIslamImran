import { useEffect, useRef, type CSSProperties } from "react";
import { isMotionValue, m, useMotionValue, useTransform, type MotionValue } from "motion/react";
import { cn } from "@/lib/utils";
import { useOffscreenPause } from "./hooks";

interface TraceLineProps {
	orientation?: "vertical" | "horizontal";
	progress?: number | MotionValue<number>;
	duration?: number;
	delay?: number;
	restAt?: number;
	track?: boolean;
	once?: boolean;
	className?: string;
	style?: CSSProperties;
}

const clamp01 = (value: number) => Math.min(1, Math.max(0, value));

export function TraceLine({
	orientation = "vertical",
	progress,
	duration = 3.2,
	delay,
	restAt = 0.5,
	track = true,
	once = false,
	className,
	style,
}: TraceLineProps) {
	const rootRef = useRef<HTMLDivElement>(null);
	const mode = progress === undefined ? "travel" : "progress";
	const fallback = useMotionValue(typeof progress === "number" ? clamp01(progress) : 0);
	useEffect(() => {
		if (typeof progress === "number") fallback.set(clamp01(progress));
	}, [fallback, progress]);
	const source = isMotionValue(progress) ? progress : fallback;
	const runnerOffset = useTransform(source, (value) => `${(clamp01(value) - 1) * 100}%`);
	const litScale = useTransform(source, (value) => clamp01(value));
	useOffscreenPause(rootRef, mode === "travel");
	const vertical = orientation === "vertical";

	return (
		<div
			ref={rootRef}
			data-slot="trace-line"
			data-orientation={orientation}
			data-mode={mode}
			data-once={once ? "" : undefined}
			aria-hidden="true"
			className={cn(vertical ? "h-full w-3" : "h-3 w-full", "shrink-0", className)}
			style={
				{
					"--trace-duration": `${duration}s`,
					"--trace-rest": String(clamp01(restAt)),
					...style,
				} as CSSProperties
			}
		>
			{track ? (
				<span
					data-trace-part="track"
					className={cn(
						"absolute bg-line-strong",
						vertical
							? "inset-y-0 left-[calc(50%-0.5px)] w-px"
							: "inset-x-0 top-[calc(50%-0.5px)] h-px",
					)}
				/>
			) : null}
			{mode === "progress" ? (
				<m.span
					data-trace-part="lit"
					className={cn(
						"absolute bg-[linear-gradient(var(--trace-lit-angle),color-mix(in_srgb,var(--theme-accent-line)_25%,transparent),var(--theme-accent-line))] motion-reduce:hidden",
						vertical
							? "inset-y-0 left-[calc(50%-0.75px)] w-[1.5px] origin-top [--trace-lit-angle:180deg]"
							: "inset-x-0 top-[calc(50%-0.75px)] h-[1.5px] origin-left [--trace-lit-angle:90deg]",
					)}
					style={vertical ? { scaleY: litScale } : { scaleX: litScale }}
				/>
			) : null}
			<m.span
				data-trace-part="runner"
				className={mode === "progress" ? "motion-reduce:hidden" : undefined}
				style={
					mode === "progress"
						? vertical
							? { y: runnerOffset }
							: { x: runnerOffset }
						: delay
							? { animationDelay: `${delay}s` }
							: undefined
				}
			>
				<span data-trace-part="dot" />
			</m.span>
		</div>
	);
}
