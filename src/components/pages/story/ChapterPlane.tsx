import "../../work/project-hue.css";
import type { CSSProperties } from "react";
import { formatRange } from "@/lib/content-dates";
import { layerLabels, type StoryChapterItem } from "./chapters";

export function ChapterPlane({ chapter }: { chapter: StoryChapterItem }) {
	const eyebrow = formatRange(chapter.eyebrow);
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
			<div className="relative isolate perspective-distant perspective-origin-top">
				<header className="sd-plane relative z-10 origin-bottom">
					<div className="min-w-0">
						{eyebrow && title ? (
							<p className="m-0 flex items-center gap-3 text-[15px] text-muted-foreground wrap-anywhere">
								<span
									aria-hidden="true"
									data-hue=""
									className="h-7 w-10 shrink-0 rounded-[8px] bg-(--hue-ground)"
									style={{ "--hue": chapter.hue, "--hue-c": chapter.chroma } as CSSProperties}
								/>
								{eyebrow}
							</p>
						) : null}
						<h2 id={chapter.titleId} className="mt-3 mb-0 text-title text-balance wrap-anywhere">
							<span className="sr-only">Chapter {chapter.numeral}: </span>
							{chapter.label}
						</h2>
						{named.length > 0 ? (
							<p className="mt-4 mb-0 text-[14px] text-muted-foreground lg:hidden">
								<span className="sr-only">Layers named in this chapter: </span>
								{named.join(" · ")}
							</p>
						) : null}
					</div>
				</header>
			</div>

			{chapter.paragraphs.length > 0 ? (
				<div className="mt-[clamp(32px,4vw,48px)] max-w-[680px]">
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
				<figure
					data-hue=""
					data-field=""
					className="mt-[clamp(36px,4.4vw,56px)] mr-0 mb-0 ml-0 max-w-[680px] rounded-card px-[clamp(20px,3vw,36px)] py-[clamp(22px,3vw,34px)]"
					style={{ "--hue": chapter.hue, "--hue-c": chapter.chroma } as CSSProperties}
				>
					<figcaption className="text-[15px] text-muted-foreground">What stayed with me</figcaption>
					<blockquote className="m-0">
						<p className="mt-2 mb-0 max-w-[28ch] text-headline text-balance text-foreground">
							{artifact}
						</p>
					</blockquote>
				</figure>
			) : null}
		</section>
	);
}
