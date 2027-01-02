import {
	useEffect,
	useId,
	useRef,
	useState,
	type CSSProperties,
	type KeyboardEvent,
	type PointerEvent as ReactPointerEvent,
} from "react";
import { useEnterViewportOnce, usePrefersReducedMotion } from "@/components/motion/hooks";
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
const TICKET_WIDTH = 300;
const TICKET_INSET = 24;
const FINE_STEP = "0.01";
const HORIZONTAL_KEYS: Readonly<Record<string, number>> = {
	ArrowLeft: -1,
	ArrowDown: -1,
	ArrowRight: 1,
	ArrowUp: 1,
};

function resist(value: number) {
	if (value < 0) return value / 5;
	return value > LAST ? LAST + (value - LAST) / 5 : value;
}

const ROUTE = "M60 150 C 170 40, 250 60, 330 130 S 520 230, 620 130 S 800 40, 940 110";
const STREETS = "M0 70 H1000 M0 200 H1000 M140 0 V260 M390 0 V260 M560 0 V260 M810 0 V260";

function TicketRoute({ at }: { at: number }) {
	return (
		<svg
			aria-hidden="true"
			viewBox="0 0 1000 260"
			preserveAspectRatio="none"
			className="absolute inset-0 hidden size-full fill-none @min-[560px]:block"
		>
			<path d={STREETS} className="stroke-ink/6" strokeWidth={18} />
			<path
				d={ROUTE}
				className="stroke-ink/30"
				strokeWidth={2}
				strokeDasharray="5 6"
				vectorEffect="non-scaling-stroke"
			/>
			<path
				d={ROUTE}
				className="stroke-primary transition-[clip-path] duration-700 ease-trace motion-reduce:transition-none"
				strokeWidth={3}
				style={{ clipPath: `inset(-20% ${((1 - at) * 100).toFixed(1)}% -20% 0)` }}
				vectorEffect="non-scaling-stroke"
			/>
		</svg>
	);
}

