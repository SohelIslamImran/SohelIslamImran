import type { CSSProperties } from "react";
import { createPortal } from "react-dom";
import type { ProjectContent } from "../../types/content";
import { formatRange } from "../../lib/content-dates";
import { cn } from "../../lib/utils";
import { LayerStrip } from "./LayerStrip";
import { ProjectPoster } from "./ProjectPoster";
import { categoryLabels } from "./project-utils";

const WIDTH = 304;
const GAP = 10;
const EDGE = 16;
const ROOM_ABOVE = 380;

export interface PreviewAnchor {
	rect: DOMRect;
	viewWidth: number;
	viewHeight: number;
	portal: HTMLElement;
}

export default function ProjectPreviewCard({
	project,
	anchor,
}: {
	project: ProjectContent;
	anchor: PreviewAnchor;
}) {
	const { rect, viewWidth, viewHeight } = anchor;
	const width = Math.min(WIDTH, viewWidth - EDGE * 2);
	const left = Math.min(Math.max(rect.left, EDGE), viewWidth - width - EDGE);
	const above = rect.top > ROOM_ABOVE;
	const style: CSSProperties = {
		left,
		width,
		...(above ? { bottom: viewHeight - rect.top + GAP } : { top: rect.bottom + GAP }),
		transformOrigin: `${Math.max(0, rect.left - left + 12)}px ${above ? "100%" : "0%"}`,
	};
	const title = project.title.trim();
	const summary = project.summary.trim();
	const year = formatRange(project.year);

	return createPortal(
		<div
			aria-hidden="true"
			data-slot="project-preview"
			className={cn(
				"pointer-events-none fixed isolate z-(--z-overlay) animate-popover-in rounded-card bg-popover p-2 text-popover-foreground shadow-float ring-1 ring-line",
			)}
			style={style}
		>
			<ProjectPoster project={project} size="compact" depth="flat" className="rounded-[20px]" />
			<div className="grid min-w-0 gap-2 px-3 pt-3.5 pb-3">
				<p className="quiet-label m-0 flex min-w-0 items-center gap-2.5 text-muted-foreground">
					<span className="text-primary-text">{categoryLabels[project.category]}</span>
					{year ? (
						<>
							<span className="h-px w-4 bg-line-strong" />
							<span className="truncate">{year}</span>
						</>
					) : null}
				</p>
				<p className="m-0 text-[17px] leading-tight font-[620] tracking-[-0.02em] wrap-anywhere">
					{title}
				</p>
				{summary ? <p className="m-0 line-clamp-3 text-small text-ink-soft">{summary}</p> : null}
				<LayerStrip project={project} caption="count" className="mt-1" />
			</div>
		</div>,
		anchor.portal,
	);
}
