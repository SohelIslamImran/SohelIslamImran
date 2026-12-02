import { useRouter } from "@tanstack/react-router";
import { useLiveReducedMotion } from "../shell/use-live-reduced-motion";
import { AnimatePresence, motion } from "motion/react";
import {
	createContext,
	use,
	useEffect,
	useMemo,
	useRef,
	type CSSProperties,
	type ReactNode,
	type Ref,
	type RefObject,
} from "react";
import { cn } from "../../../lib/utils";
import type { AnalyticsCount, TrafficPoint } from "../../../server/analytics.server";
import { REDUCED, SPRING_MOVE, SPRING_SNAPPY } from "../motion";
import { AlertTriangleIcon, CheckCircleIcon } from "../shell/cms-icons";

export const controlClass =
	"cms-press cms-page-focus inline-flex min-h-9 items-center justify-center gap-1.5 rounded-(--cms-radius-control) border border-line bg-surface-solid px-3.5 text-[13px] font-medium text-foreground no-underline shadow-[0_1px_2px_var(--theme-shadow-soft)] hover:border-[color-mix(in_srgb,var(--theme-ink)_28%,transparent)] hover:bg-surface-raised pointer-coarse:min-h-11";

/** Header action link (Analytics, Infrastructure, section editors): hairline glass button, 44px on phones/touch. */
export const headerActionClass =
	"cms-press cms-page-focus inline-flex min-h-9 items-center justify-center gap-1.5 rounded-(--cms-radius-control) border border-(--cms-glass-rim) bg-[color-mix(in_srgb,var(--cms-glass-base)_64%,transparent)] px-3 text-[13px] font-medium whitespace-nowrap text-ink-soft no-underline shadow-[0_1px_2px_var(--theme-shadow-soft)] [transition:background-color_var(--cms-dur-fast,160ms)_var(--cms-ease-out,cubic-bezier(0.22,1,0.36,1)),border-color_var(--cms-dur-fast,160ms)_var(--cms-ease-out,cubic-bezier(0.22,1,0.36,1)),color_var(--cms-dur-fast,160ms)_var(--cms-ease-out,cubic-bezier(0.22,1,0.36,1)),scale_var(--cms-dur-press,100ms)_var(--cms-ease-out,cubic-bezier(0.22,1,0.36,1))] max-sm:min-h-11 pointer-coarse:min-h-11 pointer-fine:hover:border-[color-mix(in_srgb,var(--theme-ink)_28%,transparent)] pointer-fine:hover:bg-surface-raised pointer-fine:hover:text-foreground active:not-disabled:scale-[0.97] motion-reduce:transition-[color,background-color,border-color,opacity] motion-reduce:duration-[120ms]! motion-reduce:ease-linear motion-reduce:active:not-disabled:scale-100";

export const segTrackClass =
	"cms-seg-track relative inline-flex max-w-full flex-nowrap items-center gap-0.5 overflow-x-auto rounded-full border border-line bg-(--cms-well) p-[3px] shadow-[inset_0_1px_2px_var(--theme-shadow-soft)] [scrollbar-width:none]";

export const segTrackFillClass =
	"max-sm:w-full [&>.cms-seg-item]:min-w-[3.25rem] [&>.cms-seg-item]:flex-1 [&>.cms-seg-item]:px-2";

