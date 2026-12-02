import { Link, createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useMemo, useState } from "react";
import { CloudflarePanel } from "../../components/cms/CloudflarePanel";
import { TrafficChart } from "../../components/cms/analytics/TrafficChart";
import { RelativeTime } from "../../components/cms/analytics/RelativeTime";
import {
	AnalyticsUnavailable,
	KpiStrip,
	PageHeader,
	Panel,
	countLabel,
	inlineLinkClass,
	pageClass,
	staggerStyle,
	visitorDayDescription,
} from "../../components/cms/analytics/Widgets";
import { useDraftSelector } from "../../components/cms/draft/context";
import { AuditEventSummary } from "../../components/cms/history/audit-events";
import { diffPortfolioDocuments } from "../../components/cms/release/diff";
import { SECTIONS } from "../../components/cms/sections/registry";
import {
	AlertTriangleIcon,
	AnalyticsIcon,
	CheckCircleIcon,
	HistoryIcon,
	ReleaseChangesIcon,
	SectionIcon,
} from "../../components/cms/shell/cms-icons";
import { Button } from "../../components/ui/button";
import { cn } from "../../lib/utils";
import { getAnalyticsOverview } from "../../server/analytics.functions";
import { listAuditEvents } from "../../server/cms-history.functions";
import type { AnalyticsCount } from "../../server/analytics.server";
import type { AuditEventItem } from "../../server/cms-storage.server";

export const Route = createFileRoute("/cms/")({
	preloadStaleTime: 30_000,
	loader: () => getAnalyticsOverview().catch(() => null),
	pendingComponent: OverviewSkeleton,
	component: CmsOverview,
});

function OverviewSkeleton() {
	return (
		<div className={pageClass}>
			<div className="grid gap-2">
				<h1 className="sr-only">Overview</h1>
				<div aria-hidden="true" className="cms-skeleton h-8 w-44" />
				<div className="cms-skeleton h-4 w-72 max-w-full" />
			</div>
			<div className="cms-panel flex items-center gap-3 px-5 py-3">
				<div className="cms-skeleton size-9 rounded-[10px]" />
				<div className="cms-skeleton h-5 w-56 max-w-full" />
			</div>
			<div className="cms-skeleton h-24 w-full rounded-[20px]" />
			<div className="grid gap-4 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
				<div className="cms-skeleton h-64 w-full rounded-[20px]" />
				<div className="cms-skeleton h-32 w-full rounded-[20px] xl:h-64" />
			</div>
			<div className="cms-panel grid gap-2.5 p-5">
				<div className="cms-skeleton h-4 w-28" />
				{[0, 1, 2].map((slot) => (
					<div key={slot} className="cms-skeleton h-10 w-full" />
				))}
			</div>
		</div>
	);
}

function RecentActivityRow({ event }: { event: AuditEventItem }) {
	return (
		<li className="flex min-w-0 items-center justify-between gap-3 px-2 py-1.5">
			<AuditEventSummary event={event} compact />
			<RelativeTime
				iso={event.createdAt}
				className="shrink-0 text-right text-[12px] text-muted-foreground"
			/>
		</li>
	);
}

