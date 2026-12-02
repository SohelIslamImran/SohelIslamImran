import { Link } from "@tanstack/react-router";
import { CopyButton } from "../../motion/CopyButton";
import { SpotlightCard } from "../../motion/SpotlightCard";
import { buttonVariants } from "../../ui/button";
import type { PortfolioContent } from "../../../types/content";
import { classifySource, formatVisibleDate } from "./chapters";

/**
 * The bottom of the descent. The site's own line closes the story, then it
 * hands the reader on: to the work, the
 * résumé, or a conversation. Nothing here is a new claim; the counts and
 * dates are read from content.
 */
export function StoryEnding({ content }: { content: PortfolioContent }) {
	const line = content.hero.title.trim();
	const email = (content.contact.email || content.identity.email).trim();
	const projectCount = content.projects.length;
	const resumeUpdated = formatVisibleDate(content.resume.updatedAt ?? undefined);
	const contactTitle = content.contact.title.trim() || "Let's talk.";
	const contactIntro = content.contact.intro.trim();
	const sourceHref = content.story.sourceHref.trim();
	const hasSource = Boolean(sourceHref && sourceHref !== "/story");
	const source = classifySource(sourceHref);

	const cardClass = "group/handoff relative flex h-full flex-col gap-2.5 p-7 sm:min-h-[220px]";
	const handoffLinkClass =
		"after:absolute after:inset-0 after:rounded-[28px] focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:outline-offset-[3px] focus-visible:after:outline-ring";
	const arrowClass =
		"absolute top-6 right-6 grid size-10 place-items-center rounded-full border border-line-strong text-foreground [transition:translate_var(--motion-control)_var(--theme-ease),background-color_var(--motion-control)_var(--theme-ease)] motion-safe:pointer-fine:group-hover/handoff:translate-x-1 motion-safe:pointer-fine:group-hover/handoff:bg-[color-mix(in_srgb,var(--theme-ink)_5%,transparent)]";

	return (
		<section className="pt-[clamp(64px,9vw,128px)]" aria-labelledby="story-end-title">
			<div className="relative overflow-hidden rounded-tile border border-line bg-surface-solid bg-[radial-gradient(circle_at_88%_0%,color-mix(in_srgb,var(--theme-accent)_13%,transparent),transparent_55%)] p-[clamp(28px,5vw,64px)] shadow-surface">
				<p className="mono-label m-0 text-muted-foreground">End of the story</p>
				<h2 id="story-end-title" className="mt-5 mb-0 max-w-[18ch] text-title">
					{line || "Thanks for reading."}
				</h2>
				<p className="mt-5 mb-0 max-w-[48ch] text-lead text-ink-soft">
					That is the path so far. The work shows the rest.
				</p>
				{hasSource ? (
					<a
						className="mt-8 inline-flex min-h-11 flex-wrap items-center gap-x-3 gap-y-1.5 text-[15px] font-medium text-primary-text underline-offset-4 hover:underline"
						href={sourceHref}
						target={source.external ? "_blank" : undefined}
						rel={source.external ? "noopener noreferrer" : undefined}
					>
						<span className="mono-label text-muted-foreground">Source</span>
						<span className="min-w-0 [overflow-wrap:anywhere]">
							{content.story.sourceLabel.trim() || "Read the source"}
							<span aria-hidden="true">&nbsp;{source.arrow}</span>
						</span>
						{source.external ? <span className="sr-only">, opens in a new tab</span> : null}
					</a>
				) : null}
			</div>

			<ul
				className="m-0 mt-4 grid list-none grid-cols-[repeat(auto-fit,minmax(min(100%,260px),1fr))] gap-4 p-0 lg:grid-cols-[1fr_1fr_1.35fr]"
				aria-label="Where to go next"
			>
				<li className="min-w-0">
					<SpotlightCard as="article" className={cardClass}>
						<span className="mono-label pr-[52px] text-muted-foreground">
							Next · Work{projectCount > 0 ? ` · ${projectCount} projects` : ""}
						</span>
						<h3 className="mt-1.5 mb-0 pr-[52px] text-headline">
							<Link to="/work" search={{ group: "all" }} className={handoffLinkClass}>
								See what I built
							</Link>
						</h3>
						<p className="m-0 text-[15.5px] leading-normal text-muted-foreground">
							The products and tools behind this story, and my part in each.
						</p>
						<span aria-hidden="true" className={arrowClass}>
							→
						</span>
					</SpotlightCard>
				</li>
				<li className="min-w-0">
					<SpotlightCard as="article" className={cardClass}>
						<span className="mono-label pr-[52px] text-muted-foreground">
							Résumé
							{resumeUpdated ? (
								<>
									{" · updated "}
									<span className="whitespace-nowrap">{resumeUpdated}</span>
								</>
							) : null}
						</span>
						<h3 className="mt-1.5 mb-0 pr-[52px] text-headline">
							<Link to="/resume" className={handoffLinkClass}>
								The short version
							</Link>
						</h3>
						<p className="m-0 text-[15.5px] leading-normal text-muted-foreground">
							A printable résumé with roles, tools, and dates.
						</p>
						<span aria-hidden="true" className={arrowClass}>
							→
						</span>
					</SpotlightCard>
				</li>
				<li className="min-w-0">
					<SpotlightCard as="article" className={cardClass}>
						<span className="mono-label pr-[52px] text-muted-foreground">Contact</span>
						<h3 className="mt-1.5 mb-0 pr-[52px] text-headline">{contactTitle}</h3>
						{contactIntro ? (
							<p className="m-0 text-[15.5px] leading-normal text-muted-foreground">
								{contactIntro}
							</p>
						) : null}
						{email ? (
							<div className="relative z-[1] mt-auto flex flex-wrap items-center gap-2 pt-5">
								<a className={buttonVariants()} href={`mailto:${email}`}>
									Email me
								</a>
								<CopyButton
									value={email}
									label="Copy email"
									copiedLabel="Copied"
									announcement="Email copied. Talk soon."
									variant="ghost"
								/>
							</div>
						) : null}
					</SpotlightCard>
				</li>
			</ul>

			<a
				className="pressable mt-7 inline-flex min-h-11 items-center gap-2 text-[15px] text-muted-foreground hover:text-foreground"
				href="#main-content"
			>
				<span aria-hidden="true">↑</span> Back to the surface
			</a>
		</section>
	);
}
