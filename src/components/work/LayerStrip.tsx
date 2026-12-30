import type { ProjectContent } from "../../types/content";
import { cn } from "../../lib/utils";
import { projectAnatomy } from "./anatomy";

export type LayerStripCaption = "names" | "count" | "none";

export function LayerStrip({
	project,
	className,
	caption = "names",
}: {
	project: ProjectContent;
	className?: string;
	caption?: LayerStripCaption;
}) {
	const { layers, touchedCount } = projectAnatomy(project);
	if (touchedCount === 0) return null;
	const touched = layers.filter((layer) => layer.touched).map((layer) => layer.name);
	return (
		<div
			data-slot="layer-strip"
			className={cn("flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1.5", className)}
		>
			<span aria-hidden="true" className="flex shrink-0 items-end gap-[3px]">
				{layers.map((layer, index) => (
					<span
						key={layer.id}
						className={cn(
							"block w-[5px] rounded-full transition-[background-color,scale] duration-(--motion-surface) ease-trace",
							layer.touched ? "bg-primary-line" : "bg-ink/12",
						)}
						style={{ height: `${16 - index * 2}px` }}
					/>
				))}
			</span>
			{caption === "none" ? (
				<p className="sr-only">Layers of the stack in this project: {touched.join(", ")}.</p>
			) : (
				<p className="quiet-label m-0 min-w-0 text-balance text-muted-foreground">
					<span className="sr-only">Layers of the stack in this project: </span>
					{caption === "names" ? (
						touched.join("\u00a0· ")
					) : (
						<>
							{touchedCount}/6 layers<span className="sr-only">: {touched.join(", ")}</span>
						</>
					)}
				</p>
			)}
		</div>
	);
}
