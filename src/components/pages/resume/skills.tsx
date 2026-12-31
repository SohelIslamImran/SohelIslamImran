import {
	createContext,
	use,
	useCallback,
	useEffect,
	useMemo,
	useId,
	useLayoutEffect,
	useRef,
	useState,
	type CSSProperties,
	type KeyboardEvent,
	type ReactNode,
} from "react";
import { useStuckAttribute } from "@/components/motion";
import { prefersReducedMotion } from "@/components/motion/hooks";
import { skillToken } from "@/lib/skill-token";
import { cn, pluralize } from "@/lib/utils";
import {
	eraAt,
	markSkill,
	skillLayerReached,
	skillYearCounts,
	tokenMatchesSkill,
	type Skill,
	type SkillIndex,
	type SkillTimeline,
} from "./skill-map";

type SkillState = {
	index: SkillIndex;
	active: Skill | null;
	pinned: string | null;
	preview: (name: string | null) => void;
	toggle: (name: string) => void;
	clear: () => void;
	timeline: SkillTimeline | null;
	year: number;
	scrubbed: boolean;
	setYear: (year: number) => void;
};

const FOCUS_SETTLE_MS = 220;
const SkillContext = createContext<SkillState | null>(null);

export function SkillProvider({
	index,
	timeline,
	children,
}: {
	index: SkillIndex;
	timeline: SkillTimeline | null;
	children: ReactNode;
}) {
	const [pinned, setPinned] = useState<string | null>(null);
	const [previewed, setPreviewed] = useState<string | null>(null);
	const latest = timeline?.max ?? 0;
	const [year, setYearState] = useState(latest);
	const setYear = useCallback(
		(next: number) => {
			if (!timeline) return;
			setPreviewed(null);
			setPinned(null);
			setYearState(Math.min(timeline.max, Math.max(timeline.min, Math.round(next))));
		},
		[timeline],
	);
	const scrubbed = timeline !== null && year < latest;
	const skills = useMemo(() => index.groups.flatMap((group) => group.skills), [index]);
	const name = previewed ?? pinned;
	const active = name ? (skills.find((skill) => skill.name === name) ?? null) : null;
	const preview = useCallback((next: string | null) => setPreviewed(next), []);
	useEffect(() => {
		const chip = document.activeElement;
		if (!previewed || !chip?.matches("[data-slot=resume-skill] button")) return;
		const show = () => chip.scrollIntoView({ block: "nearest", behavior: "instant" });
		const frame = window.requestAnimationFrame(show);
		const settled = window.setTimeout(show, FOCUS_SETTLE_MS);
		return () => {
			window.cancelAnimationFrame(frame);
			window.clearTimeout(settled);
		};
	}, [previewed]);
	const heldChip = useRef<{ chip: Element; top: number } | null>(null);
	useLayoutEffect(() => {
		const held = heldChip.current;
		heldChip.current = null;
		if (!held?.chip.isConnected) return;
		const shift = held.chip.getBoundingClientRect().top - held.top;
		if (Math.abs(shift) > 1) window.scrollBy({ top: shift, behavior: "instant" });
	}, [pinned]);
	const holdChip = useCallback((chip: Element | null) => {
		heldChip.current = chip ? { chip, top: chip.getBoundingClientRect().top } : null;
	}, []);
	const toggle = useCallback(
		(next: string) => {
			holdChip(document.querySelector(`[data-skill="${CSS.escape(next)}"]`));
			setPreviewed(null);
			setPinned((current) => (current === next ? null : next));
		},
		[holdChip],
	);
	const clear = useCallback(() => {
		holdChip(document.querySelector("[data-skill][aria-pressed=true]"));
		setPreviewed(null);
		setPinned(null);
	}, [holdChip]);
	useEffect(() => {
		let arrival: number | undefined;
		const trace = () => {
			const token = window.location.hash.slice(1);
			const skill = skills.find((item) => skillToken(item.name) === token);
			if (!skill) return;
			setPinned(skill.name);
			const target = index.uses[skill.name]?.[0]?.targetId ?? "skills";
			window.clearTimeout(arrival);
			arrival = window.setTimeout(() => {
				document.getElementById(target)?.scrollIntoView({
					block: "center",
					behavior: prefersReducedMotion() ? "instant" : "smooth",
				});
			}, 120);
		};
		trace();
		window.addEventListener("hashchange", trace);
		return () => {
			window.clearTimeout(arrival);
			window.removeEventListener("hashchange", trace);
		};
	}, [skills, index]);
	const value = useMemo(
		() => ({ index, active, pinned, preview, toggle, clear, timeline, year, scrubbed, setYear }),
		[index, active, pinned, preview, toggle, clear, timeline, year, scrubbed, setYear],
	);
	return <SkillContext value={value}>{children}</SkillContext>;
}

