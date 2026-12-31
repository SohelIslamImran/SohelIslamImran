import { useLayoutEffect, useRef } from "react";
import { prefersReducedMotion } from "./motion";
import type { ProjectCategory, ProjectContent } from "../types/content";
import { cn } from "../lib/utils";
import { FilterStrip } from "./FilterStrip";
import { ProjectCard } from "./ProjectCard";
import { Button } from "./ui/button";
import { EmptyState } from "./ui/portfolio";
import {
	linkableProjects,
	workGroupDescriptions,
	workGroupLabels,
	workGroups,
	type WorkGroup,
} from "./work/project-utils";

export { workGroups, type WorkGroup } from "./work/project-utils";

const sections: { category: ProjectCategory; layout: "feature" | "lab" }[] = [
	{ category: "product", layout: "feature" },
	{ category: "open-source", layout: "feature" },
	{ category: "experiment", layout: "lab" },
];

function WorkSection({
	category,
	layout,
	items,
	group,
}: {
	category: ProjectCategory;
	layout: "feature" | "lab";
	items: ProjectContent[];
	group: WorkGroup;
}) {
	const titleId = `work-${category}`;
	return (
		<section aria-labelledby={titleId} className="min-w-0">
			<header className="mb-6 break-after-avoid flex min-w-0 flex-wrap items-end justify-between gap-x-6 gap-y-2 border-t border-line pt-6 md:mb-8">
				<div className="min-w-0">
					<h2 id={titleId} className="m-0 text-headline">
						{workGroupLabels[category]}
					</h2>
					<p className="m-0 mt-1.5 text-[17px] leading-snug text-ink-soft">
						{workGroupDescriptions[category]}
					</p>
				</div>
			</header>
			{layout === "lab" ? (
				<ul className="m-0 grid min-w-0 list-none gap-4 p-0 sm:grid-cols-2 sm:gap-5">
					{items.map((project) => (
						<li key={project.id} className="min-w-0">
							<ProjectCard fromGroup={group} project={project} variant="compact" />
						</li>
					))}
				</ul>
			) : (
				<ul className="m-0 grid min-w-0 list-none gap-4 p-0 md:grid-cols-2 md:gap-5">
					{items.map((project, position) => {
						const wide = items.length % 2 === 1 && position === 0;
						return (
							<li key={project.id} className={cn("min-w-0", wide && "md:col-span-2")}>
								<ProjectCard
									fromGroup={group}
									project={project}
									variant={wide ? "split" : "feature"}
								/>
							</li>
						);
					})}
				</ul>
			)}
		</section>
	);
}

function EmptyWork({ showAll }: { showAll?: () => void }) {
	return (
		<EmptyState
			title={showAll ? "No projects in this view yet." : "Projects are on their way."}
			description={
				showAll
					? "Try another group to see more of my work."
					: "Case studies will appear here once they are published."
			}
		>
			{showAll ? (
				<Button type="button" size="lg" onClick={showAll}>
					Show all work
				</Button>
			) : null}
		</EmptyState>
	);
}

export function WorkIndex({
	projects,
	group,
	onGroupChange,
}: {
	projects: ProjectContent[];
	group: WorkGroup;
	onGroupChange: (group: WorkGroup) => void;
}) {
	const listed = linkableProjects(projects);
	const visible = sections
		.filter((section) => group === "all" || section.category === group)
		.map((section) => ({
			...section,
			items: listed.filter((project) => project.category === section.category),
		}))
		.filter((section) => section.items.length > 0);
	const total = visible.reduce((count, section) => count + section.items.length, 0);

	const listRef = useRef<HTMLDivElement>(null);
	const shown = useRef(group);
	useLayoutEffect(() => {
		if (shown.current === group) return;
		shown.current = group;
		if (prefersReducedMotion()) return;
		listRef.current?.animate(
			[
				{ opacity: 0.2, translate: "0 24px" },
				{ opacity: 1, translate: "0 0" },
			],
			{ duration: 280, easing: "cubic-bezier(0.22, 1, 0.36, 1)" },
		);
	}, [group]);

	const labels = Object.fromEntries(
		workGroups.map((option) => [option, workGroupLabels[option]]),
	) as Record<WorkGroup, string>;

	return (
		<div className="min-w-0">
			<div
				data-needs-script=""
				className="mb-[clamp(40px,5vw,64px)] grid min-w-0 gap-x-10 gap-y-5 xl:grid-cols-[minmax(0,560px)_minmax(0,1fr)] xl:items-end"
			>
				<FilterStrip
					className="w-full min-w-0 max-w-[560px]"
					labelId="work-filter-label"
					hintId="work-filter-hint"
					label="Filter by project type"
					options={workGroups}
					labels={labels}
					value={group}
					onChange={onGroupChange}
					resultsId="work-results"
				/>
				<div className="grid min-w-0 gap-1.5 px-1 xl:justify-items-end xl:pb-3 xl:text-right">
					<p className="m-0 max-w-[46ch] text-[17px] leading-snug text-ink-soft">
						{group === "all"
							? workGroupDescriptions.all
							: `Showing ${total} of ${listed.length} projects.`}
					</p>
				</div>
			</div>
			<p className="sr-only" role="status" aria-live="polite">
				Showing {total} {total === 1 ? "project" : "projects"} in {workGroupLabels[group]}.
			</p>
			<div id="work-results" ref={listRef} className="grid min-w-0 gap-[clamp(64px,9vw,120px)]">
				{visible.length > 0 ? (
					visible.map((section) => (
						<WorkSection
							key={section.category}
							category={section.category}
							layout={section.layout}
							items={section.items}
							group={group}
						/>
					))
				) : (
					<EmptyWork showAll={group === "all" ? undefined : () => onGroupChange("all")} />
				)}
			</div>
		</div>
	);
}
