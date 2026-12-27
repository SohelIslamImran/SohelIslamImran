import "./stack-anatomy.css";
import { withListKeys } from "../list-keys";
import { useId, useRef, useState, type CSSProperties } from "react";
import type { ProjectContent } from "../../types/content";
import { cn } from "../../lib/utils";
import { LayerMini } from "../home/hero/LayerMinis";
import { useOffscreenPause, usePointerFine } from "../motion";
import { markTerms, projectAnatomy, type AnatomyLayer, type AnatomyLayerId } from "./anatomy";
import { nonEmpty } from "./project-utils";

const ROW = 60;

function singular(word: string) {
	return word.toLowerCase().replace(/s$/u, "");
}

function highlightTerms(layer: AnatomyLayer) {
	const generic = new Set([singular(layer.id), singular(layer.name)]);
	const specific = layer.terms.filter((term) => !generic.has(singular(term)));
	const shown = (specific.length > 0 ? specific : layer.terms).slice(0, 2);
	const text = shown.join(" · ");
	return text.charAt(0).toUpperCase() + text.slice(1);
}

function layerEvidence(layer: AnatomyLayer) {
	if (!layer.touched) return "Not covered here";
	if (layer.tags.length > 0) {
		return (
			<>
				<span className="max-[359px]:hidden">Built with </span>
				{layer.tags[0]}
			</>
		);
	}
	if (layer.notes.length > 0) return highlightTerms(layer);
	return "In the overview";
}