export const segItemClass =
	"cms-seg-item relative z-0 inline-flex min-h-8 cursor-pointer items-center justify-center gap-1.5 rounded-full px-3 text-[12.5px] font-medium tracking-[-0.005em] whitespace-nowrap text-[color-mix(in_srgb,var(--color-muted-foreground)_78%,var(--color-foreground))] no-underline select-none [transition:color_var(--cms-dur-fast,160ms)_var(--cms-ease-out,cubic-bezier(0.22,1,0.36,1)),scale_var(--cms-dur-press,100ms)_var(--cms-ease-out,cubic-bezier(0.22,1,0.36,1))] max-sm:px-[9.5px] pointer-coarse:min-h-11 pointer-coarse:min-w-11 pointer-coarse:px-3.5 pointer-fine:hover:text-foreground focus-visible:outline-2 focus-visible:outline-transparent focus-visible:shadow-(--cms-ring) active:not-disabled:scale-[0.97] data-[compact=true]:min-h-7 data-[compact=true]:px-2.5 data-[compact=true]:text-[12px] pointer-coarse:data-[compact=true]:min-h-11 pointer-coarse:data-[compact=true]:px-3.5 data-[active=true]:font-semibold data-[active=true]:text-foreground aria-[current=page]:font-semibold aria-[current=page]:text-foreground aria-pressed:font-semibold aria-pressed:text-foreground aria-selected:font-semibold aria-selected:text-foreground motion-reduce:transition-[color,background-color,border-color,opacity] motion-reduce:duration-[120ms]! motion-reduce:ease-linear motion-reduce:active:not-disabled:scale-100";

export const segPillClass =
	"cms-seg-pill absolute inset-0 -z-10 rounded-full border border-line-strong bg-surface-solid shadow-[0_1px_2px_var(--theme-shadow-soft),0_4px_12px_-4px_var(--theme-shadow),inset_0_1px_var(--theme-highlight)]";

export const visitorDayDescription =
	"Each visitor counts once per UTC day and can count again on another day.";

const numbers = new Intl.NumberFormat("en-US", { maximumFractionDigits: 1 });
export const countLabel = (value: number) => numbers.format(value);

/** Stagger style helper for `.cms-enter` elements. */
export function staggerStyle(index: number): CSSProperties {
	return { "--cms-stagger": index } as CSSProperties;
}

/**
 * Displays a numeric value in `tabular-nums` that smoothly ticks up/down ONLY
 * when its value actually changes after mount (no CountUp replays on load or
 * unchanged polling cycles).
 */
export function TickingNumber({
	value,
	format = countLabel,
	suffix,
	className,
}: {
	value: number | null;
	format?: (value: number) => string;
	suffix?: string;
	className?: string;
}) {
	const reduced = useLiveReducedMotion();
	const prevRef = useRef<number | null | undefined>(undefined);
	const directionRef = useRef<1 | -1>(1);

	if (prevRef.current !== undefined && prevRef.current !== value) {
		if (typeof value === "number" && typeof prevRef.current === "number") {
			directionRef.current = value >= prevRef.current ? 1 : -1;
		} else {
			directionRef.current = 1;
		}
	}

	useEffect(() => {
		prevRef.current = value;
	}, [value]);

	const display = value === null ? "—" : `${format(value)}${suffix ? ` ${suffix}` : ""}`;
	const dir = directionRef.current;

	return (
		<span
			className={cn("relative inline-flex overflow-hidden align-baseline tabular-nums", className)}
		>
			<span className="sr-only">{display}</span>
			<AnimatePresence mode="popLayout" initial={false}>
				<motion.span
					key={display}
					aria-hidden="true"
					initial={reduced ? { opacity: 0 } : { opacity: 0, y: dir * 8 }}
					animate={{ opacity: 1, y: 0 }}
					exit={reduced ? { opacity: 0 } : { opacity: 0, y: dir * -8 }}
					transition={reduced ? REDUCED : SPRING_SNAPPY}
					className="inline-block"
				>
					{display}
				</motion.span>
			</AnimatePresence>
		</span>
	);
}

export interface SegmentedOption<T extends string> {
	value: T;
	label: string;
	shortLabel?: string;
	badge?: string | number;
	icon?: ReactNode;
}

/**
 * Marks a horizontally scrolling track with `data-fade="start|end|both"` so
 * CSS can fade the clipped edge, and keeps the active item in view.
 */