function useSkills() {
	return use(SkillContext);
}

export function useSkillTarget(targetId: string) {
	const state = useSkills();
	const era =
		state?.scrubbed && state.timeline
			? eraAt(state.timeline.spans[targetId], state.year)
			: undefined;
	if (!state?.active) return { state: undefined, era, isHit: () => false } as const;
	const pinned = state.pinned === state.active.name;
	const uses = state.index.uses[state.active.name] ?? [];
	const match = uses.some((use) => use.targetId === targetId);
	const active = state.active;
	return {
		state: match ? "match" : "dim",
		era,
		isHit: (token: string) => pinned && tokenMatchesSkill(token, active, state.index.skillNames),
	} as const;
}

export function Marked({ text }: { text: string }) {
	const state = useSkills();
	if (!state?.active) return <>{text}</>;
	return (
		<>
			{markSkill(text, state.active, state.index.known).map((part, index) =>
				part.marked ? (
					<mark
						key={index}
						data-skill-mark=""
						className="rounded-[4px] bg-primary/20 text-foreground ring-2 ring-primary/20 box-decoration-clone"
					>
						{part.text}
					</mark>
				) : (
					part.text
				),
			)}
		</>
	);
}

export function TokenLine({
	label,
	tokens,
	targetId,
}: {
	label: string;
	tokens: string[];
	targetId: string;
}) {
	const { isHit } = useSkillTarget(targetId);
	const hits = tokens.map((token) => token.trim()).filter((token) => token && isHit(token));
	if (!hits.length) return null;
	return (
		<p data-slot="resume-tokens" className="mt-3 text-caption text-muted-foreground">
			<span className="sr-only">{label}: </span>
			{hits.map((token, index) => (
				<span key={token}>
					{index > 0 ? (
						<span aria-hidden="true" className="text-line-strong">
							{" · "}
						</span>
					) : null}
					<span
						data-token=""
						data-hit=""
						className="text-primary-text underline decoration-[1.5px] underline-offset-[3px]"
					>
						{token}
					</span>
				</span>
			))}
		</p>
	);
}

function LayerGlyph({
	position,
	total,
	reached,
}: {
	position: number;
	total: number;
	reached: boolean;
}) {
	return (
		<svg
			aria-hidden="true"
			viewBox="0 0 20 26"
			className="h-[26px] w-5 shrink-0 overflow-visible"
			focusable="false"
		>
			{Array.from({ length: total }, (_, index) => {
				const y = 3 + index * 3.6;
				const lit = index === position;
				return (
					<path
						key={index}
						d={`M10 ${y - 2.4} L18 ${y} L10 ${y + 2.4} L2 ${y} Z`}
						data-lit={lit && reached ? "" : undefined}
						className={cn(
							lit
								? reached
									? "fill-primary stroke-primary"
									: "fill-surface-solid stroke-primary"
								: "fill-surface-solid stroke-line-strong",
						)}
						strokeWidth={0.8}
						strokeLinejoin="round"
					/>
				);
			})}
		</svg>
	);
}

