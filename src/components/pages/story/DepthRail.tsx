import { m, useMotionValue, useTransform, type MotionValue } from "motion/react";
import { RollingNumber } from "@/components/motion/RollingNumber";
import { TraceLine } from "@/components/motion";
import type { ReadingProgress } from "./reading-progress";
import { useEffect, useRef, type CSSProperties } from "react";
import { animateDisclosure, isDisclosureClosing } from "../../motion/disclosure";
import { useStuckAttribute } from "../../motion/hooks";
import { layerEntries, layerLabels, STORY_LAYERS, type StoryChapterItem } from "./chapters";

interface RailProps {
	progress: MotionValue<ReadingProgress>;
	chapters: StoryChapterItem[];
	activeId: string;
	onSelect: (id: string) => void;
}

function activeChapter(chapters: StoryChapterItem[], activeId: string) {
	const index = Math.max(
		0,
		chapters.findIndex((chapter) => chapter.domId === activeId),
	);
	return { index, chapter: chapters[index] };
}

/** "3 of 6 layers reached" — counts the planes that are lit, so the two always agree. */
export function depthText(chapter: StoryChapterItem | undefined) {
	if (!chapter || chapter.reached.length === 0) return "Before the stack";
	return `${chapter.reached.length} of ${STORY_LAYERS.length} layers reached`;
}

function layerState(
	chapter: StoryChapterItem | undefined,
	id: (typeof STORY_LAYERS)[number]["id"],
) {
	if (chapter?.layers.includes(id)) return "here";
	if (chapter?.reached.includes(id)) return "reached";
	return undefined;
}

/** Index (0 = Interface) of the deepest layer this chapter has lit, or -1 before the stack. */
export function deepestReached(chapter: StoryChapterItem | undefined) {
	if (!chapter) return -1;
	let deepest = -1;
	STORY_LAYERS.forEach((layer, index) => {
		if (chapter.reached.includes(layer.id)) deepest = index;
	});
	return deepest;
}

/**
 * The one stack on the page: six planes, interface in front, release at the
 * back. Planes light cumulatively as chapters reach them (the ones the
 * current chapter names are pulled forward). The trace dot rests on the
 * deepest lit plane; each chapter change sends one pulse from the interface
 * down to it. Each reached plane is a link to the chapter where that layer
 * first appears.
 */
