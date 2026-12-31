import "@/styles/home.css";
import { useRef, type CSSProperties } from "react";
import { Link } from "@tanstack/react-router";
import type { HeroContent, IdentityContent } from "../../types/content";
import { Magnetic } from "@/components/motion";
import { buttonVariants } from "@/components/ui/button";
import { StatusDot } from "@/components/ui/portfolio";
import { cn } from "@/lib/utils";
import { PortfolioImage } from "../PortfolioImage";
import {
	groupLastPair,
	groupShortWords,
	splitHeadline,
	splitStop,
	type WordGroup,
} from "./hero/headline";
import { useHeroScroll } from "./hero/useHeroScroll";
import { SmartLink } from "./links";
import { StackTrace } from "./StackTrace";

const FALLBACK_PORTRAIT = "/images/sohel-linkedin-400.webp";
const WORD_START_MS = 60;
const WORD_STEP_MS = 22;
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
	const join = (groups: WordGroup[], offset: number) =>
		groups.flatMap((group, groupIndex) => [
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
			<span className="hero-lead">{join(groupShortWords(lead), 0)}</span>
			{accent.length > 0 ? (
				<>
					{" "}
					<span className="hero-accent">{join(groupLastPair(accent), lead.length)}</span>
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
			className="relative -mr-[max(var(--page-gutter),env(safe-area-inset-right))] -ml-[max(var(--page-gutter),env(safe-area-inset-left))] min-w-0 overflow-x-clip pr-[max(var(--page-gutter),env(safe-area-inset-right))] pl-[max(var(--page-gutter),env(safe-area-inset-left))] pt-[min(clamp(16px,2vw,32px),2.8svh)] pb-[calc(var(--section-space)/2)]"
		>
			<div className="hero-copy grid min-w-0 gap-[min(clamp(28px,2.6vw,36px),3.4svh)] max-sm:gap-7">
				<div
					className="hero-fade flex min-w-0 flex-wrap items-center justify-between gap-x-8 gap-y-4"
					style={delay(0)}
				>
					<div className="flex min-w-0 items-center gap-4">
						<span className="relative block size-12 shrink-0 rounded-full p-[3px] shadow-[0_0_0_1px_var(--theme-line),0_10px_24px_-8px_var(--theme-shadow-strong)]">
							<PortfolioImage
								src={portraitSrc ?? FALLBACK_PORTRAIT}
								alt={portraitAlt}
								width={112}
								height={112}
								loading="eager"
								fetchPriority="high"
								sizes="48px"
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
						<p className="m-0 flex min-w-0 items-start gap-2.5 text-[15px] text-ink-soft">
							{availability ? <StatusDot className="mt-[calc((1lh-0.5rem)/2)]" /> : null}
							<span className="min-w-0">
								{[availability, location ? `Remote from ${location}` : ""]
									.filter(Boolean)
									.join(" · ")}
							</span>
						</p>
					) : null}
				</div>
				<h1
					id="hero-title"
					className="m-0 min-w-0 text-display text-[clamp(min(2.6rem,11.4vw),11.4vw,4.5rem)] sm:text-[clamp(3rem,min(6.6vw,16svh-55px),5.75rem)]"
				>
					<Headline title={hero.title} />
				</h1>
			</div>

			<div
				data-slot="home-hero-stage"
				className="mt-[min(clamp(32px,3vw,44px),4.4svh)] grid max-sm:mt-9 min-w-0 gap-x-[clamp(32px,5vw,72px)] gap-y-16 min-[1180px]:grid-cols-[minmax(0,4.5fr)_minmax(0,8.2fr)]"
			>
				<div className="hero-copy min-w-0">
					<p
						className="hero-fade m-0 max-w-[42ch] text-lead text-ink-soft"
						style={delay(afterTitle + 80)}
					>
						{hero.intro}
					</p>

					{actions.length > 0 ? (
						<div
							className="hero-fade mt-9 flex min-w-0 flex-wrap items-center gap-2 max-sm:grid max-sm:grid-cols-2"
							style={delay(afterTitle + 180)}
						>
							{actions.map((action, index) => {
								const link = (
									<SmartLink
										link={action}
										className={cn(
											buttonVariants({ variant: index === 0 ? "ink" : "outline", size: "default" }),
											"gap-2.5 max-sm:w-full",
										)}
									/>
								);
								return index === 0 ? (
									<Magnetic
										key={`${action.href}-${action.label}`}
										className="max-sm:col-span-2 max-sm:w-full"
									>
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
									className="pressable group/resume inline-flex min-h-11 items-center gap-1.5 rounded-full px-2 text-[15px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring font-medium text-ink-soft no-underline hover:text-foreground max-sm:justify-center"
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

				<div className="hero-side w-full min-w-0">
					<StackTrace />
				</div>
			</div>
		</section>
	);
}
