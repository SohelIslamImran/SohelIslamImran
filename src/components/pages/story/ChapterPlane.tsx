import { layerLabels, type StoryChapterItem } from "./chapters";

/**
 * One chapter. Its heading sits on a plane that is pushed in from a little
 * further back as it scrolls into view (CSS scroll-driven 3D; static where
 * unsupported or under reduced motion), so reading on reads as going deeper.
 * The layer stack lives once, in the rail; on narrow screens the plane names
 * the layers this chapter reaches, in words. The reading copy never moves.
 */
export function ChapterPlane({ chapter }: { chapter: StoryChapterItem }) {
	const eyebrow = chapter.eyebrow.trim();
	const title = chapter.title.trim();
	const artifact = chapter.artifact?.trim();
	const named = layerLabels(chapter.layers);

	return (
		<section
			id={chapter.domId}
			tabIndex={-1}
			aria-labelledby={chapter.titleId}
			className="py-[clamp(48px,7vw,104px)] first:pt-0 focus-visible:rounded-card focus-visible:outline-1 focus-visible:outline-offset-2 focus-visible:outline-primary-line max-lg:scroll-mt-[calc(var(--dock-space-top)+76px)]!"
		>
			<div className="relative isolate [perspective:1200px] [perspective-origin:50%_0%]">
				<header className="sd-plane relative z-10 grid origin-bottom grid-cols-[minmax(0,1fr)] items-start gap-3.5 rounded-card border border-line bg-surface-solid p-[clamp(22px,3.4vw,40px)] shadow-raised min-[561px]:grid-cols-[auto_minmax(0,1fr)] min-[561px]:gap-[clamp(16px,3vw,36px)]">
					<span
						aria-hidden="true"
						className="bg-[linear-gradient(180deg,var(--theme-accent-text),color-mix(in_srgb,var(--theme-accent-text)_22%,transparent))] bg-clip-text font-mono text-[3rem] leading-[0.82] font-medium tracking-[-0.07em] text-transparent tabular-nums min-[561px]:text-[clamp(3.25rem,6.4vw,5.75rem)]"
					>
						{chapter.numeral}
					</span>
					<div className="min-w-0">
						{eyebrow && title ? (
							<p className="mono-label m-0 text-primary-text [overflow-wrap:anywhere]">{eyebrow}</p>
						) : null}
						<h2
							id={chapter.titleId}
							className="mt-3 mb-0 text-[clamp(1.75rem,3.6vw,2.75rem)] leading-[1.04] font-[640] tracking-[-0.04em] [overflow-wrap:anywhere]"
						>
							<span className="sr-only">Chapter {chapter.numeral}: </span>
							{chapter.label}
						</h2>
						{named.length > 0 ? (
							<p className="mono-label mt-4 mb-0 text-muted-foreground lg:hidden">
								<span className="sr-only">Layers named in this chapter: </span>
								{named.join(" · ")}
							</p>
						) : null}
					</div>
				</header>
			</div>

			{chapter.paragraphs.length > 0 ? (
				<div className="mt-[clamp(32px,4vw,48px)] max-w-[680px] px-[clamp(4px,3.4vw,40px)]">
					{chapter.paragraphs.map((paragraph, paragraphIndex) => (
						<p
							key={`${chapter.domId}-${paragraphIndex}`}
							className="mt-0 mb-[1.15em] max-w-[62ch] text-[clamp(1.0625rem,0.35vw+0.98rem,1.1875rem)] leading-[1.7] text-ink-soft last:mb-0"
						>
							{paragraph}
						</p>
					))}
				</div>
			) : null}

			{artifact ? (
				<figure className="relative mt-[clamp(28px,4vw,40px)] mr-0 mb-0 ml-[clamp(4px,3.4vw,40px)] max-w-[600px] rounded-[20px] border border-[color-mix(in_srgb,var(--theme-accent-line)_28%,transparent)] bg-[color-mix(in_srgb,var(--theme-accent-soft)_70%,var(--theme-surface-solid))] pt-5 pr-6 pb-[22px] pl-7 before:absolute before:inset-y-[18px] before:left-[-1px] before:w-[3px] before:rounded-[3px] before:bg-primary before:content-['']">
					<figcaption className="mono-label text-primary-text">What stayed with me</figcaption>
					<blockquote className="m-0">
						<p className="mt-2 mb-0 text-[clamp(1.125rem,1.6vw,1.35rem)] leading-[1.35] font-semibold tracking-[-0.02em] text-foreground">
							{artifact}
						</p>
					</blockquote>
				</figure>
			) : null}
		</section>
	);
}