function LayerStack({
	chapters,
	active,
	onSelect,
}: {
	chapters: StoryChapterItem[];
	active: StoryChapterItem | undefined;
	onSelect: (id: string) => void;
}) {
	const entries = layerEntries(chapters);
	const deepest = deepestReached(active);
	const depth = STORY_LAYERS.length > 1 ? deepest / (STORY_LAYERS.length - 1) : 0;

	return (
		<div className="mt-[18px]">
			<div className="relative">
				<span
					aria-hidden="true"
					className="absolute inset-y-[17px] left-[37.5px] w-px bg-line-strong"
				/>
				{deepest >= 0 ? (
					// Keyed by chapter so the pulse replays once per chapter change.
					<span
						key={active?.domId}
						aria-hidden="true"
						className="sd-depth-dot-track pointer-events-none absolute top-[17px] left-[38px] z-10 h-[calc(100%-34px)] w-0"
						style={{ "--depth": depth } as CSSProperties}
					>
						<span className="sd-depth-dot absolute -top-[5px] -left-[5px] size-2.5 rounded-full border-2 border-surface-solid bg-primary ring-4 ring-primary/22" />
					</span>
				) : null}
				<ol className="m-0 grid list-none p-0" aria-label="Layers of the stack">
					{entries.map((entry, index) => {
						const state = layerState(active, entry.id);
						const linkClass =
							"sd-depth-link group/dlink grid min-h-[34px] grid-cols-[76px_minmax(0,1fr)_auto] items-center gap-2.5 rounded-[10px] pr-2 text-[13.5px] text-muted-foreground transition-colors duration-300 ease-route group-data-[state]/drow:text-ink-soft group-data-[state=here]/drow:font-semibold group-data-[state=here]/drow:text-primary-text motion-reduce:transition-none";
						const inner = (
							<>
								<span aria-hidden="true" className="relative self-stretch">
									<span className="sd-depth-plane" />
								</span>
								<span>{entry.label}</span>
								{entry.chapter ? (
									<span
										className="font-mono text-[11px] text-muted-foreground tabular-nums opacity-0 transition-opacity duration-200 ease-route group-hover/dlink:opacity-100 group-focus-visible/dlink:opacity-100 motion-reduce:transition-none"
										aria-hidden="true"
									>
										{entry.chapter.numeral}
									</span>
								) : null}
								<span className="sr-only">
									{entry.chapter
										? `, first named in chapter ${entry.chapter.numeral}, ${entry.chapter.label}${state ? ", reached" : ""}`
										: ", not named in this story"}
								</span>
							</>
						);
						return (
							<li
								key={entry.id}
								className="sd-depth-row group/drow relative z-[calc(6-var(--i))]"
								data-state={state}
								style={{ "--i": index } as CSSProperties}
							>
								{entry.chapter ? (
									<a
										href={`#${entry.chapter.domId}`}
										className={`${linkClass} pointer-fine:hover:text-foreground`}
										onClick={() => entry.chapter && onSelect(entry.chapter.domId)}
									>
										{inner}
									</a>
								) : (
									<span className={linkClass}>{inner}</span>
								)}
							</li>
						);
					})}
				</ol>
			</div>
			<p className="m-0 mt-4 text-caption text-muted-foreground" aria-live="polite">
				<span className="sr-only">At this chapter: </span>
				{depthText(active)}
				{active && active.layers.length > 0 ? (
					<span className="sr-only">
						. This chapter names {layerLabels(active.layers).join(", ")}.
					</span>
				) : null}
			</p>
		</div>
	);
}

/**
 * Wide screens: a sticky rail beside the reading column. The layer stack on
 * top carries the depth; the chapter list under it is plain anchor links
 * (they work without JavaScript).
 */
export function DepthRail({ chapters, activeId, onSelect, progress }: RailProps) {
	const { index: activeIndex, chapter: active } = activeChapter(chapters, activeId);
	const listRef = useRef<HTMLOListElement>(null);
	const geometry = useMotionValue({ height: 0, rows: [] as { top: number; height: number }[] });
	const trace = useTransform(() => {
		const { index, fraction } = progress.get();
		const { height, rows } = geometry.get();
		const row = rows[index];
		return height && row ? (row.top + fraction * row.height) / height : 0;
	});

	useEffect(() => {
		const list = listRef.current;
		if (!list) return;
		const measure = () => {
			const { top, height } = list.getBoundingClientRect();
			const rows = Array.from(list.children, (row) => {
				const box = row.getBoundingClientRect();
				return { top: box.top - top, height: box.height };
			});
			geometry.set({ height, rows });
		};
		measure();
		if (typeof ResizeObserver === "undefined") return;
		const observer = new ResizeObserver(measure);
		observer.observe(list);
		for (const row of list.children) observer.observe(row);
		return () => observer.disconnect();
	}, [chapters, geometry]);

	return (
		<nav className="sticky top-[calc(var(--dock-space-top)+28px)]" aria-label="Story chapters">
			<div className="flex items-baseline justify-between border-b border-line pb-3">
				<span className="mono-label text-muted-foreground">Depth</span>
				<span className="font-mono text-[26px] font-medium tracking-[-0.04em]" data-numeric="">
					<RollingNumber value={activeIndex} pad={2} className="text-foreground" />
					<span className="text-muted-foreground"> / {chapters.at(-1)?.numeral ?? "00"}</span>
				</span>
			</div>
			<LayerStack chapters={chapters} active={active} onSelect={onSelect} />
			<div className="relative mt-5 border-t border-line pt-4 pl-4">
				<TraceLine
					progress={trace}
					className="pointer-events-none absolute top-4 bottom-0 left-0 h-auto"
				/>
				<ol ref={listRef} className="m-0 grid list-none gap-0.5 p-0">
					{chapters.map((chapter, index) => {
						const isActive = chapter.domId === activeId;
						return (
							<li key={chapter.domId}>
								<a
									href={`#${chapter.domId}`}
									onClick={() => onSelect(chapter.domId)}
									aria-current={isActive ? "location" : undefined}
									data-passed={index < activeIndex ? "" : undefined}
									className="group/rlink flex min-h-11 gap-3 rounded-[14px] px-2.5 py-[9px] text-muted-foreground transition-[background-color,color] duration-(--motion-control) ease-route data-[passed]:text-ink-soft aria-[current]:bg-ink/5 aria-[current]:text-foreground pointer-fine:hover:bg-ink/4 pointer-fine:hover:text-foreground"
								>
									<span className="shrink-0 pt-0.5 font-mono text-[12px] tabular-nums group-aria-[current]/rlink:text-primary-text">
										{chapter.numeral}
									</span>
									<span className="block min-w-0 text-[14.5px] leading-[1.3]">{chapter.label}</span>
								</a>
							</li>
						);
					})}
				</ol>
			</div>
		</nav>
	);
}

