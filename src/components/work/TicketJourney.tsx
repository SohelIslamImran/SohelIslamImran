import { useEffect, useId, useRef, useState, type CSSProperties } from "react";
import { usePrefersReducedMotion } from "@/components/motion";
import { cn } from "@/lib/utils";
import { useOnScreen } from "./demo-hooks";

const STOPS = [
	{
		id: "find",
		name: "Find it",
		by: "Algolia",
		note: "Search looks through nearby events as you type.",
		stub: "Event",
		filled: "Sample night",
	},
	{
		id: "place",
		name: "Place it",
		by: "Google Maps and Places",
		note: "The venue goes on the map, so people know how far it is.",
		stub: "Where",
		filled: "On the map",
	},
	{
		id: "pay",
		name: "Pay",
		by: "Stripe",
		note: "Stripe takes the card payment. The ticket waits for it.",
		stub: "Payment",
		filled: "Paid",
	},
	{
		id: "keep",
		name: "Keep it",
		by: "Cloud Functions and Firestore",
		note: "Server code writes the ticket to the buyer's account.",
		stub: "Ticket",
		filled: "Yours",
	},
	{
		id: "meet",
		name: "Meet people",
		by: "In-app chat",
		note: "Ticket in hand, you can talk to other people who are going.",
		stub: "Chat",
		filled: "Open",
	},
] as const;

const LAST = STOPS.length - 1;
const STEP_MS = 1100;

export function TicketJourney() {
	const rootRef = useRef<HTMLDivElement>(null);
	const onScreen = useOnScreen(rootRef, "-120px");
	const reduceMotion = usePrefersReducedMotion();
	const labelId = useId();
	const [at, setAt] = useState(LAST);
	const [playing, setPlaying] = useState(false);
	const played = useRef(false);
	const stop = STOPS[at] ?? STOPS[LAST];

	useEffect(() => {
		if (reduceMotion || !onScreen || played.current) return;
		played.current = true;
		setAt(0);
		setPlaying(true);
	}, [reduceMotion, onScreen]);

	useEffect(() => {
		if (!playing || !onScreen) return;
		if (at >= LAST) {
			setPlaying(false);
			return;
		}
		const timer = window.setTimeout(() => setAt((value) => Math.min(LAST, value + 1)), STEP_MS);
		return () => window.clearTimeout(timer);
	}, [playing, onScreen, at]);

	const go = (next: number) => {
		played.current = true;
		setPlaying(false);
		setAt(next);
	};

	return (
		<div
			ref={rootRef}
			className="grid min-w-0 gap-6"
			style={{ "--at": at / LAST } as CSSProperties}
		>
			<div className="@container min-w-0">
				<div
					aria-hidden="true"
					className="relative w-full rounded-card border border-line-strong bg-(--hue-ground) text-foreground shadow-card transition-[left] duration-700 ease-trace motion-reduce:transition-none @min-[560px]:left-[calc(var(--at)*(100%-300px))] @min-[560px]:w-[300px]"
				>
					<p className="m-0 flex items-baseline justify-between gap-3 border-b border-dashed border-ink/30 px-5 py-4 text-[17px] font-semibold tracking-[-0.02em]">
						Admit one
						<span className="text-[14px] font-normal tracking-normal text-ink-soft">
							{at === LAST ? "Ready" : stop.name}
						</span>
					</p>
					<ul className="m-0 grid list-none gap-1.5 px-5 py-4">
						{STOPS.map((item, index) => (
							<li key={item.id} className="flex justify-between gap-4 text-[14px] leading-6">
								<span className="text-ink-soft">{item.stub}</span>
								<span className="relative min-w-24 text-right font-medium">
									<span
										className={cn(
											"block transition-[opacity,translate] duration-(--motion-surface) ease-trace motion-reduce:transition-none",
											index <= at ? "opacity-100" : "translate-x-2 opacity-0",
										)}
									>
										{item.filled}
									</span>
									<span
										className={cn(
											"absolute inset-y-[9px] right-0 w-16 rounded-full bg-ink/12 transition-opacity duration-(--motion-surface)",
											index <= at ? "opacity-0" : "opacity-100",
										)}
									/>
								</span>
							</li>
						))}
					</ul>
				</div>
			</div>

			<div className="min-w-0">
				<div className="flex items-baseline justify-between gap-4 text-[14px] text-muted-foreground">
					<label id={labelId} htmlFor={`${labelId}-range`} data-needs-script="">
						Drag the ticket along
					</label>
					<span>Simplified example</span>
				</div>
				<input
					id={`${labelId}-range`}
					data-needs-script=""
					type="range"
					min={0}
					max={LAST}
					step={1}
					value={at}
					onChange={(event) => go(Number(event.currentTarget.value))}
					aria-valuetext={`${stop.name}, ${stop.by}`}
					className="mt-2 h-11 w-full cursor-pointer accent-primary"
				/>
				<ol className="m-0 flex list-none justify-between gap-1 p-0">
					{STOPS.map((item, index) => (
						<li key={item.id} className="min-w-0">
							<button
								type="button"
								aria-current={index === at ? "step" : undefined}
								onClick={() => go(index)}
								className={cn(
									"pressable min-h-11 rounded-inner-sm px-1.5 text-[13px] leading-tight transition-colors duration-(--motion-control) hover:text-foreground sm:px-2.5 sm:text-[14px]",
									index === at
										? "bg-ink/6 font-medium text-foreground"
										: index < at
											? "text-ink-soft"
											: "text-muted-foreground",
								)}
							>
								{item.name}
							</button>
						</li>
					))}
				</ol>
			</div>

			<p
				aria-live={playing ? "off" : "polite"}
				className="m-0 min-h-[4.7em] max-w-prose text-body text-ink-soft sm:min-h-[3.1em]"
			>
				<span className="font-medium text-foreground">{stop.by}.</span> {stop.note}
			</p>
		</div>
	);
}
