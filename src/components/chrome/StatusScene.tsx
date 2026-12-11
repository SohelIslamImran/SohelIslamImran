import { useRef, type CSSProperties, type ReactNode } from "react";
import { useOffscreenPause } from "../motion/hooks";
import { cn } from "@/lib/utils";

export interface TraceStackLayer {
	label: string;
	note?: string;
	tone?: "default" | "accent" | "error" | "muted";
}

export function TraceStack({
	layers,
	lostAt,
	pausedAt,
	rerouting = false,
	open = false,
	className,
	children,
}: {
	layers: readonly TraceStackLayer[];
	lostAt?: number;
	pausedAt?: number;
	rerouting?: boolean;
	open?: boolean;
	className?: string;
	children?: ReactNode;
}) {
	const ref = useRef<HTMLDivElement>(null);
	useOffscreenPause(ref);
	const stopAt = lostAt ?? pausedAt;
	return (
		<div
			ref={ref}
			aria-hidden="true"
			data-slot="trace-stack"
			data-open={open || undefined}
			data-rerouting={rerouting || undefined}
			className={cn("trace-stack relative", className)}
			style={{ "--count": layers.length } as CSSProperties}
		>
			<div className="trace-stack__rig">
				{layers.map((layer, index) => {
					const reached = stopAt === undefined || index <= stopAt;
					return (
						<div
							key={layer.label}
							className="trace-stack__plane"
							data-tone={layer.tone ?? "default"}
							data-first={index === 0 || undefined}
							style={{ "--i": index } as CSSProperties}
						>
							{index === 0 ? (
								<span className="absolute top-3 left-3.5 flex gap-[5px]">
									<i className="size-[7px] rounded-full bg-ink/16" />
									<i className="size-[7px] rounded-full bg-ink/16" />
									<i className="size-[7px] rounded-full bg-ink/16" />
								</span>
							) : null}
							<span className="absolute bottom-2.5 left-3.5 flex items-baseline gap-2 font-mono text-[11px] tracking-[0.08em] text-ink-soft uppercase">
								<span>{layer.label}</span>
								{layer.note ? (
									<span
										className={cn(
											"text-[9.5px]",
											layer.tone === "accent"
												? "text-primary-text"
												: layer.tone === "error"
													? "text-destructive"
													: "text-muted-foreground",
										)}
									>
										{layer.note}
									</span>
								) : null}
							</span>
							{reached && index !== lostAt ? (
								<span
									className="trace-stack__node"
									data-stopped={index === pausedAt || undefined}
								/>
							) : null}
							{index === lostAt ? (
								<span className="absolute top-1/2 left-1/2 size-0">
									<span className="trace-stack__lost-line" />
									<span className="trace-stack__lost-dot" />
								</span>
							) : null}
						</div>
					);
				})}
			</div>
			{children}
		</div>
	);
}
