import type { ReactNode } from "react";
import { Link, createFileRoute, notFound, useLocation } from "@tanstack/react-router";
import { absolute, jsonLd, mediaSocialImage, pageHead } from "../lib/seo";
import { formatRange } from "../lib/content-dates";
import { cn } from "../lib/utils";
import {
	EMPTY_PORTFOLIO_CONTENT,
	type PortfolioContent,
	type ProjectContent,
} from "../types/content";
import { BreakableTitle, ProjectExternalLinks } from "../components/ProjectCard";
import { ArrowRightIcon } from "../components/chrome/icons";
import { FigureReveal, Reveal, useHydrated } from "../components/motion";
import { DatedLabel, PageShell, TagList } from "../components/ui/portfolio";
import { projectAnatomy } from "../components/work/anatomy";
import { LayerStrip } from "../components/work/LayerStrip";
import { ProjectPoster } from "../components/work/ProjectPoster";
import { ProjectPreviewLink } from "../components/work/ProjectPreviewLink";
import { InviteTrace } from "../components/work/InviteTrace";
import { TicketJourney } from "../components/work/TicketJourney";
import { ZakatCheck } from "../components/work/ZakatCheck";
import { GhostReplay } from "../components/work/GhostReplay";
import { HighlightList, StackAnatomy } from "../components/work/StackAnatomy";
import { updateFlowModel } from "../components/work/UpdateFlow";
import { UpdateDemo } from "../components/work/UpdateDemo";
import { DownloadGrowth } from "../components/work/DownloadGrowth";
import { downloadYears } from "../components/work/downloads";
import { ScreenTour } from "../components/work/ScreenTour";
import { projectScreens } from "../components/work/screens";
import { SessionSteps } from "../components/work/SessionSteps";
import { DecisionBlock, StandInQuote } from "../components/work/DecisionBlock";
import { projectDecision, standInQuote } from "../components/work/decisions";
import { caseMoments, type CaseDemo, type CaseMoment } from "../components/work/case-moments";
import { readWorkOrigin } from "../components/work/work-origin";
import { primeWorkTransition } from "../components/work/view-transition";
import {
	adjacentProjects,
	categoryLabels,
	findProjectBySlug,
	nonEmpty,
	projectLinks,
	projectMetrics,
	projectSlug,
	workGroupLabels,
	type WorkGroup,
} from "../components/work/project-utils";

