import { Fragment, type ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import type { ProjectContent } from "../types/content";
import { formatRange } from "../lib/content-dates";
import { cn } from "../lib/utils";
import { ArrowRightIcon, ExternalIcon } from "./chrome/icons";
import { SpotlightCard } from "./motion";
import { buttonVariants } from "./ui/button";
import { StatusBadge } from "./ui/portfolio";
import { ProjectPoster } from "./work/ProjectPoster";
import { primeWorkTransition } from "./work/view-transition";
import {
	projectLinkName,
	projectLinks,
	projectSlug,
	statusTone,
	type ProjectLink,
	type WorkGroup,
} from "./work/project-utils";

export type ProjectCardVariant = "feature" | "split" | "compact";

export function ProjectExternalLinks({
	project,
	links = projectLinks(project),
	className,
	size = "card",
}: {
	project: ProjectContent;
	links?: ProjectLink[];
	className?: string;
	size?: "card" | "page";
}) {
	if (links.length === 0) return null;
	return (
		<ul className={cn("relative z-3 m-0 flex min-w-0 list-none flex-wrap gap-2 p-0", className)}>
			{links.map((link, index) => (
				<li key={link.href} className="min-w-0">
					<a
						href={link.href}
						target={link.external ? "_blank" : undefined}
						rel={link.external ? "noopener noreferrer" : undefined}
						aria-label={projectLinkName(link, project.title)}
						className={cn(
							size === "page"
								? buttonVariants({ variant: index === 0 ? "default" : "outline" })
								: cn(
										buttonVariants({ variant: "outline", size: "default" }),
										"gap-1.5 px-4 text-[14px] pointer-fine:min-h-9 pointer-fine:px-3.5 pointer-fine:text-[13px]",
									),
							"no-underline",
						)}
					>
						<span>{link.label}</span>
						<ExternalIcon aria-hidden="true" className="size-3.5 opacity-70" />
					</a>
				</li>
			))}
		</ul>
	);
}

export function BreakableTitle({ title }: { title: string }) {
	return title.split(/(?=\.\S)/u).map((part, index) => (
		<Fragment key={index}>
			{index > 0 ? <wbr /> : null}
			{part}
		</Fragment>
	));
}

export function ProjectStatus({ status, className }: { status: string; className?: string }) {
	const text = status.trim();
	if (!text) return null;
	const tone = statusTone(text) === "success" ? "success" : "neutral";
	return (
		<StatusBadge tone={tone} className={cn("shrink-0", className)}>
			{tone !== "neutral" ? (
				<span aria-hidden="true" className="size-1.5 rounded-full bg-current opacity-80" />
			) : null}
			{text}
		</StatusBadge>
	);
}

export function ProjectCard({
	project,
	variant = "feature",
	headingLevel = 3,
	reverse = false,
	fromGroup,
	className,
	children,
}: {
	project: ProjectContent;
	variant?: ProjectCardVariant;
	headingLevel?: 2 | 3 | 4;
	reverse?: boolean;
	fromGroup?: WorkGroup;
	className?: string;
	children?: ReactNode;
}) {
	const Heading = `h${headingLevel}` as "h3";
	const title = project.title.trim() || "Untitled project";
	const slug = projectSlug(project);
	const summary = project.summary.trim();
	const role = project.role.trim();
	const year = formatRange(project.year);
	const compact = variant === "compact";
	const split = variant === "split";

	return (
		<SpotlightCard
			as="article"
			variant="plain"
			data-slot="project-card"
			data-wisp-target={`project:${slug}`}
			data-perch=""
			data-variant={variant}
			data-hue={split ? project.id : undefined}
			data-field={split ? "" : undefined}
			data-poster-host=""
			className={cn(
				"group/card relative flex h-full min-w-0 flex-col transition-[box-shadow,border-color,translate,scale] duration-(--motion-surface) ease-trace",
				"has-[[data-card-link]:active]:scale-[0.99] has-[[data-card-link]:active]:duration-(--motion-quick)",
				split ? "overflow-clip rounded-tile" : "rounded-tile",
				"has-[[data-card-link]:focus-visible]:outline-2 has-[[data-card-link]:focus-visible]:outline-offset-4 has-[[data-card-link]:focus-visible]:outline-ring",
				compact &&
					"max-sm:grid max-sm:grid-cols-[116px_minmax(0,1fr)] max-sm:items-start max-sm:gap-4 max-sm:border-t max-sm:border-line max-sm:rounded-none max-sm:pt-4",
				split && "lg:grid lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]",
				split &&
					reverse &&
					"lg:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)] lg:[&>[data-slot=project-poster]]:order-2",
				className,
			)}
		>
			<ProjectPoster
				project={project}
				transition
				size={split ? "feature" : compact ? "compact" : "feature"}
				className={cn(
					"shrink-0",
					split ? "lg:aspect-auto lg:h-full lg:min-h-[min(560px,64svh)]" : "rounded-tile",
				)}
			/>
			<div
				className={cn(
					"flex min-w-0 flex-1 flex-col",
					compact
						? "gap-3 px-1 pt-5 pb-3 max-sm:gap-2 max-sm:p-0"
						: split
							? "gap-5 px-6 pt-2 pb-7 sm:px-9 sm:pb-9 lg:justify-between lg:px-10 lg:py-10"
							: "gap-4 px-1 pt-6 pb-3",
				)}
			>
				<ProjectStatus status={project.status} className="self-start" />
				<div className="grid min-w-0 gap-2">
					<Heading
						className={cn(
							"m-0 min-w-0 text-balance wrap-anywhere",
							compact
								? "text-[1.25rem] leading-[1.2] font-semibold tracking-[-0.02em]"
								: split
									? "text-[clamp(2.25rem,4.6vw,4rem)] leading-[0.96] font-[540] tracking-[-0.04em]"
									: "text-headline",
						)}
					>
						<BreakableTitle title={title} />
					</Heading>
					{summary ? (
						<p
							className={cn(
								"m-0 min-w-0 max-w-[58ch] text-ink-soft wrap-anywhere",
								compact
									? "text-[15px] leading-[1.5] max-sm:line-clamp-3"
									: "text-small sm:text-[17px] sm:leading-[1.5]",
								split && "lg:text-lead",
							)}
						>
							{summary}
						</p>
					) : null}
					{role || year ? (
						<p
							className={cn(
								"m-0 mt-1 min-w-0 text-[15px] text-ink-soft wrap-anywhere",
								compact && "max-sm:hidden",
							)}
						>
							{role ? (
								<span className="inline-block max-w-full">
									{role}
									{year ? <span aria-hidden="true">{"\u00a0·"}</span> : null}
								</span>
							) : null}{" "}
							{year ? <span className="inline-block max-w-full">{year}</span> : null}
						</p>
					) : null}
					{children ? <div className="mt-3 min-w-0">{children}</div> : null}
				</div>
				<div
					className={cn(
						"flex min-w-0 flex-wrap items-center justify-between gap-x-4 gap-y-3",
						compact ? "mt-auto pt-1" : "pt-2",
					)}
				>
					{slug ? (
						<Link
							to="/work/$slug"
							params={{ slug }}
							state={fromGroup === undefined ? undefined : { workGroup: fromGroup }}
							data-card-link=""
							viewTransition
							onClick={primeWorkTransition}
							className="outline-hidden inline-flex min-h-11 items-center gap-1.5 rounded-sm text-[15px] font-medium text-primary-text no-underline after:absolute after:inset-0 after:z-1 after:rounded-card after:content-[''] pointer-fine:min-h-9"
						>
							View project
							<span className="sr-only">, {title}</span>
							<ArrowRightIcon
								aria-hidden="true"
								className="size-4 transition-transform duration-(--motion-surface) ease-trace motion-safe:group-hover/card:translate-x-1"
							/>
						</Link>
					) : null}
					<ProjectExternalLinks
						project={project}
						className={compact ? "max-sm:hidden" : undefined}
					/>
				</div>
			</div>
		</SpotlightCard>
	);
}