function useOverflowFade(ref: RefObject<HTMLElement | null>, contentKey: string) {
	useEffect(() => {
		const element = ref.current;
		if (!element) return;
		const update = () => {
			const max = element.scrollWidth - element.clientWidth;
			if (max <= 1) {
				delete element.dataset.fade;
				return;
			}
			const start = element.scrollLeft > 1;
			const end = element.scrollLeft < max - 1;
			element.dataset.fade = start && end ? "both" : start ? "start" : end ? "end" : "";
		};
		const active = element.querySelector<HTMLElement>('[data-active="true"]');
		if (active && element.scrollWidth > element.clientWidth) {
			element.scrollLeft = Math.max(
				0,
				active.offsetLeft - (element.clientWidth - active.offsetWidth) / 2,
			);
		}
		update();
		const observer = new ResizeObserver(update);
		observer.observe(element);
		element.addEventListener("scroll", update, { passive: true });
		return () => {
			observer.disconnect();
			element.removeEventListener("scroll", update);
		};
		// Re-measure when the options or the selection change without a resize.
	}, [ref, contentKey]);
}

interface SegmentedContextValue {
	value: string;
	onChange: (next: string) => void;
	layoutId: string;
	density: "default" | "compact";
	reduced: boolean;
}

const SegmentedContext = createContext<SegmentedContextValue | null>(null);

function SegmentedRoot<T extends string>({
	value,
	onChange,
	layoutId,
	ariaLabel,
	density = "default",
	contentKey,
	className,
	children,
}: {
	value: T;
	onChange: (next: T) => void;
	layoutId: string;
	ariaLabel: string;
	density?: "default" | "compact";
	contentKey?: string;
	className?: string;
	children: ReactNode;
}) {
	const reduced = useLiveReducedMotion();
	const trackRef = useRef<HTMLDivElement>(null);
	useOverflowFade(trackRef, contentKey ?? value);
	const context = useMemo<SegmentedContextValue>(
		() => ({
			value,
			onChange: (next) => onChange(next as T),
			layoutId,
			density,
			reduced,
		}),
		[value, onChange, layoutId, density, reduced],
	);
	return (
		<SegmentedContext value={context}>
			<div
				ref={trackRef}
				role="group"
				aria-label={ariaLabel}
				className={cn(segTrackClass, className)}
			>
				{children}
			</div>
		</SegmentedContext>
	);
}

function SegmentedItem({
	value,
	children,
	className,
}: {
	value: string;
	children: ReactNode;
	className?: string;
}) {
	const ctx = use(SegmentedContext);
	if (!ctx) throw new Error("SegmentedControl.Item must render inside SegmentedControl.Root");
	const active = ctx.value === value;
	return (
		<button
			type="button"
			aria-pressed={active}
			data-active={active ? "true" : "false"}
			data-compact={ctx.density === "compact" ? "true" : undefined}
			onClick={() => ctx.onChange(value)}
			className={cn(segItemClass, "shrink-0", className)}
		>
			{active ? (
				<motion.span
					layoutId={ctx.reduced ? undefined : ctx.layoutId}
					initial={ctx.reduced ? { opacity: 0 } : false}
					animate={{ opacity: 1 }}
					aria-hidden="true"
					transition={ctx.reduced ? REDUCED : SPRING_MOVE}
					className={segPillClass}
				/>
			) : null}
			{children}
		</button>
	);
}

function SegmentedOptionContent<T extends string>({
	option,
	active,
}: {
	option: SegmentedOption<T>;
	active: boolean;
}) {
	return (
		<>
			{option.icon ? <span className="shrink-0">{option.icon}</span> : null}
			{option.shortLabel ? (
				<>
					<span className="sm:hidden">{option.shortLabel}</span>
					<span className="hidden sm:inline">{option.label}</span>
				</>
			) : (
				<span>{option.label}</span>
			)}
			{option.badge !== undefined ? (
				<span
					className="font-mono text-[10.5px] text-[color-mix(in_srgb,var(--color-muted-foreground)_78%,var(--color-foreground))] tabular-nums data-[active=true]:text-primary-text"
					data-active={active ? "true" : "false"}
				>
					{option.badge}
				</span>
			) : null}
		</>
	);
}

interface SegmentedControlProps<T extends string> {
	options: readonly SegmentedOption<T>[];
	value: T;
	onChange: (next: T) => void;
	layoutId: string;
	ariaLabel: string;
	className?: string;
}

