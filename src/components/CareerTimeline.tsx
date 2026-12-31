import { useEffect, useId, useRef, useState, type CSSProperties } from "react";
import { useScroll } from "motion/react";
import type { ExperienceContent } from "../types/content";
import { dateTimeFromPeriod, formatRange } from "../lib/content-dates";
import { careerSummary, groupExperienceByCompany } from "../lib/experience";
import { cn } from "../lib/utils";
import { CAREER_LAYERS, layersTouched } from "./home/career-layers";
import { RemoteMap, type RemoteMapTeam } from "./home/RemoteMap";
import { REMOTE_TEAMS } from "./home/remote-map";
import { SmoothDetails } from "./home/sections/SmoothDetails";
import { prefersReducedMotion } from "./motion/hooks";
import { TraceLine } from "./motion/TraceLine";
import {
	EmptyState,
	Section,
	SectionHeading,
	StatusBadge,
	StatusDot,
	TagList,
} from "./ui/portfolio";

interface CareerTimelineProps {
	experience: ExperienceContent[];
	title?: string;
	description?: string;
	className?: string;
}

function ChevronIcon({ className }: { className?: string }) {
	return (
		<svg viewBox="0 0 16 16" aria-hidden="true" focusable="false" className={className}>
			<path
				d="m4.5 6.25 3.5 3.5 3.5-3.5"
				fill="none"
				stroke="currentColor"
				strokeWidth="1.6"
				strokeLinecap="round"
				strokeLinejoin="round"
			/>
		</svg>
	);
}

function RoleLayers({ role }: { role: ExperienceContent }) {
	const touched = new Set(layersTouched(role));
	if (touched.size === 0) return null;
	return (
		<div className="mt-6 grid grid-cols-[92px_minmax(0,1fr)] items-center gap-x-3 border-t border-line pt-5">
			<svg
				aria-hidden="true"
				viewBox="0 0 92 126"
				className="career-layers h-[126px] w-[92px] overflow-visible"
			>
				{[...CAREER_LAYERS].reverse().map((layer, back) => {
					const index = CAREER_LAYERS.length - 1 - back;
					return (
						<path
							key={layer.id}
							data-on={touched.has(layer.id) ? "" : undefined}
							style={{ "--i": back } as CSSProperties}
							d={`M42 ${index * 20} L82 ${13 + index * 20} L42 ${26 + index * 20} L2 ${13 + index * 20} Z`}
						/>
					);
				})}
			</svg>
			<ul aria-label="Layers I worked on" className="m-0 grid list-none p-0 text-[14px] leading-5">
				{CAREER_LAYERS.map((layer) => {
					const on = touched.has(layer.id);
					return (
						<li
							key={layer.id}
							aria-hidden={on ? undefined : true}
							className={on ? "font-medium text-foreground" : "text-muted-foreground opacity-60"}
						>
							{layer.label}
						</li>
					);
				})}
			</ul>
		</div>
	);
}

function remoteTeams(groups: ReturnType<typeof groupExperienceByCompany>): RemoteMapTeam[] {
	return REMOTE_TEAMS.flatMap((team) => {
		const group = groups.find((item) => item.company.trim() === team.company);
		return group ? [{ ...team, period: formatRange(group.period) }] : [];
	});
}

