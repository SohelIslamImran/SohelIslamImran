import { useEffect, useState } from "react";
import { usePrefersReducedMotion } from "@/components/motion";
import { cn } from "@/lib/utils";
import { EXAMPLE_HOLDINGS, MINOR_UNITS, zakatFor, type NisabMetal } from "./zakat";

const METALS: readonly { id: NisabMetal; label: string }[] = [
	{ id: "gold", label: "Gold" },
	{ id: "silver", label: "Silver" },
];
const SCALE = 1_050_000;
const CROSSING_MS = 230;
const whole = new Intl.NumberFormat("en-US");
const exact = new Intl.NumberFormat("en-US", { minimumFractionDigits: 2 });
const show = (minor: number) => (minor % MINOR_UNITS ? exact : whole).format(minor / MINOR_UNITS);
const share = (minor: number) => `${Math.min(100, (minor / SCALE) * 100)}%`;

export function ZakatCheck() {
	const [held, setHeld] = useState<readonly string[]>(EXAMPLE_HOLDINGS.map((item) => item.id));
	const [metal, setMetal] = useState<NisabMetal>("gold");
	const [fullYear, setFullYear] = useState(true);
	const result = zakatFor(
		EXAMPLE_HOLDINGS.filter((item) => held.includes(item.id)),
		metal,
		fullYear,
	);
	const verdict = !result.reached
		? "Below the nisab, so nothing is due."
		: fullYear
			? `Zakat due: ${show(result.due)}`
			: "Above the nisab, but not for a lunar year yet.";
	const reduceMotion = usePrefersReducedMotion();
	const [shown, setShown] = useState({ verdict, reached: result.reached, crossings: 0 });
	const crossing = shown.reached !== result.reached;

	useEffect(() => {
		const timer = window.setTimeout(
			() =>
				setShown((last) => ({
					verdict,
					reached: result.reached,
					crossings: last.crossings + (last.reached === result.reached ? 0 : 1),
				})),
			crossing && !reduceMotion ? CROSSING_MS : 0,
		);
		return () => window.clearTimeout(timer);
	}, [verdict, result.reached, crossing, reduceMotion]);

	return (
		<div className="grid min-w-0 gap-8 rounded-card border border-line bg-surface-solid p-5 sm:p-8">
			<div className="grid min-w-0 gap-3">
				<p aria-live="polite" className="m-0 text-headline">
					{shown.verdict}
				</p>
				<div aria-hidden="true" className="relative mt-3 h-14">
					<span data-gauge="track" className="absolute inset-x-0 top-0 h-6 rounded-full bg-ink/6" />
					<span
						data-gauge="fill"
						className="absolute top-0 left-0 h-6 rounded-full bg-(--hue-ground) transition-[width] duration-500 ease-trace motion-reduce:transition-none"
						style={{ width: share(result.total) }}
					/>
					<span
						data-gauge="mark"
						className="absolute top-[-6px] h-9 w-0.5 rounded-full bg-foreground transition-[left] duration-500 ease-trace motion-reduce:transition-none"
						style={{ left: share(result.threshold) }}
					>
						{shown.crossings > 0 ? <span key={shown.crossings} className="nisab-cross" /> : null}
					</span>
					<span
						className={cn(
							"absolute top-9 text-[14px] whitespace-nowrap text-ink-soft transition-[left] duration-500 ease-trace motion-reduce:transition-none",
							metal === "gold" && "-translate-x-full",
						)}
						style={{ left: share(result.threshold) }}
					>
						Nisab {show(result.threshold)}
					</span>
				</div>
				<p className="m-0 text-[15px] text-ink-soft">You hold {show(result.total)} in all.</p>
			</div>

			<div data-needs-script="" className="grid min-w-0 gap-6 border-t border-line pt-6">
				<fieldset className="m-0 min-w-0 border-0 p-0">
					<legend className="mb-3 p-0 text-[14px] text-muted-foreground">What you hold</legend>
					<div className="flex flex-wrap gap-2">
						{EXAMPLE_HOLDINGS.map((item) => {
							const on = held.includes(item.id);
							return (
								<button
									key={item.id}
									type="button"
									aria-pressed={on}
									onClick={() =>
										setHeld(on ? held.filter((id) => id !== item.id) : [...held, item.id])
									}
									className="pressable min-h-11 rounded-full border border-line-strong px-4 text-[15px] text-ink-soft transition-colors duration-(--motion-control) hover:border-ink/40 hover:bg-ink/4 aria-pressed:border-foreground aria-pressed:bg-foreground aria-pressed:text-background aria-pressed:hover:bg-foreground/85"
								>
									{item.label} <span className="tabular-nums">{show(item.minor)}</span>
								</button>
							);
						})}
					</div>
				</fieldset>
				<div className="flex flex-wrap items-center gap-x-8 gap-y-4">
					<fieldset className="m-0 flex min-w-0 items-center gap-3 border-0 p-0">
						<legend className="sr-only">Measure the nisab in</legend>
						<span aria-hidden="true" className="text-[14px] text-muted-foreground">
							Nisab in
						</span>
						<span className="inline-flex rounded-full border border-line-strong p-[3px]">
							{METALS.map((item) => (
								<button
									key={item.id}
									type="button"
									aria-pressed={metal === item.id}
									onClick={() => setMetal(item.id)}
									className="pressable min-h-10 rounded-full px-4 text-[14px] font-medium text-ink-soft transition-colors duration-(--motion-control) hover:bg-ink/6 hover:text-foreground aria-pressed:bg-foreground aria-pressed:text-background"
								>
									{item.label}
								</button>
							))}
						</span>
					</fieldset>
					<label className="inline-flex min-h-11 cursor-pointer items-center gap-3 text-[15px] text-ink-soft">
						<input
							type="checkbox"
							checked={fullYear}
							onChange={(event) => setFullYear(event.currentTarget.checked)}
							className="size-5 accent-foreground"
						/>
						Held for a lunar year
					</label>
				</div>
			</div>
			<p className="m-0 text-[14px] leading-normal text-muted-foreground">
				An example with round sample prices, not the app and not a ruling. It counts in whole minor
				units, as Rizq does.
			</p>
		</div>
	);
}