function Readout() {
	const state = useSkills();
	const slotRef = useRef<HTMLDivElement>(null);
	useStuckAttribute(slotRef);
	if (!state) return null;
	const { active, pinned, index, clear } = state;
	const uses = active ? (index.uses[active.name] ?? []) : [];
	const targets = uses
		.map((use) => index.targets.find((target) => target.id === use.targetId))
		.filter((target) => target !== undefined);
	const roles = targets.filter((target) => target.kind === "role").length;
	const projects = targets.length - roles;
	return (
		<div
			ref={slotRef}
			data-slot="resume-skill-readout-slot"
			className="min-h-10 min-w-0 print:hidden"
		>
			<div
				data-slot="resume-skill-readout"
				data-active={active ? "" : undefined}
				data-floating={pinned ? "" : undefined}
				className="flex min-h-10 min-w-0 flex-col justify-center rounded-inner border border-line bg-surface-tint-3 px-3 py-1.5 max-lg:data-floating:fixed max-lg:data-floating:inset-x-3 max-lg:data-floating:bottom-[calc(var(--dock-space-bottom)+10px)] max-lg:data-floating:z-(--z-toast) max-lg:data-floating:gap-2.5 max-lg:data-floating:p-3.5 max-lg:data-floating:shadow-float"
			>
				<div className="flex min-w-0 items-center justify-between gap-3">
					<div aria-live="polite" aria-atomic="true" className="min-w-0">
						{active ? (
							<p className="m-0 truncate text-small text-ink-soft">
								<strong className="font-semibold text-foreground">{active.name}</strong>{" "}
								{targets.length
									? `· ${[roles ? pluralize(roles, "role") : "", projects ? pluralize(projects, "project") : ""].filter(Boolean).join(", ")}`
									: "· listed only"}
							</p>
						) : (
							<p className="m-0 truncate text-small text-muted-foreground">
								Point at or tap a skill to trace it.
							</p>
						)}
					</div>
					{pinned ? (
						<button
							type="button"
							onClick={clear}
							className="pressable -my-1 -mr-1 inline-flex min-h-8 shrink-0 items-center gap-1 rounded-full px-2 text-caption font-semibold text-primary-text hover:bg-primary-soft"
						>
							Clear<span className="sr-only"> skill highlight</span>
							<span aria-hidden="true">×</span>
						</button>
					) : null}
				</div>
				{pinned && active && targets.length ? (
					<ul className="no-scrollbar m-0 flex list-none gap-1.5 overflow-x-auto overscroll-x-contain p-0 pb-0.5 lg:hidden">
						{targets.map((target) => (
							<li key={target.id} className="shrink-0">
								<a
									href={`#${target.id}`}
									className="pressable inline-flex min-h-8 items-center whitespace-nowrap rounded-full border border-line bg-surface-solid px-2.5 text-caption font-medium text-ink-soft hover:border-line-strong hover:text-foreground"
								>
									{target.kind === "role" ? `${target.title} · ${target.subtitle}` : target.title}
								</a>
							</li>
						))}
					</ul>
				) : null}
			</div>
		</div>
	);
}