/** Six tiny stacked planes for the narrow bar; lit cumulatively. */
function MiniStack({ chapter }: { chapter: StoryChapterItem | undefined }) {
	return (
		<svg aria-hidden="true" viewBox="0 0 20 26" className="sd-mini-stack" focusable="false">
			{STORY_LAYERS.map((layer, index) => {
				const y = 3 + index * 4;
				return (
					<path
						key={layer.id}
						d={`M10 ${y - 2.6} L18.5 ${y} L10 ${y + 2.6} L1.5 ${y} Z`}
						data-state={layerState(chapter, layer.id)}
					/>
				);
			})}
		</svg>
	);
}

/**
 * Narrow screens: a slim bar pinned to the top (the dock lives at the bottom
 * there). It shows the chapter being read, a compact layer stack, and the
 * reading progress; opening it lists every chapter and every layer. A native
 * <details>, so it works without JS.
 */
export function DepthBar({ chapters, activeId, onSelect, progress }: RailProps) {
	const navRef = useRef<HTMLElement>(null);
	const detailsRef = useRef<HTMLDetailsElement>(null);
	const contentRef = useRef<HTMLDivElement>(null);
	const { index: activeIndex, chapter: active } = activeChapter(chapters, activeId);
	const fill = useTransform(progress, ({ index, fraction }) =>
		chapters.length ? (index + fraction) / chapters.length : 0,
	);
	const entries = layerEntries(chapters);
	// The list grows from the bar and folds back into it (250ms in, 200ms out).
	const setOpen = (opening: boolean) => {
		const details = detailsRef.current;
		const content = contentRef.current;
		if (details && content) animateDisclosure(details, content, opening);
	};
	const close = () => setOpen(false);

	// Reading on to a new chapter folds the list away so it never covers the text.
	useEffect(() => {
		const details = detailsRef.current;
		const content = contentRef.current;
		if (details && content) animateDisclosure(details, content, false);
	}, [activeId]);

	// Marks the bar while it is stuck so CSS can fade the page out above it.
	useStuckAttribute(navRef);

	return (
		<nav
			ref={navRef}
			className="sd-bar sticky top-[calc(var(--dock-space-top)+4px)] z-(--z-sticky) mb-8 lg:hidden"
			aria-label="Story chapters"
		>
			<details
				ref={detailsRef}
				className="group/bar overflow-hidden rounded-[22px] border border-glass-border bg-glass shadow-glass backdrop-blur-[20px] backdrop-saturate-160"
				onToggle={(event) => {
					// Opened natively (find-in-page): keep the chevron in step.
					const details = event.currentTarget;
					if (details.open && !isDisclosureClosing(contentRef.current))
						details.dataset.state = "open";
				}}
				onKeyDown={(event) => {
					const details = detailsRef.current;
					if (event.key !== "Escape" || !details?.open) return;
					event.preventDefault();
					close();
					details.querySelector("summary")?.focus();
				}}
			>
				<summary
					onClick={(event) => {
						const details = detailsRef.current;
						if (!details) return;
						event.preventDefault();
						setOpen(!details.open || isDisclosureClosing(contentRef.current));
					}}
					className="sd-bar-summary relative flex min-h-[52px] focus-visible:-outline-offset-3 focus-visible:rounded-[21px] cursor-pointer list-none items-center gap-3 px-4 select-none"
				>
					<span className="font-mono text-[13px] text-primary-text" data-numeric="">
						<RollingNumber value={activeIndex} pad={2} />
					</span>
					<span className="min-w-0 flex-1 truncate text-[15px] font-medium">
						<span className="sr-only">
							Chapter {activeIndex + 1} of {chapters.length}:{" "}
						</span>
						{active?.label}
					</span>
					<MiniStack chapter={active} />
					<span className="sr-only">. {depthText(active)}.</span>
					<svg
						viewBox="0 0 16 16"
						aria-hidden="true"
						className="size-4 shrink-0 text-muted-foreground transition-[rotate] duration-250 ease-trace group-[[open]:not([data-state=closed])]/bar:rotate-180"
					>
						<path
							d="m4.5 6.25 3.5 3.5 3.5-3.5"
							fill="none"
							stroke="currentColor"
							strokeWidth="1.6"
							strokeLinecap="round"
							strokeLinejoin="round"
						/>
					</svg>
					<m.span
						aria-hidden="true"
						className="absolute inset-x-0 bottom-0 h-0.5 origin-left bg-primary"
						style={{ scaleX: fill }}
					/>
				</summary>
				<div ref={contentRef}>
					<ol className="m-0 max-h-[46dvh] list-none overflow-auto overscroll-contain border-t border-line p-1.5">
						{chapters.map((chapter) => (
							<li key={chapter.domId}>
								<a
									href={`#${chapter.domId}`}
									aria-current={chapter.domId === activeId ? "location" : undefined}
									className="group/blink flex min-h-11 items-center gap-3 rounded-[14px] px-2.5 py-2 text-[15px] text-ink-soft aria-[current]:bg-ink/6 aria-[current]:text-foreground"
									onClick={() => {
										onSelect(chapter.domId);
										close();
									}}
								>
									<span className="shrink-0 pt-0.5 font-mono text-[12px] tabular-nums group-aria-[current]/blink:text-primary-text">
										{chapter.numeral}
									</span>
									<span className="min-w-0">{chapter.label}</span>
								</a>
							</li>
						))}
					</ol>
					<div className="grid gap-2.5 border-t border-line px-4 pt-3 pb-4">
						<p className="mono-label m-0 text-muted-foreground">{depthText(active)}</p>
						<ul
							className="m-0 flex list-none flex-wrap gap-1.5 p-0"
							aria-label="Jump to the chapter where a layer first appears"
						>
							{entries.map((entry) => {
								const state = layerState(active, entry.id);
								const pillClass =
									state === "here"
										? "inline-flex min-h-9 items-center rounded-full border border-primary bg-primary px-3 text-[13px] text-primary-foreground"
										: state
											? "inline-flex min-h-9 items-center rounded-full border border-primary-line bg-primary-soft px-3 text-[13px] text-primary-text"
											: "inline-flex min-h-9 items-center rounded-full border border-line px-3 text-[13px] text-muted-foreground";
								return (
									<li key={entry.id} data-state={state}>
										{entry.chapter ? (
											<a
												href={`#${entry.chapter.domId}`}
												className={pillClass}
												onClick={() => {
													if (entry.chapter) onSelect(entry.chapter.domId);
													close();
												}}
											>
												{entry.label}
												<span className="sr-only">, chapter {entry.chapter.numeral}</span>
											</a>
										) : (
											<span className={pillClass}>{entry.label}</span>
										)}
									</li>
								);
							})}
						</ul>
					</div>
				</div>
			</details>
		</nav>
	);
}