function SegmentedControlBase<T extends string>({
	options,
	value,
	onChange,
	layoutId,
	ariaLabel,
	density,
	className,
}: SegmentedControlProps<T> & { density: "default" | "compact" }) {
	const contentKey = `${options.map((option) => option.value).join(",")}|${value}`;
	return (
		<SegmentedRoot
			value={value}
			onChange={onChange}
			layoutId={layoutId}
			ariaLabel={ariaLabel}
			density={density}
			contentKey={contentKey}
			className={className}
		>
			{options.map((option) => (
				<SegmentedItem key={option.value} value={option.value}>
					<SegmentedOptionContent option={option} active={option.value === value} />
				</SegmentedItem>
			))}
		</SegmentedRoot>
	);
}

/**
 * Apple-style segmented control with a sliding `layoutId` pill indicator.
 * Compose directly with `SegmentedControl.Root` + `SegmentedControl.Item` or
 * pass `options` for standard option arrays.
 */
function SegmentedControlDefault<T extends string>(props: SegmentedControlProps<T>) {
	return <SegmentedControlBase {...props} density="default" />;
}

export const SegmentedControl = Object.assign(SegmentedControlDefault, {
	Root: SegmentedRoot,
	Item: SegmentedItem,
});

/** Compact segmented control variant for card headers (e.g. Chart / Table toggles). */
export function CompactSegmentedControl<T extends string>(props: SegmentedControlProps<T>) {
	return <SegmentedControlBase {...props} density="compact" />;
}

/** Every CMS page uses the same container width so rail navigation never shifts the header. */
export const pageClass = "grid min-w-0 max-w-[69rem] grid-cols-1 gap-[clamp(1.25rem,3vw,2rem)]";

/** Consistent calm editorial header across CMS pages. */
export function PageHeader({
	title,
	description,
	actions,
}: {
	title: string;
	description?: ReactNode;
	actions?: ReactNode;
}) {
	return (
		<header className="cms-enter grid min-w-0 items-center gap-x-4 gap-y-2 sm:grid-cols-[auto_minmax(0,1fr)]">
			<h1 className="m-0 text-headline sm:col-start-1 sm:row-start-1 sm:flex sm:min-h-9 sm:items-center sm:pointer-coarse:min-h-11">
				{title}
			</h1>
			{description ? (
				<p className="m-0 text-[14px] leading-relaxed text-muted-foreground sm:col-span-2 sm:row-start-2">
					{description}
				</p>
			) : null}
			{actions ? (
				<div className="flex min-w-0 max-w-full flex-wrap items-center gap-1.5 sm:col-start-2 sm:row-start-1 sm:flex-nowrap sm:justify-self-end [&>.cms-seg-track]:-my-0.5 pointer-coarse:[&>.cms-seg-track]:-my-1">
					{actions}
				</div>
			) : null}
		</header>
	);
}

/** Shared empty state for dashboard panels. */
export function EmptyState({
	icon,
	title,
	description,
	action,
	tone = "neutral",
	className,
}: {
	icon: ReactNode;
	title: string;
	description: ReactNode;
	action?: ReactNode;
	tone?: "neutral" | "success";
	className?: string;
}) {
	return (
		<div className={cn("grid place-items-center gap-2.5 px-6 py-11 text-center", className)}>
			<span
				aria-hidden="true"
				className={cn(
					"grid place-items-center",
					tone === "success" ? "text-success" : "text-muted-foreground",
				)}
			>
				{icon}
			</span>
			<div className="grid gap-1">
				<p className="m-0 text-[16px] font-semibold tracking-[-0.01em] text-foreground">{title}</p>
				<p className="m-0 max-w-[44ch] text-[13.5px] leading-relaxed text-muted-foreground">
					{description}
				</p>
			</div>
			{action ? (
				<div className="mt-1.5 flex flex-wrap items-center justify-center gap-2">{action}</div>
			) : null}
		</div>
	);
}

