import { useRef, type CSSProperties } from "react";
import { useDepthTilt } from "../../work/useDepthTilt";

/**
 * A stack of blank sheets, and on top a draft that is honest about itself:
 * its front matter says it is a draft with nothing published, and the only
 * line written so far is the empty state's own headline, typed in once (pure
 * CSS, so it plays without JavaScript and is instant under reduced motion).
 * The pointer, the device, or a scroll tilt on touch turns the stack.
 * Decorative: the page states the same facts in text.
 */
export function DraftStack({ headline, published }: { headline: string; published: number }) {
	const rigRef = useRef<HTMLDivElement>(null);
	useDepthTilt(rigRef);
	const chars = Array.from(headline);

	return (
		<div
			className="w-[min(86%,360px)] justify-self-center pt-0 pr-7 pb-14 pl-0 [perspective:1400px] min-[900px]:w-[min(100%,440px)] min-[900px]:justify-self-end min-[900px]:pb-[72px] min-[900px]:max-[1439px]:pr-[84px] min-[1440px]:pr-10"
			aria-hidden="true"
		>
			<div ref={rigRef} className="fn-rig relative aspect-[5/6]">
				{[4, 3, 2, 1].map((d) => (
					<div
						key={d}
						className="fn-sheet fn-sheet-blank opacity-[calc(1-var(--d)*0.14)]"
						style={{ "--d": d } as CSSProperties}
					>
						<span className="absolute right-[18px] bottom-3.5 font-mono text-[10px] tracking-[0.08em] text-muted-foreground">
							{String(d + 1).padStart(3, "0")}
						</span>
					</div>
				))}
				<div
					className="fn-sheet flex flex-col overflow-hidden"
					style={{ "--d": 0 } as CSSProperties}
				>
					<div className="flex items-center justify-between gap-3 border-b border-line px-5 py-3.5 font-mono text-[11px] text-muted-foreground">
						<span>field-notes / 001.md</span>
						<span className="rounded-full bg-primary-soft px-[9px] py-[3px] text-[10px] tracking-[0.08em] text-primary-text uppercase">
							Draft
						</span>
					</div>
					<div className="px-6 py-5 font-mono text-[12.5px] leading-[1.95]">
						<p className="m-0 text-muted-foreground">---</p>
						<p className="m-0 text-muted-foreground">
							<span className="text-primary-text">status:</span> draft
						</p>
						<p className="m-0 text-muted-foreground">
							<span className="text-primary-text">published:</span> {published}
						</p>
						<p className="m-0 text-muted-foreground">---</p>
						<p className="mt-[18px] mb-0 font-sans text-[clamp(1.2rem,1.9vw,1.55rem)] leading-[1.22] font-[620] tracking-[-0.03em] text-foreground">
							<span className="font-mono font-normal text-primary-text"># </span>
							{chars.map((char, index) => (
								<span key={index} className="fn-char" style={{ "--c": index } as CSSProperties}>
									{char}
								</span>
							))}
							<span
								className="fn-caret ml-[3px] inline-block h-[1.05em] w-[2px] rounded-[1px] bg-primary align-[-0.14em]"
								style={{ "--c": chars.length } as CSSProperties}
							/>
						</p>
						<div className="mt-6 grid gap-3.5">
							{[88, 96, 72, 0, 92, 64].map((width, index) => (
								<span
									key={index}
									className="h-2 w-[var(--w)] rounded-[4px] bg-[color-mix(in_srgb,var(--theme-ink)_5%,transparent)]"
									style={{ "--w": `${width}%` } as CSSProperties}
								/>
							))}
						</div>
					</div>
				</div>
			</div>
		</div>
	);
}