export function CareerTimeline({
	experience,
	title = "Lead, once an intern.",
	description,
	className,
}: CareerTimelineProps) {
	const summary = description ?? careerSummary(experience, new Date());
	const titleId = useId();
	const accordion = useId();
	const railRef = useRef<HTMLDivElement>(null);
	const roleRefs = useRef(new Map<string, HTMLElement>());
	const groups = groupExperienceByCompany(experience);
	const teams = remoteTeams(groups);
	const roles = groups.flatMap((group) => group.roles);
	const currentId = (roles.find((role) => role.current) ?? roles[0])?.id;
	const [activeId, setActiveId] = useState(currentId);
	const pinnedId = useRef<string | null>(null);
	const pressedId = useRef<string | null>(null);
	const active = roles.find((role) => role.id === activeId) ?? roles[0];
	const { scrollYProgress } = useScroll({
		target: railRef,
		offset: ["start 72%", "end 60%"],
	});

	useEffect(() => {
		if (typeof IntersectionObserver === "undefined") return;
		const observer = new IntersectionObserver(
			(entries) => {
				for (const entry of entries) {
					if (!entry.isIntersecting) continue;
					const id = (entry.target as HTMLElement).dataset.roleId;
					if (id && !pinnedId.current) setActiveId(id);
				}
			},
			{ rootMargin: "-35% 0px -45% 0px" },
		);
		for (const element of roleRefs.current.values()) observer.observe(element);
		return () => observer.disconnect();
	}, [roles.length]);

	const openLatestRole = (company: string) => {
		const latest = groups.find((group) => group.company.trim() === company)?.roles[0];
		if (latest) setActiveId(latest.id);
		const details = latest && roleRefs.current.get(latest.id)?.querySelector("details");
		if (!details) return;
		const summary = details.querySelector("summary");
		if (!details.open) summary?.click();
		const beside = window.matchMedia("(min-width: 64rem)").matches;
		window.setTimeout(() => {
			summary?.scrollIntoView({
				block: beside ? "nearest" : "start",
				behavior: prefersReducedMotion() ? "instant" : "smooth",
			});
		}, 380);
	};

	return (
		<Section
			className={cn("min-w-0", className)}
			id="experience"
			tabIndex={-1}
			aria-labelledby={titleId}
		>
			<div className="grid min-w-0 gap-x-[clamp(40px,6vw,96px)] gap-y-16 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
				<div className="min-w-0">
					<div className="lg:sticky lg:top-[calc(var(--dock-space-top)+40px)]">
						<SectionHeading id={titleId} title={title} description={summary} className="lg:mb-0" />
						{teams.length > 0 ? (
							<RemoteMap
								teams={teams}
								current={active?.company.trim()}
								onSelect={openLatestRole}
								className="mt-12"
							/>
						) : null}
					</div>
				</div>

				{groups.length > 0 ? (
					<div ref={railRef} className="relative min-w-0">
						<TraceLine
							progress={scrollYProgress}
							className="absolute top-3 bottom-6 left-0 h-auto"
						/>
						<ol className="m-0 grid min-w-0 list-none gap-[clamp(40px,5vw,60px)] p-0">
							{groups.map((group) => (
								<li
									key={`${group.company}-${group.roles.map((role) => role.id).join("-")}`}
									className="relative min-w-0 pl-10 sm:pl-12"
								>
									<span
										aria-hidden="true"
										className={cn(
											"absolute top-[0.55rem] left-0 grid size-3 place-items-center rounded-full bg-paper shadow-[0_0_0_1.5px_var(--theme-line-strong)]",
											group.current &&
												"shadow-[0_0_0_1.5px_var(--theme-accent-line),0_0_0_6px_color-mix(in_srgb,var(--theme-accent)_12%,transparent)]",
										)}
									>
										<span
											className={cn(
												"size-1.5 rounded-full",
												group.current ? "bg-primary" : "bg-line-strong",
											)}
										/>
									</span>
									<div className="flex min-w-0 flex-wrap items-baseline gap-x-3 gap-y-1.5">
										<h3 className="m-0 text-headline wrap-anywhere">
											{group.company.trim() || "Company"}
										</h3>
										{group.current ? <StatusBadge tone="accent">Current</StatusBadge> : null}
									</div>
									<span className="mt-1.5 block text-[14px] text-muted-foreground">
										<time
											className="inline-block max-w-full"
											dateTime={dateTimeFromPeriod(group.period)}
										>
											{formatRange(group.period)}
										</time>
									</span>

									<ol className="m-0 mt-5 grid min-w-0 list-none gap-1 p-0">
										{group.roles.map((role) => {
											const isCurrent = role.current === true;
											return (
												<li
													key={role.id}
													data-role-id={role.id}
													ref={(element) => {
														if (element) roleRefs.current.set(role.id, element);
														else roleRefs.current.delete(role.id);
													}}
													className="relative min-w-0"
													onClickCapture={(event) => {
														if ((event.target as HTMLElement).closest("summary")) {
															pressedId.current = role.id;
														}
													}}
													onFocus={(event) => {
														if ((event.target as HTMLElement).closest("summary")) {
															setActiveId(role.id);
														}
													}}
												>
													<SmoothDetails
														group={accordion}
														defaultOpen={role.id === currentId}
														onOpenChange={(open) => {
															if (open && pressedId.current === role.id) {
																pinnedId.current = role.id;
																setActiveId(role.id);
															} else if (!open && pinnedId.current === role.id) {
																pinnedId.current = null;
															}
															if (pressedId.current === role.id) pressedId.current = null;
														}}
														className="group/role min-w-0 rounded-[20px] transition-[background-color,box-shadow] duration-(--motion-surface) ease-trace open:bg-surface-solid"
														summaryClassName="scroll-mt-[calc(var(--dock-space-top)+24px)] scroll-mb-40 relative flex min-h-14 cursor-pointer items-center gap-x-4 gap-y-1 rounded-[20px] px-4 py-3 select-none transition-[background-color,scale] duration-(--motion-control) ease-trace active:scale-[0.99] pointer-fine:hover:bg-ink/4 group-open/role:pointer-fine:hover:bg-transparent sm:px-5"
														summary={
															<>
																<span
																	aria-hidden="true"
																	className="absolute top-1/2 left-[-2.5rem] grid size-3 -translate-y-1/2 place-items-center sm:left-[-3rem]"
																>
																	{isCurrent ? (
																		<StatusDot tone="success" />
																	) : (
																		<span className="size-2 rounded-full bg-paper shadow-[inset_0_0_0_1.5px_var(--theme-line-strong)] transition-[background-color,box-shadow] duration-(--motion-surface) group-open/role:bg-primary group-open/role:shadow-[0_0_0_3px_color-mix(in_srgb,var(--theme-accent)_16%,transparent)]" />
																	)}
																</span>
																<span className="grid min-w-0 flex-1 gap-1 md:flex md:items-baseline md:justify-between md:gap-4">
																	<span className="min-w-0 text-[1.0625rem] leading-snug font-medium tracking-[-0.012em] text-foreground wrap-anywhere">
																		{role.role.trim() || "Role"}
																	</span>
																	<span className="flex shrink-0 items-center gap-3">
																		{group.roles.length > 1 ? (
																			<span className="text-[14px] text-muted-foreground tabular-nums whitespace-nowrap md:min-w-[20ch] md:text-right">
																				<time dateTime={dateTimeFromPeriod(role.period)}>
																					{formatRange(role.period)}
																				</time>
																			</span>
																		) : (
																			<span
																				aria-hidden="true"
																				className="hidden md:block md:min-w-[23ch]"
																			/>
																		)}
																	</span>
																</span>
																<span className="grid size-8 shrink-0 place-items-center rounded-full text-muted-foreground transition-[rotate,background-color] duration-(--motion-surface) ease-trace group-open/role:rotate-180 group-open/role:bg-ink/6">
																	<ChevronIcon className="size-4" />
																</span>
															</>
														}
													>
														<div className="min-w-0 px-4 pb-6 sm:px-5">
															{role.summary.trim() ? (
																<p className="m-0 max-w-[60ch] text-body text-ink-soft">
																	{role.summary.trim()}
																</p>
															) : null}
															{role.highlights.length > 0 ? (
																<ul className="m-0 mt-4 grid list-none gap-2.5 p-0">
																	{role.highlights.map((highlight) => (
																		<li
																			key={highlight}
																			className="relative max-w-[62ch] pl-5 text-[15.5px] leading-[1.55] text-muted-foreground wrap-anywhere before:absolute before:top-[0.72em] before:left-0 before:h-px before:w-2.5 before:bg-line-strong"
																		>
																			{highlight}
																		</li>
																	))}
																</ul>
															) : null}
															<RoleLayers role={role} />
															{role.technologies.length > 0 ? (
																<TagList className="mt-5" items={role.technologies} />
															) : null}
														</div>
													</SmoothDetails>
												</li>
											);
										})}
									</ol>
								</li>
							))}
						</ol>
					</div>
				) : (
					<EmptyState
						title="Experience is being updated."
						description="Career history will reappear here once the current roles are published."
					/>
				)}
			</div>
		</Section>
	);
}
