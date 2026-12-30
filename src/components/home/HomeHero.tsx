import "@/styles/home.css";
import { useRef, type CSSProperties } from "react";
import { Link } from "@tanstack/react-router";
import type { HeroContent, IdentityContent } from "../../types/content";
import { Magnetic } from "@/components/motion";
import { buttonVariants } from "@/components/ui/button";
import { StatusDot } from "@/components/ui/portfolio";
import { cn } from "@/lib/utils";
import { PortfolioImage } from "../PortfolioImage";
import { groupShortWords, splitHeadline, splitStop } from "./hero/headline";
import { useHeroScroll } from "./hero/useHeroScroll";
import { SmartLink } from "./links";
import { StackTrace } from "./StackTrace";

const FALLBACK_PORTRAIT = "/images/sohel-linkedin-400.webp";
const WORD_START_MS = 160;
const WORD_STEP_MS = 50;
const MAX_STAGGERED_WORDS = 10;

function Headline({ title }: { title: string }) {
	const { lead, accent } = splitHeadline(title);
	const last = lead.length + accent.length - 1;
	const seen = new Map<string, number>();
	const word = (text: string, index: number) => {
		const [stem, stop] = index === last ? splitStop(text) : [text, ""];
		const occurrence = (seen.get(text) ?? 0) + 1;
		seen.set(text, occurrence);
		return (
			<span
				key={`${text}~${occurrence}`}
				className="hero-word"
				style={{ "--w": index } as CSSProperties}
			>
				{stem}
				{stop ? <span data-wisp-home="">{stop}</span> : null}
			</span>
		);
	};
	const join = (words: string[], offset: number) =>
		groupShortWords(words).flatMap((group, groupIndex) => [
			groupIndex > 0 ? " " : null,
			<span key={`group-${offset + group.start}`} className="hero-group">
				{group.words.flatMap((text, index) => [
					index > 0 ? " " : null,
					word(text, offset + group.start + index),
				])}
			</span>,
		]);
	return (
		<>
			<span className="hero-lead">{join(lead, 0)}</span>
			{accent.length > 0 ? (
				<>
					{" "}
					<span className="hero-accent">{join(accent, lead.length)}</span>
				</>
			) : null}
		</>
	);
}

interface HomeHeroProps {
	identity: IdentityContent;
	hero: HeroContent;
	portraitSrc?: string;
	portraitAlt: string;
}