export function StackAnatomy({ project }: { project: ProjectContent }) {
	const anatomy = projectAnatomy(project);
	const highlights = nonEmpty(project.highlights);
	const [selected, setSelected] = useState<AnatomyLayerId | null>(null);
	const [preview, setPreview] = useState<AnatomyLayerId | null>(null);
	const pointerFine = usePointerFine();
	const active = preview ?? selected;
	const selectedLayer = anatomy.layers.find((layer) => layer.id === selected);
	const firstMatch = selectedLayer?.notes[0];
	const activeLayer = anatomy.layers.find((layer) => layer.id === active) ?? null;
	const stackRef = useRef<HTMLDivElement>(null);
	useOffscreenPause(stackRef);
	const prefix = `anatomy-${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
	const captionId = `${prefix}-caption`;
	const touchedIndexes = anatomy.layers.flatMap((layer, index) => (layer.touched ? [index] : []));
	const first = touchedIndexes[0] ?? 0;
	const last = touchedIndexes[touchedIndexes.length - 1] ?? 0;

	let caption: string;
	const lead = activeLayer
		? `${activeLayer.name}: ${activeLayer.meaning.charAt(0).toLowerCase()}${activeLayer.meaning.slice(1)}`
		: "";
	if (!activeLayer) {
		caption = "Pick a layer to see where it shows up in this project.";
	} else if (!activeLayer.touched) {
		caption = `${lead} Not covered in this case study.`;
	} else if (activeLayer.notes.length > 0) {
		caption = `${lead} Marked in the highlights below.`;
	} else if (activeLayer.tags.length > 0) {
		caption = `${lead} Built with ${activeLayer.tags.join(", ")}.`;
	} else {
		caption = `${lead} Named in the overview.`;
	}

	return (
		<div data-slot="stack-anatomy" className="grid min-w-0 gap-8 md:gap-10">
			<div className="grid min-w-0 grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] max-[370px]:grid-cols-[minmax(0,1fr)_minmax(0,1.5fr)] items-start gap-2 sm:gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,400px)]">
				<div
					ref={stackRef}
					aria-hidden="true"
					data-anatomy-stack=""
					className="relative min-w-0 perspective-[1000px]"
					style={{ height: ROW * 6 + 48 }}
				>
					<span className="anatomy-glow" />
					{touchedIndexes.length > 1 ? (
						<span
							className="absolute left-1/2 w-px -translate-x-1/2 bg-primary-line opacity-60"
							style={{ top: first * ROW + ROW / 2, height: (last - first) * ROW }}
						>
							<span
								className="anatomy-pulse absolute -top-[3px] -left-[3px] size-[7px] rounded-full bg-primary ring-4 ring-primary-soft"
								style={{ "--len": `${(last - first) * ROW}px` } as CSSProperties}
							/>
						</span>
					) : null}
					{anatomy.layers.map((layer, index) => {
						const isActive = active === layer.id;
						return (
							<span
								key={layer.id}
								className="absolute left-1/2 block"
								style={{ top: index * ROW + ROW / 2, zIndex: 10 - index }}
							>
								<span
									data-active={isActive || undefined}
									data-touched={layer.touched || undefined}
									className={cn(
										"anatomy-plane absolute block size-[clamp(76px,13vw,112px)] rounded-[18%] border p-[14%]",
										layer.touched
											? "border-[color-mix(in_srgb,var(--theme-accent-line)_55%,var(--theme-line-strong))] bg-[color-mix(in_srgb,var(--theme-accent)_8%,var(--theme-surface-solid))] text-primary-text shadow-[0_18px_30px_-18px_var(--theme-shadow-strong)]"
											: "border-dashed border-line-strong bg-surface-solid/70 text-muted-foreground/55",
										isActive &&
											"border-primary-line bg-[color-mix(in_srgb,var(--theme-accent)_20%,var(--theme-surface-solid))] shadow-[0_26px_40px_-18px_var(--theme-shadow-strong)]",
										activeLayer && !isActive && "opacity-40",
									)}
								>
									<svg viewBox="0 0 100 100" className="anatomy-glyph">
										<LayerMini id={layer.id} />
									</svg>
								</span>
							</span>
						);
					})}
				</div>

				<ul
					aria-label="Layers of the stack"
					aria-describedby={captionId}
					className="m-0 grid min-w-0 list-none p-0"
				>
					{anatomy.layers.map((layer) => {
						const isSelected = selected === layer.id;
						const isActive = active === layer.id;
						return (
							<li key={layer.id} className="min-w-0" style={{ height: ROW }}>
								<button
									type="button"
									aria-pressed={isSelected}
									onClick={() => {
										setSelected(isSelected ? null : layer.id);
										setPreview(null);
									}}
									onPointerEnter={(event) => {
										if (pointerFine && event.pointerType === "mouse") setPreview(layer.id);
									}}
									onPointerLeave={() => setPreview(null)}
									onBlur={() => setPreview(null)}
									className={cn(
										"pressable group/layer flex size-full min-w-0 items-center gap-3 rounded-inner-sm px-2.5 text-left sm:px-3",
										"transition-[background-color,color,scale] duration-(--motion-control) ease-trace",
										"pointer-fine:hover:bg-ink/5",
										isSelected && "bg-primary-soft pointer-fine:hover:bg-primary-soft",
									)}
								>
									<span
										aria-hidden="true"
										className={cn(
											"size-2 shrink-0 rounded-full transition-[scale,background-color] duration-(--motion-surface) ease-trace",
											layer.touched
												? "bg-primary"
												: "border border-dashed border-line-strong bg-transparent",
											isActive && "scale-150",
										)}
									/>
									<span className="grid min-w-0 flex-1 gap-0.5">
										<span
											className={cn(
												"truncate text-[15px] leading-tight font-semibold tracking-[-0.01em]",
												layer.touched ? "text-foreground" : "text-muted-foreground",
												isSelected && "text-primary-text",
											)}
										>
											{layer.name}
										</span>
										<span className="text-caption leading-[1.3] text-balance text-muted-foreground">
											{layerEvidence(layer)}
										</span>
									</span>
								</button>
							</li>
						);
					})}
				</ul>
			</div>

			<div className="grid gap-3">
				<p
					id={captionId}
					aria-live="polite"
					className="m-0 min-h-[3.1em] max-w-prose rounded-inner border border-line bg-ink/2.5 px-4 py-3 text-small text-ink-soft"
				>
					{caption}
				</p>
				{selectedLayer && firstMatch !== undefined ? (
					<div
						key={selectedLayer.id}
						className="anatomy-excerpt grid max-w-prose gap-1 rounded-inner border border-primary-line bg-surface-solid p-4 text-small"
					>
						<HighlightText text={highlights[firstMatch]} layer={selectedLayer.id} />
						{selectedLayer.notes.length > 1 ? (
							<a
								href={`#${prefix}-highlight-${firstMatch}`}
								className="inline-flex min-h-11 w-fit items-center text-small font-medium text-primary-text underline underline-offset-4"
							>
								{selectedLayer.notes.length === 2
									? "See both matching highlights"
									: `See all ${selectedLayer.notes.length} matching highlights`}
							</a>
						) : null}
					</div>
				) : null}
			</div>

			<HighlightList highlights={highlights} anatomy={anatomy} active={active} prefix={prefix} />
		</div>
	);
}

