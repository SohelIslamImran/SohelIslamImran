import { Link } from "@tanstack/react-router";
import { cn } from "../../../lib/utils";
import { useLiveVisitors } from "../analytics/LiveVisitors";

export function LiveTrafficLink() {
	const { data, paused } = useLiveVisitors();
	const count = data?.live.count ?? null;
	const active = count !== null && count > 0;
	const label =
		count === null
			? "Live traffic, visitor count unavailable"
			: `${count} active ${count === 1 ? "visitor" : "visitors"} now`;

	return (
		<Link
			to="/cms/analytics"
			search={{ range: "24h" }}
			preload="intent"
			data-slot="cms-live-traffic"
			aria-label={label}
			title={label}
			className="cms-chrome-control cms-press flex min-h-11 shrink-0 items-center gap-1 rounded-(--cms-radius-toolbar) bg-(--cms-well) px-1.5 sm:gap-1.5 sm:px-2.5 text-[12px] font-medium whitespace-nowrap text-ink-soft no-underline lg:min-h-9 pointer-coarse:min-h-11"
		>
			<span className="relative grid size-2.5 shrink-0 place-items-center" aria-hidden="true">
				{active && !paused ? (
					<span className="cms-live-pulse absolute inset-0 rounded-full bg-success/40" />
				) : null}
				<span
					className={cn(
						"relative size-2 rounded-full",
						active ? "bg-success" : "border border-line-strong bg-muted-foreground/40",
					)}
				/>
			</span>
			<span>
				Live<span className="hidden xl:inline"> now</span>
			</span>
			<span
				key={count ?? "unknown"}
				className="cms-count-tick font-mono text-foreground tabular-nums"
			>
				{count ?? "—"}
			</span>
		</Link>
	);
}
