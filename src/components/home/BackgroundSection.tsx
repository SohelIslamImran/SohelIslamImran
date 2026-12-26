import { useRef } from "react";
import { Link } from "@tanstack/react-router";
import { m, useScroll, useTransform } from "motion/react";
import type { MetricContent } from "../../types/content";
import { useHydrated, usePrefersReducedMotion } from "@/components/motion";
import { buttonVariants } from "@/components/ui/button";
import { Section, SectionHeading } from "@/components/ui/portfolio";
import { cn } from "@/lib/utils";

interface BackgroundSectionProps {
	title: string;
	paragraphs: string[];
	facts: MetricContent[];
}

export function BackgroundSection({ title, paragraphs, facts }: BackgroundSectionProps) {
	const [lead, ...rest] = paragraphs;
	const visibleFacts = facts.filter((fact) => fact.value.trim() || fact.label.trim());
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
						<SectionHeading id="about-title" eyebrow="Background" title={title} className="mb-0" />
						{visibleFacts.length > 0 ? (
							<dl className="m-0 mt-10 grid max-w-[420px] grid-cols-2 gap-x-6 border-t border-line pt-6">
								{visibleFacts.map((fact, index) => (
									<div key={`${fact.label}-${index}`} className="min-w-0">
										<dt className="mono-label text-muted-foreground">
											{fact.label.trim() || "Fact"}
										</dt>
										<dd className="m-0 mt-1.5 text-[1.375rem] leading-tight font-semibold tracking-[-0.02em] text-foreground">
											{fact.value.trim() || "–"}
										</dd>
									</div>
								))}
							</dl>
						) : null}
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
				<div ref={stackRef} className="relative min-w-0 lg:pt-[clamp(28px,3vw,44px)]">
					<p className="mono-label m-0 mb-6 text-muted-foreground">How it started</p>
					<p className="m-0 max-w-[30ch] text-[clamp(1.375rem,2.3vw,1.875rem)] leading-[1.34] font-[500] tracking-[-0.022em] text-balance text-foreground">
						{lead || "I learned by building, one layer at a time."}
					</p>
					{rest.length > 0 ? (
						<m.div
							style={animate ? { y: backY } : undefined}
							className="mt-[clamp(40px,5vw,64px)] max-w-[62ch] border-t border-line pt-[clamp(28px,3.4vw,40px)]"
						>
							<p className="mono-label m-0 mb-5 text-muted-foreground">What I care about</p>
							{rest.map((paragraph) => (
								<p key={paragraph} className="m-0 mb-5 text-body text-ink-soft last:mb-0">
									{paragraph}
								</p>
							))}
						</m.div>
					) : null}
				</div>
			</div>
		</Section>
	);
}