export function YearScrubber() {
	const state = useSkills();
	const id = useId();
	if (!state?.timeline || state.timeline.max <= state.timeline.min) return null;
	const { timeline, year, setYear, index } = state;
	const years = Array.from({ length: timeline.max - timeline.min + 1 }, (_, k) => timeline.min + k);
	const { namedByYear, datedTotal, undated } = skillYearCounts(
		Object.values(timeline.firstYear),
		year,
	);
	const running = index.targets.filter(
		(target) => target.kind === "role" && eraAt(timeline.spans[target.id], year) === "now",
	);
	const fill = (year - timeline.min) / (timeline.max - timeline.min);
	const summary = `${namedByYear} of ${datedTotal} skills show up by`;
	const undatedText = undated > 0 ? `${undated} undated` : "";
	return (
		<div
			data-slot="resume-years"
			data-needs-script=""
			className="mt-7 min-w-0 border-t border-line pt-5 print:hidden"
		>
			<div className="flex items-baseline justify-between gap-3">
				<label htmlFor={id} className="quiet-label text-muted-foreground">
					By year
				</label>
				<p className="m-0 text-right text-caption text-ink-soft">
					Skills in use by{" "}
					<span className="inline-block w-[4ch] font-semibold text-foreground tabular-nums">
						{year}
					</span>
				</p>
			</div>
			<input
				id={id}
				type="range"
				min={timeline.min}
				max={timeline.max}
				step={1}
				value={year}
				onChange={(event) => setYear(Number(event.currentTarget.value))}
				aria-valuetext={[
					`${summary} ${year}`,
					undatedText,
					running.length
						? `Working then: ${running.map((role) => [role.title, role.subtitle].filter(Boolean).join(" at ")).join(", ")}`
						: "",
				]
					.filter(Boolean)
					.join(". ")}
				style={{ "--fill": fill } as CSSProperties}
			/>
			<div
				aria-hidden="true"
				data-slot="resume-years-ticks"
				className="relative mx-[calc(var(--thumb,18px)/2)] mt-2 h-3.5 font-mono text-[10px] leading-[14px] text-muted-foreground tabular-nums"
			>
				{years.map((tick) => (
					<span
						key={tick}
						data-on={tick <= year ? "" : undefined}
						className="absolute left-[calc(var(--at)*100%)] -translate-x-1/2 transition-colors duration-(--motion-control) ease-route data-[on]:text-ink-soft motion-reduce:transition-none"
						style={
							{ "--at": (tick - timeline.min) / (timeline.max - timeline.min) } as CSSProperties
						}
					>
						{tick}
					</span>
				))}
			</div>
			{undated > 0 ? (
				<p
					aria-hidden="true"
					className={cn(
						"m-0 mt-2 text-caption text-muted-foreground transition-opacity duration-(--motion-control)",
						year < timeline.max ? "opacity-100" : "opacity-0",
					)}
				>
					Dashed: used later. Dotted: no start date listed.
				</p>
			) : null}
			<div className="mt-2 grid min-h-[6.5rem] content-start justify-items-start gap-1.5 pointer-coarse:min-h-[8.5rem]">
				{running.length > 0 ? (
					<>
						<span className="quiet-label text-muted-foreground">Working then</span>
						{running.slice(0, 2).map((target, index) => (
							<span key={target.id} className="flex max-w-full min-w-0 items-center gap-2">
								<a
									href={`#${target.id}`}
									className="pressable inline-flex min-h-8 max-w-full min-w-0 items-center rounded-full border border-line bg-surface-solid px-2.5 text-caption font-medium text-ink-soft pointer-coarse:min-h-11 pointer-fine:hover:border-line-strong pointer-fine:hover:text-foreground"
								>
									<span
										className="truncate"
										title={[target.title, target.subtitle].filter(Boolean).join(" · ")}
									>
										{[target.title, target.subtitle].filter(Boolean).join(" · ")}
									</span>
								</a>
								{index === 1 && running.length > 2 ? (
									<span className="shrink-0 text-caption text-muted-foreground">
										+{running.length - 2} more
									</span>
								) : null}
							</span>
						))}
					</>
				) : null}
			</div>
		</div>
	);
}

