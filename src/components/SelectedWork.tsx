import { useEffect, useRef, type CSSProperties } from "react";
import { Link } from "@tanstack/react-router";
import type { ProjectContent } from "../types/content";
import { cn, pluralize } from "../lib/utils";
import { ArrowRightIcon } from "./chrome/icons";
import { ProjectCard } from "./ProjectCard";
import { buttonVariants } from "./ui/button";
import { CopyButton } from "./motion";
import { DatedLabel, EmptyState, Section, SectionHeading } from "./ui/portfolio";
import { linkableProjects, projectMetrics } from "./work/project-utils";

const INSTALL_COMMANDS: Readonly<Record<string, string>> = {
	"expo-in-app-updates": "npx expo install expo-in-app-updates",
};

const PHONE_ARTWORK = new Set(["expo-in-app-updates"]);

function leadWithInterface(picks: ProjectContent[]): ProjectContent[] {
	const index = picks.findIndex((project) => !PHONE_ARTWORK.has(project.id));
	if (index <= 0) return picks;
	return [picks[index], ...picks.slice(0, index), ...picks.slice(index + 1)];
}

const DECK_QUERY = "(min-width: 1024px) and (min-height: 760px)";

function useDeckDepth(listRef: React.RefObject<HTMLOListElement | null>) {
	useEffect(() => {
		const list = listRef.current;
		if (!list || typeof IntersectionObserver === "undefined") return;
		const deck = window.matchMedia(DECK_QUERY);
		const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
		const cards = Array.from(list.querySelectorAll<HTMLElement>("[data-deck-card]"));
		let frame = 0;
		let visible = false;

		const reset = () => cards.forEach((card) => card.style.removeProperty("--cover"));
		const measure = () => {
			frame = 0;
			const tops = cards.map((card) => card.getBoundingClientRect().top);
			const heights = cards.map((card) => card.offsetHeight);
			cards.slice(0, -1).forEach((card, index) => {
				const height = heights[index];
				const cover = height
					? Math.min(1, Math.max(0, 1 - (tops[index + 1] - tops[index]) / height))
					: 0;
				card.style.setProperty("--cover", cover.toFixed(3));
			});
		};
		const onScroll = () => {
			if (visible && deck.matches && !reduce.matches && !frame) {
				frame = requestAnimationFrame(measure);
			}
		};
		const onPreferenceChange = () => {
			cancelAnimationFrame(frame);
			frame = 0;
			reset();
			onScroll();
		};
		const observer = new IntersectionObserver(([entry]) => {
			visible = entry?.isIntersecting ?? false;
			if (visible) onScroll();
		});
		observer.observe(list);
		window.addEventListener("scroll", onScroll, { passive: true });
		window.addEventListener("resize", onScroll);
		deck.addEventListener("change", onPreferenceChange);
		reduce.addEventListener("change", onPreferenceChange);
		return () => {
			observer.disconnect();
			cancelAnimationFrame(frame);
			window.removeEventListener("scroll", onScroll);
			window.removeEventListener("resize", onScroll);
			deck.removeEventListener("change", onPreferenceChange);
			reduce.removeEventListener("change", onPreferenceChange);
			reset();
		};
	}, [listRef]);
}

function Downloads({ project }: { project: ProjectContent }) {
	const metric = projectMetrics(project).find(({ label }) => /\bdownloads\b/iu.test(label));
	if (!metric) return null;
	return (
		<p className="m-0 text-[15px] text-ink-soft">
			<strong className="font-semibold text-foreground tabular-nums">{metric.value}</strong>{" "}
			<DatedLabel label={metric.label} />
		</p>
	);
}

function InstallLine({ command }: { command: string }) {
	return (
		<div className="relative z-3 flex min-w-0 items-center gap-2 rounded-inner bg-ink/8 py-1 pr-1 pl-4">
			<code className="min-w-0 flex-1 py-2 text-[13px] leading-[1.45] text-foreground wrap-anywhere">
				{command}
			</code>
			<CopyButton
				value={command}
				label={null}
				aria-label="Copy install command"
				announcement="Install command copied."
				variant="ghost"
				size="icon"
				className="shrink-0"
			/>
		</div>
	);
}

export function SelectedWork({
	projects,
	className,
}: {
	projects: ProjectContent[];
	className?: string;
}) {
	const visible = linkableProjects(projects);
	const picks = leadWithInterface(
		[...visible]
			.sort((a, b) => Number(b.featured === true) - Number(a.featured === true))
			.slice(0, 3),
	);
	const listRef = useRef<HTMLOListElement>(null);
	useDeckDepth(listRef);

	return (
		<Section id="work" aria-labelledby="selected-work-title" className={className}>
			<SectionHeading
				id="selected-work-title"
				title="Selected work."
				description="A platform I lead, a module other teams install, and an app I'm making for myself."
				actions={
					visible.length > 0 ? (
						<Link
							to="/work"
							search={{ group: "all" }}
							className={cn(buttonVariants({ variant: "outline" }), "no-underline")}
						>
							All work
							<span className="sr-only">, {pluralize(visible.length, "project")}</span>
							<ArrowRightIcon aria-hidden="true" className="size-4" />
						</Link>
					) : null
				}
			/>
			{picks.length > 0 ? (
				<ol
					ref={listRef}
					data-work-deck=""
					aria-label="Selected projects"
					className="m-0 grid min-w-0 list-none gap-5 p-0 md:gap-6 motion-safe:[@media(min-width:1024px)_and_(min-height:760px)]:gap-[14vh]"
				>
					{picks.map((project, index) => (
						<li
							key={project.id}
							data-deck-card=""
							className={cn(
								"relative min-w-0 origin-top motion-safe:[@media(min-width:1024px)_and_(min-height:760px)]:sticky motion-safe:[@media(min-width:1024px)_and_(min-height:760px)]:top-(--deck-top)",
								"motion-safe:[scale:calc(1-var(--cover,0)*0.06)] has-[:focus-visible]:z-5 has-[:focus-visible]:scale-none",
								"after:pointer-events-none after:absolute after:inset-0 after:z-4 after:rounded-tile after:bg-paper after:opacity-[calc(var(--cover,0)*0.45)] after:content-[''] has-[:focus-visible]:after:opacity-0",
							)}
							style={
								{
									"--deck-top": `calc(var(--dock-space-top) + 28px + ${index * 18}px)`,
								} as CSSProperties
							}
						>
							<ProjectCard
								project={project}
								variant="split"
								reverse={index % 2 === 1}
								headingLevel={3}
							>
								{INSTALL_COMMANDS[project.id] ? (
									<div className="grid min-w-0 gap-4">
										<Downloads project={project} />
										<InstallLine command={INSTALL_COMMANDS[project.id]!} />
									</div>
								) : null}
							</ProjectCard>
						</li>
					))}
				</ol>
			) : (
				<EmptyState
					level={3}
					title="Selected work is being updated."
					description="Projects will appear here once their public details are ready."
				/>
			)}
		</Section>
	);
}