function DraftStatus() {
	const draft = useDraftSelector((state) => state.draft);
	const published = useDraftSelector((state) => state.published);
	const dirty = useDraftSelector((state) => state.dirty);
	const ahead = useDraftSelector((state) => state.ahead);
	const errors = useDraftSelector((state) => state.issues.all.length);
	const issueCounts = useDraftSelector((state) =>
		Object.fromEntries(
			SECTIONS.map((section) => [
				section.id,
				section.paths.reduce((sum, path) => sum + state.issues.under(path).length, 0),
			]),
		),
	);

	const diff = useMemo(() => diffPortfolioDocuments(published, draft), [published, draft]);
	const hasChanges = diff.changedSections.length > 0 || ahead || dirty;
	const tone = errors > 0 ? "error" : hasChanges ? "changes" : "synced";
	// Sections worth a jump: anything edited, plus anything that needs fixing.
	const changedIds = new Set(diff.changedSections.map((entry) => entry.section.id));
	const attention = SECTIONS.filter(
		(section) => changedIds.has(section.id) || (issueCounts[section.id] ?? 0) > 0,
	);

	const icon = (
		<span
			aria-hidden="true"
			className={cn(
				"grid size-9 shrink-0 place-items-center rounded-[10px] border",
				tone === "error"
					? "border-destructive/35 bg-destructive/10 text-destructive"
					: tone === "changes"
						? "border-primary-line bg-primary-soft text-primary-text"
						: "border-success/35 bg-success/10 text-success",
			)}
		>
			{tone === "error" ? (
				<AlertTriangleIcon className="size-4" />
			) : tone === "changes" ? (
				<ReleaseChangesIcon className="size-4" />
			) : (
				<CheckCircleIcon className="size-4" />
			)}
		</span>
	);

	// In sync: one quiet line, no box of buttons.
	if (tone === "synced") {
		return (
			<section
				style={staggerStyle(0)}
				className="cms-panel cms-enter flex min-w-0 items-center gap-3 px-4 py-3 sm:px-5"
			>
				{icon}
				<h2 className="m-0 min-w-0 flex-1 text-[16px] font-semibold tracking-[-0.01em] text-foreground">
					Your live site is up to date
				</h2>
				<Link to="/cms/history" className={inlineLinkClass}>
					<HistoryIcon className="size-3.5" />
					<span>History</span>
				</Link>
			</section>
		);
	}

	return (
		<section
			style={staggerStyle(0)}
			className="cms-panel cms-enter grid min-w-0 content-start gap-4 p-4 sm:p-5"
		>
			<div className="flex min-w-0 flex-wrap items-center gap-3">
				<div className="flex min-w-[200px] flex-1 items-center gap-3">
					{icon}
					<h2 className="m-0 min-w-0 flex-1 text-[16px] font-semibold tracking-[-0.01em] text-foreground">
						{tone === "error"
							? `Fix ${errors} ${errors === 1 ? "issue" : "issues"} before publishing`
							: diff.totalChanges > 0
								? `${diff.totalChanges} ${diff.totalChanges === 1 ? "change" : "changes"} ready to publish`
								: "Unpublished draft"}
					</h2>
				</div>
				<Button
					variant="outline"
					size="sm"
					nativeButton={false}
					render={<Link to="/cms/release" />}
					className="no-underline pointer-coarse:min-h-11"
				>
					<ReleaseChangesIcon className="size-3.5" />
					<span>Review changes</span>
				</Button>
			</div>

			{attention.length > 0 ? (
				<ul aria-label="Sections to review" className="m-0 flex list-none flex-wrap gap-1.5 p-0">
					{attention.map((section) => {
						const issues = issueCounts[section.id] ?? 0;
						return (
							<li key={section.id}>
								<Link
									to="/cms/content/$section"
									params={{ section: section.id }}
									className={cn(
										"cms-press cms-page-focus inline-flex min-h-8 items-center gap-1.5 rounded-full border bg-surface-solid px-2.5 text-[12.5px] font-medium text-foreground no-underline pointer-coarse:min-h-11",
										issues > 0
											? "border-destructive/40 hover:border-destructive/70"
											: "border-line-strong hover:border-primary-line hover:text-primary-text",
									)}
								>
									<SectionIcon
										id={section.id}
										className={cn(
											"size-3.5",
											issues > 0 ? "text-destructive" : "text-primary-text",
										)}
									/>
									<span>{section.label}</span>
									{issues > 0 ? (
										<span className="inline-flex items-center gap-0.5 font-mono text-[11px] text-destructive">
											<AlertTriangleIcon className="size-3" />
											{issues}
											<span className="sr-only"> {issues === 1 ? "issue" : "issues"}</span>
										</span>
									) : (
										<span className="sr-only"> (edited)</span>
									)}
								</Link>
							</li>
						);
					})}
				</ul>
			) : null}
		</section>
	);
}