export const Route = createFileRoute("/work_/$slug")({
	loader: async ({ context, params }) => {
		const content = await context.publishedContent.read();
		if (!findProjectBySlug(content.projects, params.slug)) throw notFound();
		return content;
	},
	head: ({ loaderData, params }) => {
		const c = loaderData ?? EMPTY_PORTFOLIO_CONTENT;
		const name = c.identity.name.trim() || "Sohel Islam Imran";
		const project = findProjectBySlug(c.projects, params.slug);
		if (!project) {
			return {
				meta: [{ title: `Project not found · ${name}` }, { name: "robots", content: "noindex" }],
			};
		}
		const title = project.title.trim();
		const path = `/work/${encodeURIComponent(projectSlug(project))}`;
		const description =
			project.summary.trim() ||
			`${title}, a ${categoryLabels[project.category].toLowerCase()} by ${name}.`;
		const cover = mediaSocialImage(project.cover);
		const image = cover ?? "/images/social-work.png";
		const repository = project.repository?.trim();
		const site = project.href?.trim();
		const year = project.year.trim().match(/^\d{4}/u)?.[0];
		return pageHead(c, {
			title: `${title} · ${name}`,
			crumb: title,
			description,
			path,
			image,
			parents: [{ name: "Work", path: "/work" }],
			structuredData: [
				{
					...jsonLd(repository ? "SoftwareSourceCode" : "CreativeWork", title, path),
					description,
					genre: categoryLabels[project.category],
					keywords: nonEmpty(project.tags).join(", ") || undefined,
					...(cover ? { image: absolute(cover.href) } : undefined),
					...(year ? { dateCreated: year } : undefined),
					...(repository ? { codeRepository: repository } : undefined),
					...(site && /^https?:\/\//i.test(site) ? { sameAs: [site] } : undefined),
				},
			],
		});
	},
	component: ProjectPage,
});

function ProjectPage() {
	const content = Route.useLoaderData();
	const { slug } = Route.useParams();
	const project = findProjectBySlug(content.projects, slug);
	if (!project) return null;
	return (
		<ProjectDetail
			key={projectSlug(project)}
			project={project}
			projects={content.projects}
			testimonials={content.testimonials}
		/>
	);
}

interface CaseBlock {
	id: CaseMoment;
	title: string;
	lead?: string;
	body: ReactNode;
}

const DEMO_BLOCKS: Record<CaseDemo, (project: ProjectContent) => Omit<CaseBlock, "id"> | null> = {
	"how-it-works": (project) => {
		const flow = updateFlowModel(project);
		if (!flow) return null;
		return {
			title: "One API, two platforms",
			lead: flow.lead,
			body: <UpdateDemo model={flow} />,
		};
	},
	invite: () => ({
		title: "One invite, checked all the way down",
		lead: "A button in the browser never decides who gets in. Press Invite to see what the server checks, in order, before it says yes.",
		body: <InviteTrace />,
	}),
	ticket: () => ({
		title: "One ticket, five services",
		lead: "What sits behind buying a ticket in the app. Move it along to see who does the work.",
		body: <TicketJourney />,
	}),
	zakat: () => ({
		title: "Zakat from what you hold",
		lead: "Add or remove something you hold, and watch it cross the line.",
		body: <ZakatCheck />,
	}),
	"try-it": (project) => ({
		title: "Try it here",
		lead: "A small replay in the browser. Type the command or press Replay.",
		body: (
			<div className="grid min-w-0 gap-8">
				<GhostReplay />
				<HighlightList highlights={nonEmpty(project.highlights)} />
			</div>
		),
	}),
};

const COUNT_WORDS = ["None", "One", "Two", "Three", "Four", "Five"] as const;

function anatomyBlock(project: ProjectContent): CaseBlock {
	const anatomy = projectAnatomy(project);
	const { layers, touchedCount } = anatomy;
	if (nonEmpty(project.highlights).length > 0) {
		return {
			id: "anatomy",
			title: "What I built",
			body: (
				<div className="grid min-w-0 gap-6">
					<LayerStrip project={project} />
					<HighlightList highlights={nonEmpty(project.highlights)} anatomy={anatomy} />
				</div>
			),
		};
	}
	return {
		id: "anatomy",
		title: "Which layers I worked on",
		lead:
			touchedCount === layers.length
				? "All six, from the interface people use down to how changes ship."
				: `${COUNT_WORDS[touchedCount] ?? touchedCount} of the six layers ${touchedCount === 1 ? "shows" : "show"} up in this project.`,
		body: <StackAnatomy project={project} />,
	};
}

function caseBlocks(project: ProjectContent): CaseBlock[] {
	const blocks = caseMoments(project).flatMap((moment): CaseBlock[] => {
		if (moment === "anatomy") return [anatomyBlock(project)];
		const block = DEMO_BLOCKS[moment](project);
		return block ? [{ id: moment, ...block }] : [];
	});
	return blocks.length > 0 ? blocks : [anatomyBlock(project)];
}

function ProjectFacts({
	project,
	metric: loneMetric,
	tags,
	links,
}: {
	project: ProjectContent;
	metric?: ReturnType<typeof projectMetrics>[number];
	tags: string[];
	links: ReturnType<typeof projectLinks>;
}) {
	return (
		<div className="grid min-w-0 gap-6 border-t border-line pt-5">
			{loneMetric ? (
				<dl className="m-0">
					<dt className="text-caption text-muted-foreground">
						<DatedLabel label={loneMetric.label} href={loneMetric.href} />
					</dt>
					<dd className="m-0 text-[17px] leading-snug font-medium text-foreground">
						{loneMetric.value}
					</dd>
				</dl>
			) : null}
			{tags.length > 0 ? (
				<div className="grid min-w-0 gap-2.5">
					<h3 className="m-0 text-caption font-normal text-muted-foreground">Built with</h3>
					<TagList items={tags} />
				</div>
			) : null}
			{links.length > 0 ? (
				<div data-wisp-target="project-links">
					<ProjectExternalLinks project={project} links={links} size="page" />
				</div>
			) : null}
		</div>
	);
}

interface DetailBlock {
	id: string;
	title: string;
	lead?: string;
	band?: boolean;
	body: ReactNode;
}

function detailBlocks(
	project: ProjectContent,
	metrics: ReturnType<typeof projectMetrics>,
	testimonials: PortfolioContent["testimonials"],
): DetailBlock[] {
	const blocks: DetailBlock[] = caseBlocks(project).map((block) => ({
		...block,
		band: block.id !== "anatomy",
	}));
	const decision = projectDecision(project.id);
	if (decision) {
		blocks.splice(blocks[0]?.band ? 1 : 0, 0, {
			id: "decision",
			title: "A decision I made",
			body: <DecisionBlock decision={decision} />,
		});
	}
	const screens = projectScreens(project.id);
	if (screens) {
		blocks.unshift({
			id: "screens",
			title: screens.title,
			lead: screens.lead,
			band: true,
			body: <ScreenTour title={screens.title} set={screens} />,
		});
	}
	if (project.id === "kuno") {
		blocks.unshift({
			id: "session",
			title: "What a Kuno session is",
			lead: "Five steps, as Kuno describes them on its own site, and what I built around each.",
			body: <SessionSteps />,
		});
	}
	const word = testimonials.find((item) => item.role.includes(project.title.trim()));
	if (word) {
		blocks.push({
			id: "client",
			title: "From the client",
			body: <ClientWord word={word} />,
		});
	}
	const placeholder = standInQuote(project.id);
	if (placeholder) {
		blocks.push({
			id: "stand-in",
			title: "From my team",
			body: <StandInQuote quote={placeholder} />,
		});
	}
	const years = downloadYears(project.id);
	if (years) {
		blocks.push({
			id: "growth",
			title: "It took off in 2026",
			lead: "npm downloads of the package each year. npm counts every install, including automated builds.",
			body: <DownloadGrowth years={years} />,
		});
	}
	if (metrics.length > 0) {
		blocks.push({
			id: "numbers",
			title: "Who uses it",
			body: (
				<dl className="m-0 grid gap-0">
					{metrics.map((metric) => (
						<div
							key={metric.label}
							className="flex min-w-0 flex-wrap items-baseline gap-x-3 gap-y-1 border-t border-line py-4 last:border-b"
						>
							<dt className="order-2 text-[15px] text-ink-soft">
								<DatedLabel label={metric.label} href={metric.href} />
							</dt>
							<dd className="order-1 m-0 text-headline text-foreground">
								<FigureReveal value={metric.value} />
							</dd>
						</div>
					))}
				</dl>
			),
		});
	}
	return blocks;
}

function ProjectDetail({
	project,
	projects,
	testimonials,
}: {
	project: ProjectContent;
	projects: ProjectContent[];
	testimonials: PortfolioContent["testimonials"];
}) {
	const hydrated = useHydrated();
	const state = useLocation({ select: (location) => location.state });
	const origin = hydrated ? readWorkOrigin(state) : "all";
	const originLabel = workGroupLabels[origin];
	const title = project.title.trim();
	const summary = project.summary.trim();
	const description = project.description
		.split(/\n{2,}/)
		.map((paragraph) => paragraph.trim())
		.filter(Boolean);
	const charted = downloadYears(project.id) !== undefined;
	const allMetrics = projectMetrics(project).filter(
		(metric) => !charted || !metric.label.startsWith("npm downloads"),
	);
	const metrics = allMetrics.length > 1 ? allMetrics : [];
	const loneMetric = allMetrics.length === 1 ? allMetrics[0] : undefined;
	const tags = nonEmpty(project.tags);
	const links = projectLinks(project);
	const { previous, next } = adjacentProjects(projects, projectSlug(project), origin);
	const facts = [
		{ label: "My role", value: project.role.trim() },
		{ label: "Period", value: formatRange(project.year) },
	].filter((fact) => fact.value);
	const status = project.status.trim();
	const factsWithWork = caseMoments(project).includes("anatomy");
	const hasFacts = !factsWithWork && Boolean(loneMetric || tags.length || links.length);

	const blocks = detailBlocks(project, metrics, testimonials);

	return (
		<PageShell
			data-page="project"
			data-hue={project.id}
			aria-label={`${title} project`}
			spacing="compact"
		>
			<nav aria-label="Breadcrumb" className="mb-8 md:mb-10">
				<Link
					to="/work"
					search={{ group: origin }}
					className="pressable group/back -ml-3 inline-flex min-h-11 items-center gap-2 rounded-full px-3 text-small font-medium text-ink-soft no-underline hover:bg-ink/5 hover:text-foreground"
				>
					<ArrowRightIcon
						aria-hidden="true"
						className="size-4 rotate-180 transition-transform duration-(--motion-surface) ease-trace group-hover/back:-translate-x-0.5"
					/>
					{originLabel}
				</Link>
			</nav>

			<div
				data-vt-panel=""
				data-poster-host=""
				data-field=""
				data-hue={project.id}
				className="overflow-hidden rounded-tile"
			>
				<header
					data-wisp-target="project-title"
					className="grid min-w-0 items-end gap-x-12 gap-y-6 px-[clamp(24px,5vw,72px)] pt-[clamp(36px,5vw,72px)] lg:grid-cols-[minmax(0,1fr)_minmax(0,17rem)]"
				>
					<h1
						className={cn(
							"m-0 min-w-0 text-display wrap-break-word",
							"lg:col-span-2",
							title.length > 14 &&
								"text-[clamp(2.5rem,6.4vw,5.75rem)] leading-[0.98] font-[540] tracking-[-0.04em]",
						)}
					>
						<BreakableTitle title={title} />
					</h1>
					<div className="grid min-w-0 gap-5 lg:self-start">
						{summary ? (
							<p className="m-0 max-w-[36ch] text-lead text-ink-soft md:text-[1.5rem] md:leading-[1.35]">
								{summary}
							</p>
						) : null}
					</div>
					{facts.length > 0 || status ? (
						<dl
							data-wisp-target="project-facts"
							className="m-0 grid min-w-0 grid-cols-2 gap-x-6 gap-y-3 border-t border-ink/25 pt-4 lg:grid-cols-1"
						>
							{facts.map((fact) => (
								<div key={fact.label} className="min-w-0">
									<dt className="text-[14px] text-ink-soft">{fact.label}</dt>
									<dd className="m-0 text-[17px] leading-snug font-medium">{fact.value}</dd>
								</div>
							))}
							{status ? (
								<div className="min-w-0">
									<dt className="text-[14px] text-ink-soft">Status</dt>
									<dd className="m-0 text-[17px] leading-snug font-medium">{status}</dd>
								</div>
							) : null}
						</dl>
					) : null}
				</header>
				<div data-vt-hero="" data-wisp-target="project-poster">
					<ProjectPoster project={project} size="hero" depth="hero" priority />
				</div>
			</div>
			{blocks.some((block) => block.id === "anatomy") ? null : (
				<LayerStrip project={project} className="mt-4 px-1" />
			)}

			<div
				className={cn(
					"mt-[clamp(48px,6vw,88px)] grid min-w-0 gap-x-12 gap-y-10",
					hasFacts && "lg:grid-cols-[minmax(0,8fr)_minmax(0,4fr)]",
				)}
			>
				{description.length > 0 ? (
					<section
						aria-labelledby="project-overview"
						data-wisp-target="project-overview"
						className="grid min-w-0 content-start gap-5"
					>
						<h2 id="project-overview" className="sr-only">
							Overview
						</h2>
						{description.map((paragraph, index) => (
							<p
								key={paragraph}
								className={cn(
									"m-0",
									index === 0
										? "max-w-[34ch] text-[clamp(1.375rem,2.4vw,2rem)] leading-[1.28] font-[480] tracking-[-0.025em] text-foreground"
										: "max-w-prose text-body text-ink-soft",
								)}
							>
								{paragraph}
							</p>
						))}
					</section>
				) : null}
				{hasFacts ? (
					<aside
						aria-labelledby="project-facts-title"
						className="min-w-0 lg:sticky lg:top-[calc(var(--dock-space-top)+32px)] lg:self-start"
					>
						<h2 id="project-facts-title" className="sr-only">
							Project facts
						</h2>
						<ProjectFacts project={project} metric={loneMetric} tags={tags} links={links} />
					</aside>
				) : null}
			</div>

			{blocks.map((block) => (
				<Reveal
					as="section"
					key={block.id}
					aria-labelledby={`project-${block.id}`}
					data-wisp-target={`project-${block.id}`}
					data-band={block.band ? "" : undefined}
					className={cn(
						"mt-[clamp(56px,8vw,112px)] grid min-w-0 gap-x-12 gap-y-8",
						block.band
							? "gap-y-10 rounded-tile px-[clamp(20px,5vw,72px)] py-[clamp(36px,6vw,80px)]"
							: "lg:grid-cols-[minmax(0,4fr)_minmax(0,8fr)]",
					)}
				>
					<div
						className={cn(
							"grid min-w-0 content-start gap-x-12 gap-y-3",
							!block.band && "lg:sticky lg:top-[calc(var(--dock-space-top)+32px)] lg:self-start",
							block.band &&
								"lg:grid-cols-[minmax(0,7fr)_minmax(0,4fr)] lg:items-end lg:justify-between",
						)}
					>
						<h2 id={`project-${block.id}`} className="m-0 text-title text-balance">
							{block.title}
						</h2>
						{block.lead ? (
							<p className="m-0 max-w-[42ch] text-[16px] leading-[1.55] text-ink-soft">
								{block.lead}
							</p>
						) : null}
						{factsWithWork && block.id === "anatomy" ? (
							<div className="mt-3 max-w-[20rem]">
								<ProjectFacts project={project} metric={loneMetric} tags={tags} links={links} />
							</div>
						) : null}
					</div>
					<div className="min-w-0">{block.body}</div>
				</Reveal>
			))}

			<nav
				aria-label="Project navigation"
				data-wisp-target="project-next"
				className="mt-[clamp(56px,8vw,112px)] grid min-w-0 gap-4"
			>
				{next ? <NextProject project={next} origin={origin} /> : null}
				<div className="flex min-w-0 flex-wrap items-center justify-between gap-3">
					{previous && previous !== next ? (
						<ProjectPreviewLink
							project={previous}
							workGroup={origin}
							viewTransition
							className="pressable group/prev -ml-3 inline-flex min-h-11 min-w-0 items-center gap-2 rounded-full px-3 text-small text-ink-soft no-underline hover:bg-ink/5 hover:text-foreground"
						>
							<ArrowRightIcon
								aria-hidden="true"
								className="size-4 shrink-0 rotate-180 transition-transform duration-(--motion-surface) ease-trace group-hover/prev:-translate-x-0.5"
							/>
							<span className="text-muted-foreground">Previous</span>
							<span className="min-w-0 truncate font-medium text-foreground">
								{previous.title.trim()}
							</span>
						</ProjectPreviewLink>
					) : (
						<span />
					)}
					<Link
						to="/work"
						search={{ group: origin }}
						className="pressable -mr-3 inline-flex min-h-11 items-center rounded-full px-3 text-small font-medium text-primary-text no-underline hover:bg-ink/5"
					>
						{originLabel}
					</Link>
				</div>
			</nav>
		</PageShell>
	);
}

function ClientWord({ word }: { word: PortfolioContent["testimonials"][number] }) {
	return (
		<figure className="m-0 grid min-w-0 gap-5">
			<blockquote className="m-0 max-w-[22ch] text-title text-balance">“{word.quote}”</blockquote>
			<figcaption className="text-[16px] text-ink-soft">
				{word.author}, {word.role}
				{word.href ? (
					<>
						{" · "}
						<a
							href={word.href}
							className="text-inherit underline decoration-current/40 underline-offset-4 hover:text-foreground"
						>
							LinkedIn, {word.date}
						</a>
					</>
				) : null}
			</figcaption>
		</figure>
	);
}

function NextProject({ project, origin }: { project: ProjectContent; origin: WorkGroup }) {
	const title = project.title.trim();
	const summary = project.summary.trim();
	return (
		<Link
			to="/work/$slug"
			params={{ slug: projectSlug(project) }}
			state={{ workGroup: origin }}
			data-poster-host=""
			data-hue={project.id}
			data-field=""
			viewTransition
			onClick={primeWorkTransition}
			className={cn(
				"group/next relative grid min-w-0 overflow-hidden rounded-tile text-foreground no-underline",
				"transition-[box-shadow,translate,scale] duration-(--motion-surface) ease-trace active:scale-[.99] active:duration-(--motion-quick)",
				"md:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)] md:items-center",
			)}
		>
			<span className="grid min-w-0 gap-3 px-4 pt-5 pb-6 md:order-1 md:px-10 md:py-10">
				<span className="text-[15px] text-ink-soft">Next project</span>
				<span
					className={cn(
						"leading-[0.98] font-[540] tracking-[-0.04em] wrap-anywhere",
						title.length > 14
							? "text-[clamp(1.75rem,3.2vw,2.75rem)]"
							: "text-[clamp(2.25rem,4.6vw,4rem)]",
					)}
				>
					{title}
				</span>
				{summary ? (
					<span className="max-w-[44ch] text-small text-ink-soft sm:text-[17px] sm:leading-[1.5]">
						{summary}
					</span>
				) : null}
				<span className="mt-2 inline-flex items-center gap-1.5 text-[15px] font-medium text-primary-text">
					View project
					<ArrowRightIcon
						aria-hidden="true"
						className="size-4 transition-transform duration-(--motion-surface) ease-trace group-hover/next:translate-x-1"
					/>
				</span>
			</span>
			<ProjectPoster project={project} transition className="md:order-2" />
		</Link>
	);
}
