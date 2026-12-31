import "../work/project-hue.css";
import { useRef, type CSSProperties } from "react";
import { Link } from "@tanstack/react-router";
import { m, useScroll, useTransform } from "motion/react";
import { useHydrated, usePrefersReducedMotion } from "@/components/motion";
import { buttonVariants } from "@/components/ui/button";
import { Section, SectionHeading } from "@/components/ui/portfolio";
import { chapterItems } from "@/components/pages/story/chapters";
import { formatRange } from "@/lib/content-dates";
import { cn } from "@/lib/utils";
import type { StoryContent } from "@/types/content";

interface BackgroundSectionProps {
	title: string;
	paragraphs: string[];
	chapters: StoryContent["chapters"];
}

function ChapterCards({ chapters }: { chapters: StoryContent["chapters"] }) {
	const items = chapterItems(chapters).slice(0, 6);
	if (items.length === 0) return null;
	return (
		<ol
			aria-label="Chapters of my story"
			className="chapter-cards m-0 mt-[clamp(40px,5vw,72px)] grid min-w-0 list-none grid-cols-[repeat(auto-fit,minmax(min(100%,8.75rem),1fr))] gap-2 p-0 sm:grid-cols-3 lg:grid-cols-[repeat(var(--n),minmax(0,1fr))]"
			style={{ "--n": items.length } as CSSProperties}
		>
			{items.map((chapter) => (
				<li key={chapter.domId} className="min-w-0">
					<Link
						to="/story"
						hash={chapter.domId}
						data-hue=""
						data-field=""
						style={{ "--hue": chapter.hue, "--hue-c": chapter.chroma } as CSSProperties}
						className="flex h-full min-h-[132px] min-w-0 flex-col justify-between gap-5 rounded-card p-4 text-foreground no-underline transition-[translate,scale] duration-(--motion-surface) ease-trace pointer-fine:hover:-translate-y-1.5 active:scale-[0.98] lg:min-h-[172px]"
					>
						<span className="grid text-[14px] leading-snug text-ink-soft">
							{formatRange(chapter.eyebrow)
								.split(" · ")
								.map((part) => (
									<span key={part}>{part}</span>
								))}
						</span>
						<span className="text-[16px] leading-[1.25] font-semibold tracking-[-0.015em] text-balance wrap-anywhere">
							{chapter.label}
						</span>
					</Link>
				</li>
			))}
		</ol>
	);
}

export function BackgroundSection({ title, paragraphs, chapters }: BackgroundSectionProps) {
	const [opening = "", ...others] = paragraphs;
	const sentences = opening.split(/(?<=[.!?])\s+/u);
	const lead = sentences.slice(0, 2).join(" ");
	const rest = [sentences.slice(2).join(" "), ...others].filter(Boolean);
	const stackRef = useRef<HTMLDivElement>(null);
	const hydrated = useHydrated();
	const reduceMotion = usePrefersReducedMotion();
	const animate = hydrated && !reduceMotion;
	const { scrollYProgress } = useScroll({ target: stackRef, offset: ["start 90%", "start 30%"] });
	const backY = useTransform(scrollYProgress, [0, 1], [24, 0]);

	return (
		<Section aria-labelledby="about-title" id="background">
			<div className="grid min-w-0 gap-x-[clamp(40px,6vw,96px)] gap-y-12 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
				<div className="min-w-0">
					<div className="lg:sticky lg:top-[calc(var(--dock-space-top)+56px)]">
						<SectionHeading id="about-title" title={title} className="mb-0" />
						<Link
							to="/story"
							className={cn(buttonVariants({ variant: "outline" }), "group/story mt-8 gap-2")}
						>
							Read the whole story
							<span
								aria-hidden="true"
								className="transition-transform duration-(--motion-surface) ease-trace group-hover/story:translate-x-0.5"
							>
								→
							</span>
						</Link>
					</div>
				</div>
				<div ref={stackRef} className="relative min-w-0">
					<p className="m-0 max-w-[26ch] text-[clamp(1.625rem,3.1vw,2.625rem)] leading-[1.18] font-[480] tracking-[-0.035em] text-balance text-foreground">
						{lead || "I learned by building, one layer at a time."}
					</p>
					{rest.length > 0 ? (
						<m.div
							style={animate ? { y: backY } : undefined}
							className="mt-[clamp(40px,5vw,64px)] max-w-[62ch] border-t border-line pt-[clamp(28px,3.4vw,40px)]"
						>
							{rest.map((paragraph) => (
								<p key={paragraph} className="m-0 mb-5 text-body text-ink-soft last:mb-0">
									{paragraph}
								</p>
							))}
						</m.div>
					) : null}
				</div>
			</div>
			<ChapterCards chapters={chapters} />
		</Section>
	);
}