export function Delta({
	value,
	comparison,
	format = countLabel,
}: {
	value: number | null;
	/** Read to screen readers after the change ("vs previous period"). */
	comparison: string;
	format?: (value: number) => string;
}) {
	if (value === null || value === 0) {
		return (
			<span className="text-[11.5px] text-muted-foreground">
				{value === null ? "No comparison" : "No change"}
				<span className="sr-only"> {comparison}</span>
			</span>
		);
	}
	const up = value > 0;
	return (
		<span
			className={cn(
				"inline-flex w-fit items-center gap-0.5 rounded-full border px-1.5 py-0.5 font-mono text-[10.5px] font-medium tabular-nums",
				up
					? "border-success/30 bg-success/10 text-success"
					: "border-line-strong bg-muted text-ink-soft",
			)}
		>
			<span aria-hidden="true">{up ? "↑" : "↓"}</span>
			<span className="sr-only">{up ? "Up " : "Down "}</span>
			<span>{format(Math.abs(value))}</span>
			<span className="sr-only"> {comparison}</span>
		</span>
	);
}

export function Panel({
	title,
	description,
	action,
	badge,
	stagger,
	children,
	className,
}: {
	title: string;
	description?: string;
	action?: ReactNode;
	badge?: ReactNode;
	stagger?: number;
	children: ReactNode;
	className?: string;
}) {
	return (
		<section
			style={stagger !== undefined ? staggerStyle(stagger) : undefined}
			className={cn(
				"cms-panel grid min-w-0 content-start gap-3.5 p-4 sm:p-5",
				stagger !== undefined && "cms-enter",
				className,
			)}
		>
			<div className="flex flex-wrap items-center justify-between gap-2">
				<div className="flex min-w-0 items-center gap-2">
					<h2 className="m-0 text-[16px] font-semibold tracking-[-0.01em] text-foreground">
						{title}
					</h2>
					{badge}
				</div>
				{action ? <div className="shrink-0">{action}</div> : null}
			</div>
			{description ? (
				<p className="m-0 -mt-2 text-[12.5px] text-muted-foreground">{description}</p>
			) : null}
			{children}
		</section>
	);
}

export function RankedList({
	rows,
	empty = "No data in this period.",
	highlightedValue,
	onHoverValue,
}: {
	rows: AnalyticsCount[];
	empty?: string;
	highlightedValue?: string | null;
	onHoverValue?: (value: string | null) => void;
}) {
	if (rows.length === 0) {
		return <p className="m-0 text-[13px] text-muted-foreground">{empty}</p>;
	}
	const max = Math.max(1, ...rows.map((row) => row.count));
	const total = rows.reduce((sum, row) => sum + row.count, 0);

	return (
		<ul className="m-0 grid list-none gap-0.5 p-0">
			{rows.map((row) => {
				const ratio = row.count <= 0 ? 0 : Math.max(0.02, row.count / max);
				const share = total > 0 ? Math.round((row.count / total) * 100) : 0;
				const active = highlightedValue === row.value;
				return (
					<li
						key={row.value}
						data-active={active ? "true" : "false"}
						data-linked={onHoverValue ? "true" : undefined}
						onMouseEnter={onHoverValue ? () => onHoverValue(row.value) : undefined}
						onMouseLeave={onHoverValue ? () => onHoverValue(null) : undefined}
						className="group/row grid min-w-0 gap-1.5 rounded-[10px] px-2.5 pt-2 pb-2.5 [transition:background-color_var(--cms-dur-fast,160ms)_var(--cms-ease-out,cubic-bezier(0.22,1,0.36,1))] data-[active=true]:bg-[color-mix(in_srgb,var(--theme-ink)_4%,transparent)] pointer-fine:data-[linked=true]:hover:bg-[color-mix(in_srgb,var(--theme-ink)_3%,transparent)]"
					>
						<div className="flex min-w-0 items-baseline justify-between gap-3">
							<span className="min-w-0 text-[13.5px] font-medium text-foreground [overflow-wrap:anywhere]">
								{row.label ?? row.value}
							</span>
							<span className="flex shrink-0 items-baseline gap-2 font-mono text-[12px] tabular-nums">
								<span className="font-semibold text-foreground">{countLabel(row.count)}</span>
								{rows.length > 1 ? (
									<span className="min-w-[3ch] text-right text-[11px] text-muted-foreground">
										{share}%
									</span>
								) : null}
							</span>
						</div>
						<span
							aria-hidden="true"
							className="block h-1 overflow-hidden rounded-full bg-[color-mix(in_srgb,var(--theme-ink)_6%,transparent)]"
						>
							<span
								className="cms-bar-fill block h-full origin-left rounded-[inherit] bg-[color-mix(in_srgb,var(--theme-accent)_70%,transparent)] group-data-[active=true]/row:bg-primary"
								style={{ "--cms-bar": ratio } as CSSProperties}
							/>
						</span>
					</li>
				);
			})}
		</ul>
	);
}

