const STEPS = [
	{ name: "Diagnostic", part: "Onboarding, in English and French." },
	{ name: "Development path", part: "Learning paths a company can set for its people." },
	{ name: "Peer match", part: "Matching people who can practise together." },
	{ name: "Guided conversation", part: "The session screens, and the steps that guide a pair." },
	{ name: "Feedback and next steps", part: "Feedback that carries into the next session." },
] as const;

export function SessionSteps() {
	return (
		<div className="grid min-w-0 gap-6">
			<ol className="m-0 grid min-w-0 list-none gap-0 p-0">
				{STEPS.map((step, index) => (
					<li
						key={step.name}
						className="grid min-w-0 grid-cols-[2.25rem_minmax(0,1fr)] gap-x-3 gap-y-1 border-t border-line py-4 last:border-b sm:grid-cols-[2.25rem_minmax(0,5fr)_minmax(0,7fr)] sm:items-baseline"
					>
						<span
							aria-hidden="true"
							className="grid size-7 place-items-center rounded-full bg-[var(--hue-ground)] text-[14px] font-semibold"
						>
							{index + 1}
						</span>
						<span className="text-[19px] leading-snug font-medium">{step.name}</span>
						<span className="col-start-2 text-[16px] leading-normal text-ink-soft sm:col-start-auto">
							{step.part}
						</span>
					</li>
				))}
			</ol>
			<p className="m-0 text-[15px] text-ink-soft">
				The five steps come from{" "}
				<a
					href="https://www.kuno-ai.com/"
					className="text-inherit underline decoration-current/40 underline-offset-4 hover:text-foreground"
				>
					kuno-ai.com
				</a>
				.
			</p>
		</div>
	);
}