function HighlightText({ text, layer }: { text: string; layer: AnatomyLayerId | null }) {
	return (
		<p className="m-0 max-w-prose text-[16px] leading-[1.55] text-ink-soft sm:text-body">
			{markTerms(text, layer).map((part, index) =>
				part.marked ? (
					<mark
						key={index}
						className="rounded-[3px] bg-transparent text-foreground underline decoration-primary-line decoration-2 underline-offset-[3px]"
					>
						{part.text}
					</mark>
				) : (
					part.text
				),
			)}
		</p>
	);
}

export function HighlightList({
	highlights,
	anatomy,
	active = null,
	prefix,
}: {
	highlights: string[];
	anatomy?: ReturnType<typeof projectAnatomy>;
	active?: AnatomyLayerId | null;
	prefix?: string;
}) {
	if (highlights.length === 0) return null;
	return (
		<ol aria-label="Highlights" className="m-0 grid min-w-0 list-none gap-3 p-0">
			{withListKeys(highlights, (highlight) => highlight).map(({ item: highlight, key }, index) => {
				const layers = anatomy?.highlightLayers[index] ?? [];
				const lit = !!active && layers.includes(active);
				const dim = !!active && !lit;
				return (
					<li
						key={key}
						id={prefix ? `${prefix}-highlight-${index}` : undefined}
						tabIndex={prefix ? -1 : undefined}
						className={cn(
							"relative grid min-w-0 grid-cols-[32px_minmax(0,1fr)] gap-x-3 gap-y-2 rounded-inner border border-line bg-surface-solid p-4 transition-[background-color,border-color,translate] duration-(--motion-control) ease-trace sm:grid-cols-[40px_minmax(0,1fr)] sm:p-5",
							lit && "border-primary-line motion-safe:translate-x-1",
							dim && "border-transparent bg-transparent",
						)}
					>
						<span aria-hidden="true" className="grid size-8 place-items-center sm:size-10">
							<span
								className={cn(
									"size-2 rounded-full bg-line-strong transition-[background-color,box-shadow] duration-(--motion-surface) ease-trace",
									lit &&
										"bg-primary shadow-[0_0_0_4px_color-mix(in_srgb,var(--theme-accent)_18%,transparent)]",
								)}
							/>
						</span>
						<div className="grid min-w-0 gap-2.5">
							<HighlightText text={highlight} layer={lit ? active : null} />
							{layers.length > 0 ? (
								<p className="mono-label m-0 flex min-w-0 flex-wrap gap-x-2 gap-y-1 text-muted-foreground">
									<span className="sr-only">Layers: </span>
									{layers.map((id, layerIndex) => (
										<span key={id} className={cn(active === id && "text-primary-text")}>
											{anatomy?.layers.find((layer) => layer.id === id)?.name ?? id}
											{layerIndex < layers.length - 1 ? <span aria-hidden="true"> ·</span> : null}
										</span>
									))}
								</p>
							) : null}
						</div>
					</li>
				);
			})}
		</ol>
	);
}