/**
 * One quiet line for an empty or informational state: an icon, a sentence, and
 * an optional inline action. Used instead of stacked empty cards.
 */
export function QuietNote({
	children,
	action,
	className,
}: {
	children: ReactNode;
	action?: ReactNode;
	className?: string;
}) {
	return (
		<div
			className={cn(
				"cms-enter flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1.5 rounded-[12px] border border-line bg-surface-solid px-4 py-3 text-[13.5px] text-muted-foreground shadow-[0_1px_2px_var(--theme-shadow-soft),inset_0_1px_var(--theme-highlight)]",
				className,
			)}
		>
			<span
				aria-hidden="true"
				className="grid size-6 shrink-0 place-items-center rounded-full border border-line-strong bg-surface-raised text-muted-foreground"
			>
				<svg
					viewBox="0 0 20 20"
					className="size-3.5 fill-none stroke-current stroke-[1.7] [stroke-linecap:round] [stroke-linejoin:round]"
				>
					<path d="M3.25 14.5h13.5" />
					<path d="M4.5 10.5h11" strokeDasharray="2.5 2.5" />
				</svg>
			</span>
			<span className="min-w-0 flex-1">{children}</span>
			{action ? <span className="shrink-0">{action}</span> : null}
		</div>
	);
}

/** Inline text link styled for quiet notes; 44px tall on coarse pointers. */
export const inlineLinkClass =
	"cms-press cms-page-focus inline-flex min-h-8 items-center gap-1 rounded-full px-2.5 text-[13px] font-medium text-primary-text no-underline hover:bg-primary-soft pointer-coarse:min-h-11";

export function AnalyticsUnavailable() {
	const router = useRouter();
	return (
		<section className="cms-panel cms-enter">
			<EmptyState
				icon={
					<svg
						viewBox="0 0 20 20"
						className="size-4 fill-none stroke-current stroke-[1.6] [stroke-linecap:round] [stroke-linejoin:round]"
					>
						<path d="M10 3.5 17 16H3L10 3.5Z" />
						<path d="M10 8v3.5" />
						<circle cx="10" cy="13.75" r="0.6" className="fill-current" />
					</svg>
				}
				title="Analytics unavailable"
				description="Traffic data could not be loaded right now. Your site and draft content are unaffected."
				action={
					<button type="button" className={controlClass} onClick={() => void router.invalidate()}>
						Try again
					</button>
				}
			/>
		</section>
	);
}

/** "45s", "1m 25s", "2m". */
export function formatDuration(seconds: number): string {
	const total = Math.round(Math.abs(seconds));
	if (total < 60) return `${total}s`;
	const minutes = Math.floor(total / 60);
	const rest = total % 60;
	return rest ? `${minutes}m ${rest}s` : `${minutes}m`;
}

const HOUR_MS = 3_600_000;
const utcMonthDay = new Intl.DateTimeFormat("en", {
	month: "short",
	day: "numeric",
	timeZone: "UTC",
});
const utcMonthDayYear = new Intl.DateTimeFormat("en", {
	month: "short",
	day: "numeric",
	year: "numeric",
	timeZone: "UTC",
});
const utcHour = new Intl.DateTimeFormat("en", {
	month: "short",
	day: "numeric",
	hour: "2-digit",
	minute: "2-digit",
	hourCycle: "h23",
	timeZone: "UTC",
});

