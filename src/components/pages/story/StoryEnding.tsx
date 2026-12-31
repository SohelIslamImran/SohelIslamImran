import { Link } from "@tanstack/react-router";
import { CopyButton } from "../../motion/CopyButton";
import { SpotlightCard } from "../../motion/SpotlightCard";
import { buttonVariants } from "../../ui/button";
import type { PortfolioContent } from "../../../types/content";
import { classifySource, formatVisibleDate } from "./chapters";

export function StoryEnding({ content }: { content: PortfolioContent }) {
	const email = (content.contact.email || content.identity.email).trim();
	const resumeUpdated = formatVisibleDate(content.resume.updatedAt ?? undefined);
	const contactTitle = content.contact.title.trim() || "Let's talk.";
	const contactIntro = content.contact.intro.trim();
	const sourceHref = content.story.sourceHref.trim();
	const hasSource = Boolean(sourceHref && sourceHref !== "/story");
	const source = classifySource(sourceHref);

	const cardClass = "group/handoff relative flex h-full flex-col gap-2.5 p-7 sm:min-h-[220px]";
	const handoffLinkClass =
		"inline-flex min-h-11 items-center after:absolute after:inset-0 after:rounded-[28px] focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:outline-offset-[3px] focus-visible:after:outline-ring";
	const arrowClass =
		"absolute top-6 right-6 grid size-10 place-items-center rounded-full border border-line-strong text-foreground transition-[translate,background-color] duration-(--motion-control) ease-route motion-safe:pointer-fine:group-hover/handoff:translate-x-1 motion-safe:pointer-fine:group-hover/handoff:bg-ink/5";

	return (
		<section className="pt-[clamp(64px,9vw,128px)]" aria-labelledby="story-end-title">
			<ul
				className="m-0 grid list-none grid-cols-[repeat(auto-fit,minmax(min(100%,260px),1fr))] gap-4 p-0 sm:grid-cols-2"
				aria-label="Where to go next"
			>
				<li className="min-w-0">
					<SpotlightCard as="article" className={cardClass}>
						<span className="pr-[52px] text-[14px] text-muted-foreground">Next · Work</span>
						<h3 className="mt-1.5 mb-0 pr-[52px] text-headline">
							<Link to="/work" search={{ group: "all" }} className={handoffLinkClass}>
								See the work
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
						<span className="pr-[52px] text-[14px] text-muted-foreground">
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
			</ul>

			<div
				data-ending=""
				className="mt-[clamp(40px,6vw,88px)] rounded-tile px-[clamp(24px,5vw,72px)] py-[clamp(40px,5vw,72px)]"
			>
				<h2 id="story-end-title" className="m-0 max-w-[12ch] text-display text-balance">
					{contactTitle}
				</h2>
				{contactIntro ? (
					<p className="mt-7 mb-0 max-w-[48ch] text-lead text-ink-soft">{contactIntro}</p>
				) : null}
				<div className="mt-9 flex min-w-0 flex-wrap items-center gap-3">
					{email ? (
						<>
							<a className={buttonVariants()} href={`mailto:${email}`}>
								Email me
							</a>
							<CopyButton
								value={email}
								label="Copy email"
								copiedLabel="Copied"
								announcement="Email copied. Talk soon."
								variant="outline"
							/>
						</>
					) : null}
				</div>
			</div>

			{hasSource ? (
				<a
					className="mt-7 mr-7 inline-flex min-h-11 flex-wrap items-center gap-x-3 gap-y-1.5 text-[15px] font-medium text-primary-text underline-offset-4 hover:underline"
					href={sourceHref}
					target={source.external ? "_blank" : undefined}
					rel={source.external ? "noopener noreferrer" : undefined}
				>
					<span className="text-[14px] text-muted-foreground">Source</span>
					<span className="min-w-0 wrap-anywhere">
						{content.story.sourceLabel.trim() || "Read the source"}
						<span aria-hidden="true">&nbsp;{source.arrow}</span>
					</span>
					{source.external ? <span className="sr-only">, opens in a new tab</span> : null}
				</a>
			) : null}
			<a
				className="pressable mt-7 inline-flex min-h-11 items-center gap-2 text-[15px] text-muted-foreground hover:text-foreground"
				href="#main-content"
			>
				<span aria-hidden="true">↑</span> Back to top
			</a>
		</section>
	);
}
