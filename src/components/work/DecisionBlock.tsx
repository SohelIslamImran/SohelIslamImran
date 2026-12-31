import type { Decision } from "./decisions";

const labelClass = "m-0 text-[15px] text-ink-soft";

export function DecisionBlock({ decision }: { decision: Decision }) {
	return (
		<dl data-slot="decision" className="m-0 grid min-w-0 gap-0">
			{decision.sample ? (
				<div className="mb-5">
					<dt className="sr-only">Note</dt>
					<dd className="m-0 w-fit rounded-inner-sm border-2 border-dashed border-signal px-3 py-1.5 text-[15px] font-semibold text-signal">
						Placeholder text, not a real story
					</dd>
				</div>
			) : null}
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
