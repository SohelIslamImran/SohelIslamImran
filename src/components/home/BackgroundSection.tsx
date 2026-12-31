import { useRef } from "react";
import { Link } from "@tanstack/react-router";
import { m, useScroll, useTransform } from "motion/react";
import { useHydrated, usePrefersReducedMotion } from "@/components/motion";
import { buttonVariants } from "@/components/ui/button";
import { Section, SectionHeading } from "@/components/ui/portfolio";
import { cn } from "@/lib/utils";

interface BackgroundSectionProps {
	title: string;
	paragraphs: string[];
}

export function BackgroundSection({ title, paragraphs }: BackgroundSectionProps) {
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
		</Section>
	);
}
