import type { Decision, StandInQuote as Quote } from "./decisions";

const labelClass = "m-0 text-[15px] text-ink-soft";

export function DecisionBlock({ decision }: { decision: Decision }) {
	return (
		<dl data-slot="decision" className="m-0 grid min-w-0 gap-0">
			<div className="grid min-w-0 gap-x-8 gap-y-1.5 border-t border-line py-5 sm:grid-cols-[8.5rem_minmax(0,1fr)]">
				<dt className={labelClass}>The problem</dt>
				<dd className="m-0 max-w-[56ch] text-body">{decision.problem}</dd>
			</div>
			<div className="grid min-w-0 gap-x-8 gap-y-1.5 border-t border-line py-5 sm:grid-cols-[8.5rem_minmax(0,1fr)]">
				<dt className={labelClass}>Other ways</dt>
				<dd className="m-0 grid max-w-[56ch] gap-1.5 text-body text-ink-soft">
					{decision.others.map((other) => (
						<span key={other}>{other}</span>
					))}
				</dd>
			</div>
			<div className="grid min-w-0 gap-x-8 gap-y-1.5 border-t-2 border-foreground py-6 sm:grid-cols-[8.5rem_minmax(0,1fr)]">
				<dt className={labelClass}>What I chose</dt>
				<dd className="m-0 max-w-[34ch] text-headline text-pretty">{decision.choice}</dd>
			</div>
			<div className="grid min-w-0 gap-x-8 gap-y-1.5 border-y border-line py-5 sm:grid-cols-[8.5rem_minmax(0,1fr)]">
				<dt className={labelClass}>What it means</dt>
				<dd className="m-0 max-w-[56ch] text-body">{decision.result}</dd>
			</div>
		</dl>
	);
}

export function StandInQuote({ quote }: { quote: Quote }) {
	return (
		<figure data-slot="stand-in" className="m-0 grid min-w-0 gap-5">
			<p className="m-0 w-fit rounded-inner-sm border-2 border-dashed border-signal px-3 py-1.5 text-[15px] font-semibold text-signal">
				Placeholder, nobody said this
			</p>
			<blockquote className="m-0 max-w-[30ch] text-headline">“{quote.quote}”</blockquote>
			<figcaption className="text-[15px] text-ink-soft">{quote.author}</figcaption>
		</figure>
	);
}