export function SkillLayers({ titleId }: { titleId: string }) {
	const state = useSkills();
	if (!state) return null;
	const { index, pinned, preview, toggle, clear, timeline, year, scrubbed } = state;
	const usedBy = (skill: Skill) => {
		if (!scrubbed || !timeline) return true;
		const first = timeline.firstYear[skill.name];
		return first == null || first <= year;
	};
	const undatedAt = (skill: Skill) =>
		scrubbed && !!timeline && year < timeline.max && timeline.firstYear[skill.name] == null;
	const layerCount = index.groups.filter((group) => group.id !== "across").length || 1;
	const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
		if (event.key === "Escape" && pinned) {
			event.stopPropagation();
			clear();
		}
	};

	return (
		<div onKeyDown={onKeyDown} data-wisp-clear="">
			<Readout />
			<div className="mt-4 grid gap-3 print:mt-0 print:gap-[1.6mm]">
				{index.groups.map((group, position) => {
					const groupId = `${titleId}-${group.id}`;
					const reached =
						!scrubbed ||
						!timeline ||
						skillLayerReached(
							group.skills.map((skill) => timeline.firstYear[skill.name] ?? null),
							year,
						);
					return (
						<div
							key={group.id}
							role="group"
							aria-labelledby={groupId}
							data-slot="resume-skill-layer"
							data-later={reached ? undefined : ""}
							className="group/layer grid grid-cols-[20px_minmax(0,1fr)] gap-x-3"
						>
							<span className="pt-1 print:hidden">
								{group.id === "across" ? (
									<svg
										aria-hidden="true"
										viewBox="0 0 20 26"
										className="h-[26px] w-5 overflow-visible"
									>
										<path
											d="M10 2v22"
											className="stroke-primary"
											strokeWidth={1.4}
											strokeLinecap="round"
										/>
										<circle cx="10" cy="13" r="2.6" className="fill-primary" />
									</svg>
								) : (
									<LayerGlyph position={position} total={layerCount} reached={reached} />
								)}
							</span>
							<div className="min-w-0">
								<h3
									id={groupId}
									className="m-0 flex items-baseline gap-2 text-[13px] font-semibold tracking-tight text-foreground transition-colors duration-(--motion-surface) ease-route group-data-[later]/layer:text-muted-foreground motion-reduce:transition-none"
								>
									{group.label}
									<span className="text-caption font-normal text-muted-foreground print:hidden">
										{group.meaning}
									</span>
								</h3>
								<ul className="m-0 mt-1.5 flex list-none flex-wrap gap-1 p-0 print:mt-[0.4mm] print:block">
									{group.skills.map((skill) => {
										const count = index.uses[skill.name]?.length ?? 0;
										return (
											<li key={skill.name} data-slot="resume-skill">
												<button
													type="button"
													aria-pressed={pinned === skill.name}
													data-skill={skill.name}
													aria-describedby={`${titleId}-hint`}
													data-later={!usedBy(skill) || undefined}
													data-undated={undatedAt(skill) || undefined}
													className="skill-chip-motion group/chip inline-flex min-h-7 cursor-pointer items-center gap-[5px] rounded-full border border-line bg-surface-solid px-[9px] text-[12.5px] font-medium text-ink-soft pointer-coarse:min-h-11 pointer-coarse:px-[13px] pointer-fine:hover:not-aria-pressed:border-line-strong pointer-fine:hover:not-aria-pressed:bg-surface-tint-4 pointer-fine:hover:not-aria-pressed:text-foreground active:scale-[0.96] aria-pressed:border-transparent aria-pressed:bg-primary aria-pressed:text-primary-foreground data-[later]:border-dashed data-[later]:bg-transparent data-[later]:not-aria-pressed:text-muted-foreground data-[undated]:border-dotted data-[undated]:border-line-strong data-[undated]:bg-transparent data-[undated]:not-aria-pressed:text-muted-foreground"
													onPointerEnter={(event) => {
														if (event.pointerType === "mouse") preview(skill.name);
													}}
													onPointerLeave={(event) => {
														if (event.pointerType === "mouse") preview(null);
													}}
													onFocus={(event) => {
														if (event.currentTarget.matches(":focus-visible")) preview(skill.name);
													}}
													onBlur={() => preview(null)}
													onClick={() => toggle(skill.name)}
												>
													{skill.name}
													{!usedBy(skill) ? (
														<span className="sr-only">, first named after {year}</span>
													) : null}
													{undatedAt(skill) ? (
														<span className="sr-only">, no start date listed</span>
													) : null}
													{count ? (
														<span className="sr-only">, used in {pluralize(count, "place")}</span>
													) : null}
												</button>
											</li>
										);
									})}
								</ul>
							</div>
						</div>
					);
				})}
			</div>
			<YearScrubber />
			<p id={`${titleId}-hint`} className="sr-only">
				Highlights the roles and projects that use this skill. Press Escape to clear.
			</p>
		</div>
	);
}
