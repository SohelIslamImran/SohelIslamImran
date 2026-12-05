import "@/styles/story-notes.css";
import { useRef, type CSSProperties } from "react";
import { PortfolioImage } from "../../PortfolioImage";
import { useDepthTilt } from "../../work/useDepthTilt";
import { mediaHref } from "../../../lib/media";
import type { IdentityContent, StoryContent, WritingContent } from "../../../types/content";
import { formatVisibleDate, splitStoryTitle, type StoryChapterItem } from "./chapters";
import { pluralize } from "@/lib/utils";

/**
 * The opening: the title on the left, and on the right the story itself as a
 * stack of planes. The portrait is the front plane (the surface); each
 * chapter sits one plane further back. The pointer (or the device, or a
 * gentle scroll tilt on touch) turns the stack so you can look behind it.
 * The stack is decorative; the chapter rail carries the same information.
 */
export function StoryOpening({
	identity,
	story,
	writing,
	chapters,
}: {
	identity: IdentityContent;
	story: StoryContent;
	writing?: WritingContent;
	chapters: StoryChapterItem[];
}) {
	const rigRef = useRef<HTMLDivElement>(null);
	useDepthTilt(rigRef);

	const eyebrow = story.eyebrow.trim() || "The long version";
	const title = story.title.trim() || "Career story";
	const { lead, rest } = splitStoryTitle(title);
	const intro = story.intro.trim();
	const portrait = mediaHref(identity.avatar) ?? "/images/sohel-linkedin-800.webp";
	const portraitAlt =
		identity.avatar?.alt?.trim() ||
		`${identity.name.trim() || "Sohel Islam Imran"}, the author of this story`;
	const publishedAt = writing?.publishedAt?.trim();
	const readingTime = writing?.readingTime?.trim();
	const location = identity.location?.trim();
	// Planes behind the portrait, deepest first so paint order matches depth.
	const behind = chapters.slice(0, 6);

	return (
		<header
			data-slot="story-header"
			data-poster-host=""
			className="sd-opening grid grid-cols-[minmax(0,1fr)] items-center gap-[clamp(40px,6vw,88px)] pt-0 pb-[clamp(64px,9vw,128px)] min-[900px]:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)]"
		>
			<div className="min-w-0">
				<p className="mono-label m-0 flex items-center gap-3 text-primary-text">
					<span>{eyebrow}</span>
					{chapters.length > 0 ? (
						<span className="text-muted-foreground">
							{pluralize(chapters.length, "chapter")} · surface to now
						</span>
					) : null}
				</p>
				<h1 id="story-title" className="mt-6 mb-0 max-w-[16ch] text-display wrap-anywhere">
					{lead}
					{rest ? (
						<span className="mt-4 block max-w-[20ch] text-[clamp(1.5rem,3.2vw,2.4rem)] leading-[1.1] font-[620] tracking-[-0.04em] text-muted-foreground">
							{rest}
						</span>
					) : null}
				</h1>
				{intro ? (
					<p className="mt-8 mb-0 max-w-[54ch] text-lead text-ink-soft wrap-anywhere">{intro}</p>
				) : null}
				{publishedAt || readingTime || location ? (
					<dl className="mt-8 mb-0 flex flex-wrap gap-x-9 gap-y-3.5">
						{publishedAt ? (
							<div className="grid gap-1">
								<dt className="mono-label text-muted-foreground">First published</dt>
								<dd className="m-0 text-[15px] text-foreground">
									<time dateTime={publishedAt}>{formatVisibleDate(publishedAt)}</time>
								</dd>
							</div>
						) : null}
						{readingTime ? (
							<div className="grid gap-1">
								<dt className="mono-label text-muted-foreground">Reading time</dt>
								<dd className="m-0 text-[15px] text-foreground">{readingTime}</dd>
							</div>
						) : null}
						{location ? (
							<div className="grid gap-1">
								<dt className="mono-label text-muted-foreground">From</dt>
								<dd className="m-0 text-[15px] text-foreground">{location}</dd>
							</div>
						) : null}
					</dl>
				) : null}
				{chapters.length > 0 ? (
					<a
						href={`#${chapters[0].domId}`}
						className="group/begin pressable mt-10 inline-flex min-h-12 items-center gap-3.5 rounded-full border border-line-strong bg-surface-solid py-0 pr-1.5 pl-[22px] text-[15px] font-medium text-foreground"
					>
						<span>Start at the surface</span>
						<span
							aria-hidden="true"
							className="grid size-9 place-items-center rounded-full bg-foreground text-paper transition-[translate] duration-(--motion-control) ease-route motion-safe:pointer-fine:group-hover/begin:translate-y-[3px]"
						>
							↓
						</span>
					</a>
				) : null}
			</div>

			<div
				className="mr-8 w-[min(70%,240px)] justify-self-center pt-[calc(var(--n)*var(--dy)*0.78+8px)] [--dy:32px] perspective-[1400px] min-[900px]:mr-10 min-[900px]:w-[min(100%,272px)] min-[900px]:justify-self-end min-[900px]:[--dy:46px]"
				style={{ "--n": behind.length } as CSSProperties}
			>
				<div ref={rigRef} className="sd-stack-rig relative aspect-[4/5]">
					{behind
						.map((chapter, index) => ({ chapter, depth: index + 1 }))
						.reverse()
						.map(({ chapter, depth }) => (
							<div
								key={chapter.domId}
								className="sd-plate sd-plate-back border border-line-strong bg-[linear-gradient(180deg,var(--theme-surface-solid),color-mix(in_srgb,var(--theme-surface-solid)_70%,var(--theme-paper)))] opacity-[calc(1-var(--d)*0.09)] shadow-[0_-1px_0_var(--theme-highlight)_inset,0_18px_40px_-28px_var(--theme-shadow-strong)]"
								aria-hidden="true"
								style={{ "--d": depth } as CSSProperties}
							>
								<span className="flex items-baseline gap-2.5 overflow-hidden px-[18px] py-2.5 font-mono text-[10.5px] tracking-[0.06em] whitespace-nowrap text-muted-foreground uppercase">
									<span className="text-primary-text tabular-nums">{chapter.numeral}</span>
									<span className="hidden overflow-hidden text-ellipsis min-[900px]:inline">
										{chapter.eyebrow.trim() || chapter.label}
									</span>
								</span>
							</div>
						))}
					<div
						className="sd-plate overflow-hidden border border-line bg-surface-solid shadow-surface"
						style={{ "--d": 0 } as CSSProperties}
					>
						<PortfolioImage
							src={portrait}
							alt={portraitAlt}
							width={800}
							height={800}
							loading="eager"
							fetchPriority="high"
							sizes="(max-width: 899px) 240px, 270px"
							srcSet={
								identity.avatar
									? undefined
									: "/images/sohel-linkedin-400.webp 400w, /images/sohel-linkedin-800.webp 800w"
							}
							className="block size-full object-cover object-[center_18%] dark:brightness-[0.82] dark:contrast-[1.04]"
						/>
						<span
							className="mono-label absolute inset-x-3 bottom-3 flex justify-between gap-3 rounded-inner border border-glass-border bg-glass px-3.5 py-[9px] text-foreground backdrop-blur-[18px] backdrop-saturate-160"
							aria-hidden="true"
						>
							<span className="shrink-0 whitespace-nowrap">Surface</span>
							<span className="min-w-0 text-right">Start here</span>
						</span>
					</div>
				</div>
			</div>
		</header>
	);
}