function RecentActivityCard() {
	const fetchEvents = useServerFn(listAuditEvents);
	const [events, setEvents] = useState<AuditEventItem[] | null>(null);
	const [failed, setFailed] = useState(false);
	// Saves, publishes, restores, and discards all move a revision; refetch then,
	// keeping the current rows on screen until the new ones arrive.
	const draftRevision = useDraftSelector((state) => state.draftRevision);
	const publishedRevision = useDraftSelector((state) => state.publishedRevision);

	useEffect(() => {
		let cancelled = false;
		void fetchEvents({ data: { limit: 4 } })
			.then((result) => {
				if (!cancelled) {
					setEvents(result.items);
					setFailed(false);
				}
			})
			.catch(() => {
				if (!cancelled) setFailed(true);
			});
		return () => {
			cancelled = true;
		};
	}, [fetchEvents, draftRevision, publishedRevision]);

	return (
		<Panel
			title="Recent activity"
			stagger={4}
			action={
				<Link to="/cms/activity" className={inlineLinkClass}>
					<span>View all</span>
					<span aria-hidden="true">→</span>
				</Link>
			}
		>
			{failed ? (
				<p className="m-0 text-[13px] text-muted-foreground">
					Recent activity could not be loaded right now.
				</p>
			) : events === null ? (
				<div className="grid gap-2">
					{[0, 1, 2].map((slot) => (
						<div key={slot} className="cms-skeleton h-10 w-full" />
					))}
				</div>
			) : events.length === 0 ? (
				<p className="m-0 text-[13px] text-muted-foreground">No activity yet.</p>
			) : (
				<ul className="m-0 grid list-none gap-0.5 p-0">
					{events.map((event) => (
						<RecentActivityRow key={event.id} event={event} />
					))}
				</ul>
			)}
		</Panel>
	);
}

function CmsOverview() {
	return (
		<div className={pageClass}>
			<PageHeader
				title="Overview"
				description="Traffic, release readiness, and recent activity."
				actions={
					<Link
						to="/cms/analytics"
						search={{ range: "30d" }}
						className="cms-header-action cms-press cms-page-focus"
					>
						<AnalyticsIcon className="size-3.5" />
						<span>View analytics</span>
					</Link>
				}
			/>

			<DraftStatus />
			<TrafficSummary />

			<div className="grid min-w-0 items-start gap-4 md:grid-cols-2">
				<CloudflarePanel stagger={3} />
				<RecentActivityCard />
			</div>
		</div>
	);
}

function TrafficSummary() {
	const overview = Route.useLoaderData();
	if (!overview) return <AnalyticsUnavailable />;
	const { today, week, recent } = overview;

	return (
		<section aria-label="Traffic summary" className="grid min-w-0 gap-4">
			<KpiStrip
				stagger={1}
				comparison="vs the previous equivalent UTC window"
				items={[
					{
						label: "Visitors today",
						title: "Unique visitors since midnight UTC",
						value: today.value,
						delta: today.delta,
					},
					{
						label: "7-day visitor-days",
						title: `Last 7 completed UTC days. ${visitorDayDescription}`,
						value: week.value,
						delta: week.delta,
					},
					{
						label: "30-day pageviews",
						title: "Last 30 completed UTC days",
						value: recent.totals.pageviews,
						delta: recent.deltas.pageviews,
					},
				]}
			/>

			<div className="grid min-w-0 gap-4 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
				<TrafficChart
					title="Traffic over 30 days"
					rangeLabel="the last 30 completed UTC days"
					points={recent.series}
					stagger={2}
				/>
				<Panel title="Traffic breakdown" description="Last 30 completed UTC days" stagger={2}>
					<TrafficRanking
						title="Top pages"
						rows={recent.topPages}
						empty="No pageviews in this period."
					/>
					<TrafficRanking
						title="Traffic sources"
						rows={recent.referrers}
						empty="No sources recorded."
					/>
				</Panel>
			</div>
		</section>
	);
}

function TrafficRanking({
	title,
	rows,
	empty,
}: {
	title: string;
	rows: readonly AnalyticsCount[];
	empty: string;
}) {
	return (
		<div className="grid min-w-0 gap-1.5 border-t border-line pt-2.5">
			<h3 className="m-0 text-[12px] font-semibold text-muted-foreground">{title}</h3>
			{rows.length > 0 ? (
				<dl className="m-0 grid gap-1.5">
					{rows.slice(0, 3).map((row) => (
						<div key={row.value} className="flex min-w-0 items-baseline justify-between gap-3">
							<dt className="text-[13px] text-foreground [overflow-wrap:anywhere]">
								{row.label ?? row.value}
							</dt>
							<dd className="m-0 shrink-0 font-mono text-[12px] tabular-nums">
								{countLabel(row.count)}
							</dd>
						</div>
					))}
				</dl>
			) : (
				<p className="m-0 text-[13px] text-muted-foreground">{empty}</p>
			)}
		</div>
	);
}