export function TicketJourney() {
	const rootRef = useRef<HTMLDivElement>(null);
	const onScreen = useOnScreen(rootRef, "-120px");
	const reduceMotion = usePrefersReducedMotion();
	const labelId = useId();
	const [at, setAt] = useState(LAST);
	const [playing, setPlaying] = useState(false);
	const played = useRef(false);
	const ticketRef = useRef<HTMLDivElement>(null);
	const grip = useRef<{ id: number; x: number; from: number; travel: number } | null>(null);
	const [held, setHeld] = useState<number | null>(null);
	const [gripped, setGripped] = useState(false);
	const stop = STOPS[at] ?? STOPS[LAST];

	useEnterViewportOnce(
		rootRef,
		() => {
			if (reduceMotion || played.current) return;
			played.current = true;
			setAt(0);
			setPlaying(true);
		},
		{ rootMargin: "-120px" },
	);

	useEffect(() => {
		if (!playing || !onScreen || at >= LAST) return;
		const timer = window.setTimeout(() => setAt((value) => Math.min(LAST, value + 1)), STEP_MS);
		return () => window.clearTimeout(timer);
	}, [playing, onScreen, at]);

	const go = (next: number) => {
		played.current = true;
		setPlaying(false);
		setHeld(null);
		setAt(next);
	};

	const pull = (value: number) => {
		played.current = true;
		setPlaying(false);
		setHeld(resist(value));
		setAt(Math.round(Math.min(LAST, Math.max(0, value))));
	};

	const onTicketDown = (event: ReactPointerEvent<HTMLDivElement>) => {
		const ticket = ticketRef.current;
		const track = ticket?.parentElement;
		if (!ticket || !track || event.button !== 0) return;
		const travel = track.clientWidth - ticket.offsetWidth - TICKET_INSET * 2;
		if (travel < TICKET_WIDTH / 2) return;
		const left =
			ticket.getBoundingClientRect().left - track.getBoundingClientRect().left - TICKET_INSET;
		grip.current = {
			id: event.pointerId,
			x: event.clientX,
			from: (left / travel) * LAST,
			travel,
		};
		ticket.setPointerCapture(event.pointerId);
		setGripped(true);
		pull(grip.current.from);
	};
	const onTicketMove = (event: ReactPointerEvent<HTMLDivElement>) => {
		const hand = grip.current;
		if (!hand || hand.id !== event.pointerId) return;
		pull(hand.from + ((event.clientX - hand.x) / hand.travel) * LAST);
	};
	const onTicketUp = (event: ReactPointerEvent<HTMLDivElement>) => {
		if (grip.current?.id !== event.pointerId) return;
		grip.current = null;
		setGripped(false);
		setHeld(null);
	};

	const settleRange = (range: HTMLInputElement) => {
		range.step = "1";
		setHeld(null);
	};
	const onRangeKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
		const step = HORIZONTAL_KEYS[event.key];
		if (step === undefined) return;
		event.preventDefault();
		go(Math.min(LAST, Math.max(0, at + step)));
	};

	return (
		<div
			ref={rootRef}
			className="@container min-w-0"
			style={{ "--at": (held ?? at) / LAST } as CSSProperties}
		>
			<div className="grid min-w-0 gap-6">
				<div className="relative min-w-0 @min-[560px]:overflow-hidden @min-[560px]:rounded-card @min-[560px]:bg-surface-solid/60 @min-[560px]:py-10">
					<TicketRoute at={(held ?? at) / LAST} />
					<div
						ref={ticketRef}
						aria-hidden="true"
						data-ticket=""
						onPointerDown={onTicketDown}
						onPointerMove={onTicketMove}
						onPointerUp={onTicketUp}
						onPointerCancel={onTicketUp}
						className={cn(
							"relative w-full rounded-card border border-line-strong bg-(--hue-ground) text-foreground shadow-card ease-trace select-none motion-reduce:transition-none @min-[560px]:left-[calc(24px+var(--at)*(100%-348px))] @min-[560px]:w-[300px] @min-[560px]:cursor-grab @min-[560px]:touch-pan-y",
							held === null
								? "transition-[left,scale,box-shadow] duration-700"
								: "transition-[scale,box-shadow] duration-(--motion-control) @min-[560px]:cursor-grabbing",
							held !== null && gripped && "@min-[560px]:scale-[1.02] @min-[560px]:shadow-float",
						)}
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
							<span className="@min-[560px]:hidden">Move through the steps</span>
							<span className="hidden @min-[560px]:inline">Drag the ticket along</span>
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
						value={held === null ? at : Math.min(LAST, Math.max(0, held))}
						onPointerDown={(event) => {
							event.currentTarget.step = FINE_STEP;
							event.currentTarget.setPointerCapture(event.pointerId);
						}}
						onPointerUp={(event) => settleRange(event.currentTarget)}
						onPointerCancel={(event) => settleRange(event.currentTarget)}
						onKeyDown={onRangeKeyDown}
						onChange={(event) => {
							const range = event.currentTarget;
							const value = Number(range.value);
							if (range.step === FINE_STEP) pull(value);
							else go(value);
						}}
						aria-valuetext={`${stop.name}, ${stop.by}`}
						className="mt-2 h-11 w-full cursor-pointer rounded-full accent-primary"
					/>
					<ol className="m-0 flex list-none flex-wrap justify-between gap-y-1 p-0">
						{STOPS.map((item, index) => (
							<li key={item.id} className="shrink-0">
								<button
									type="button"
									aria-current={index === at ? "step" : undefined}
									onClick={() => go(index)}
									className={cn(
										"pressable min-h-11 rounded-inner-sm px-1 text-[13px] leading-tight whitespace-nowrap duration-(--motion-quick) hover:text-foreground sm:px-2.5 sm:text-[14px]",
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
		</div>
	);
}