/** Human-readable UTC window spanned by the series ("Nov 16 – Nov 22, 2026 UTC"). */
export function formatUtcWindow(series: readonly TrafficPoint[], hourly: boolean): string | null {
	if (series.length === 0) return null;
	const first = Date.parse(series[0]!.at);
	const last = Date.parse(series[series.length - 1]!.at);
	if (Number.isNaN(first) || Number.isNaN(last)) return null;
	if (hourly) {
		// Each hourly point is the start of its 1-hour bucket; add one bucket for the window end.
		return `${utcHour.format(first)} – ${utcHour.format(last + HOUR_MS)} UTC`;
	}
	if (first === last) return `${utcMonthDayYear.format(first)} UTC`;
	const sameYear = new Date(first).getUTCFullYear() === new Date(last).getUTCFullYear();
	return `${sameYear ? utcMonthDay.format(first) : utcMonthDayYear.format(first)} – ${utcMonthDayYear.format(last)} UTC`;
}

export interface KpiItem {
	label: string;
	value: number | null;
	delta: number | null;
	format?: (value: number) => string;
	/** Shown in place of the value when it is null (no data yet). */
	emptyLabel?: string;
	title?: string;
}

/**
 * Three numbers in one quiet strip, three-up at every width. Read-only: no
 * hover lift, since nothing here is clickable.
 */
export function KpiStrip({
	items,
	comparison,
	stagger,
}: {
	items: readonly KpiItem[];
	comparison: string;
	stagger?: number;
}) {
	return (
		<section
			aria-label="Totals"
			style={stagger !== undefined ? staggerStyle(stagger) : undefined}
			className={cn(
				"cms-panel grid min-w-0 grid-cols-3 divide-x divide-line",
				stagger !== undefined && "cms-enter",
			)}
		>
			{items.map((item) => (
				<div
					key={item.label}
					title={item.title}
					className="grid min-w-0 content-start gap-1.5 p-3 sm:p-4"
				>
					<h2 className="m-0 text-[12px] leading-snug font-medium text-muted-foreground sm:text-[12.5px]">
						{item.label}
					</h2>
					<div className="text-[21px] leading-none font-semibold tracking-[-0.03em] text-foreground sm:text-[28px]">
						{item.value === null && item.emptyLabel ? (
							<span className="text-[13px] font-medium tracking-normal text-muted-foreground sm:text-[14px]">
								{item.emptyLabel}
							</span>
						) : (
							<TickingNumber value={item.value} format={item.format} />
						)}
					</div>
					{item.value !== null ? (
						<Delta value={item.delta} comparison={comparison} format={item.format} />
					) : null}
				</div>
			))}
		</section>
	);
}

/** Status notice with a 44px-on-touch Dismiss button. */
export function PageNotice({
	tone,
	text,
	onDismiss,
	ref,
}: {
	tone: "ok" | "error";
	text: string;
	onDismiss: () => void;
	/** Focusable (tabIndex -1) so a page can move focus here after an action. */
	ref?: Ref<HTMLDivElement>;
}) {
	return (
		<div
			ref={ref}
			tabIndex={-1}
			role="status"
			className={cn(
				"cms-enter flex items-center justify-between gap-3 rounded-[12px] border py-1.5 pr-1.5 pl-4 text-[13px] outline-none",
				tone === "ok"
					? "border-success/35 bg-success/10 text-success"
					: "border-destructive/35 bg-destructive/10 text-destructive",
			)}
		>
			<span className="flex items-center gap-2">
				{tone === "ok" ? (
					<CheckCircleIcon className="size-4 shrink-0" />
				) : (
					<AlertTriangleIcon className="size-4 shrink-0" />
				)}
				<span>{text}</span>
			</span>
			<button
				type="button"
				onClick={onDismiss}
				className="cms-press cms-page-focus inline-flex min-h-9 shrink-0 items-center rounded-full px-3 text-[12.5px] font-medium hover:bg-[color-mix(in_srgb,currentColor_10%,transparent)] pointer-coarse:min-h-11"
			>
				Dismiss
			</button>
		</div>
	);
}