export function HomeHero({ identity, hero, portraitSrc, portraitAlt }: HomeHeroProps) {
	const sectionRef = useRef<HTMLElement>(null);
	useHeroScroll(sectionRef);
	const actions = hero.actions.filter((action) => action.href.trim()).slice(0, 2);
	const offersResume = !actions.some((action) => action.href.trim().startsWith("/resume"));
	const availability = identity.availability.trim();
	const location = identity.location.trim();
	const wordCount = hero.title.split(/\s+/u).filter(Boolean).length;
	const afterTitle = WORD_START_MS + Math.min(wordCount, MAX_STAGGERED_WORDS) * WORD_STEP_MS;
	const delay = (ms: number) => ({ "--d": `${ms}ms` }) as CSSProperties;

	return (
		<section
			ref={sectionRef}
			aria-labelledby="hero-title"
			data-slot="home-hero"
			data-wisp-target="hero"
			className="relative -mr-[max(var(--page-gutter),env(safe-area-inset-right))] -ml-[max(var(--page-gutter),env(safe-area-inset-left))] min-w-0 overflow-x-clip pr-[max(var(--page-gutter),env(safe-area-inset-right))] pl-[max(var(--page-gutter),env(safe-area-inset-left))] pt-[clamp(16px,3vw,40px)] pb-[calc(var(--section-space)/2)] lg:pt-4 lg:flex lg:min-h-[min(calc(100svh-var(--dock-space-top)),980px)] lg:flex-col lg:justify-center lg:pb-[clamp(72px,8vw,112px)]"
		>
			<div className="grid min-w-0 items-center gap-x-[clamp(32px,5vw,72px)] gap-y-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:max-xl:items-start lg:max-xl:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
				<div className="hero-copy min-w-0">
					<div className="hero-fade flex min-w-0 items-center gap-4" style={delay(0)}>
						<span className="relative block size-14 shrink-0 rounded-full p-[3px] shadow-[0_0_0_1px_var(--theme-line),0_10px_24px_-8px_var(--theme-shadow-strong)]">
							<PortfolioImage
								src={portraitSrc ?? FALLBACK_PORTRAIT}
								alt={portraitAlt}
								width={112}
								height={112}
								loading="eager"
								fetchPriority="high"
								sizes="56px"
								srcSet={
									portraitSrc
										? undefined
										: "/images/sohel-linkedin-400.webp 400w, /images/sohel-linkedin-800.webp 800w"
								}
								className="size-full rounded-full bg-muted object-cover object-[center_18%] [&]:aspect-square"
							/>
						</span>
						<span className="grid min-w-0 gap-0.5 leading-tight">
							<span className="text-[15px] text-pretty text-muted-foreground [overflow-wrap:anywhere]">
								{identity.name}
							</span>
							<span
								className="line-clamp-2 text-[17px] font-semibold tracking-[-0.015em] text-foreground"
								title={hero.eyebrow}
							>
								{hero.eyebrow}
							</span>
						</span>
					</div>

					{availability || location ? (
						<p
							className="hero-fade mt-6 mb-0 flex min-w-0 items-start gap-2.5 text-[15px] text-ink-soft"
							style={delay(70)}
						>
							{availability ? <StatusDot className="mt-[calc((1lh-0.5rem)/2)]" /> : null}
							<span className="min-w-0">
								{[availability, location ? `Remote from ${location}` : ""]
									.filter(Boolean)
									.join(" · ")}
							</span>
						</p>
					) : null}

					<h1
						id="hero-title"
						className="mt-8 mb-0 min-w-0 text-display [@media(min-width:1024px)_and_(max-height:800px)]:mt-6 max-sm:text-[clamp(1.85rem,9.6vw,2.6rem)] sm:max-lg:text-[clamp(2.6rem,7.2vw,3.3rem)] lg:text-[clamp(2.75rem,4vw,3.6rem)]"
					>
						<Headline title={hero.title} />
					</h1>

					<p
						className="hero-fade mt-10 mb-0 [@media(min-width:1024px)_and_(max-height:800px)]:mt-7 max-w-[40ch] text-lead text-ink-soft"
						style={delay(afterTitle + 80)}
					>
						{hero.intro}
					</p>

					{actions.length > 0 ? (
						<div
							className="hero-fade mt-12 [@media(min-width:1024px)_and_(max-height:800px)]:mt-8 flex min-w-0 flex-wrap items-center gap-3 max-sm:grid max-sm:grid-cols-1"
							style={delay(afterTitle + 180)}
						>
							{actions.map((action, index) => {
								const link = (
									<SmartLink
										link={action}
										className={cn(
											buttonVariants({ variant: index === 0 ? "default" : "outline", size: "lg" }),
											"gap-2.5 max-sm:w-full",
										)}
									/>
								);
								return index === 0 ? (
									<Magnetic key={`${action.href}-${action.label}`} className="max-sm:w-full">
										{link}
									</Magnetic>
								) : (
									<span
										key={`${action.href}-${action.label}`}
										className="inline-flex max-w-full max-sm:w-full"
									>
										{link}
									</span>
								);
							})}
							{offersResume ? (
								<Link
									to="/resume"
									className="group/resume inline-flex min-h-11 items-center gap-1.5 rounded-full px-3 text-[15px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring font-medium text-ink-soft no-underline transition-[color] duration-(--motion-control) hover:text-foreground max-sm:justify-center"
								>
									Résumé
									<span
										aria-hidden="true"
										className="transition-transform duration-(--motion-control) ease-trace motion-safe:group-hover/resume:translate-x-0.5"
									>
										→
									</span>
								</Link>
							) : null}
						</div>
					) : null}
				</div>

				<div className="hero-side min-w-0 w-full max-lg:mx-auto max-lg:max-w-[560px] [@media(min-width:1024px)_and_(max-height:880px)]:mx-auto [@media(min-width:1024px)_and_(max-height:880px)]:max-w-[max(26.5rem,63svh)]">
					<StackTrace />
				</div>
			</div>
		</section>
	);
}
