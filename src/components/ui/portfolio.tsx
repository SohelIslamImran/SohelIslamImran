import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { m } from "motion/react";
import { cn } from "@/lib/utils";
import { useOffscreenPause } from "../motion/hooks";
import { Badge } from "./badge";
import { Card } from "./card";
import {
	Empty,
	EmptyContent,
	EmptyDescription,
	EmptyHeader,
	EmptyTitle,
	type EmptyTitleLevel,
} from "./empty";

const pageShellVariants = cva(
	"mx-auto w-full min-w-0 max-w-full pl-[max(var(--page-gutter),env(safe-area-inset-left))] pr-[max(var(--page-gutter),env(safe-area-inset-right))]",
	{
		variants: {
			width: {
				default: "max-w-[calc(var(--page-max)+2*var(--page-gutter))]",
				wide: "max-w-[calc(var(--page-max-wide)+2*var(--page-gutter))]",
				narrow: "max-w-[calc(820px+2*var(--page-gutter))]",
				reading: "max-w-[calc(var(--reading-max)+2*var(--page-gutter))]",
			},
			spacing: {
				default: "pt-[clamp(40px,7vw,96px)] pb-section-sm",
				compact: "pt-[clamp(28px,5vw,64px)] pb-[clamp(48px,7vw,88px)]",
				none: "",
			},
		},
		defaultVariants: {
			width: "default",
			spacing: "default",
		},
	},
);

function hasRenderableContent(value: React.ReactNode) {
	if (typeof value === "string") return value.trim().length > 0;
	return value !== null && value !== undefined && value !== false;
}

export function MenuSurface({ className, ...props }: React.ComponentProps<"div">) {
	return (
		<div
			data-slot="menu-surface"
			data-material="glass"
			className={cn("glass rounded-card text-foreground", className)}
			{...props}
		/>
	);
}

export function MenuIndicator({ className, ...props }: React.ComponentProps<typeof m.span>) {
	return (
		<m.span
			data-slot="menu-indicator"
			aria-hidden="true"
			className={cn("pointer-events-none absolute inset-0 z-0 rounded-full bg-ink/7", className)}
			{...props}
		/>
	);
}

export function PageShell({
	id = "main-content",
	tabIndex = -1,
	"aria-label": ariaLabel = "Main content",
	className,
	width,
	spacing,
	...props
}: React.ComponentProps<"main"> & VariantProps<typeof pageShellVariants>) {
	return (
		<main
			id={id}
			tabIndex={tabIndex}
			aria-label={ariaLabel}
			data-slot="page-shell"
			className={cn(pageShellVariants({ width, spacing }), className)}
			{...props}
		/>
	);
}

export function MonoLabel({
	className,
	tone = "muted",
	...props
}: React.ComponentProps<"span"> & { tone?: "muted" | "accent" | "ink" }) {
	return (
		<span
			data-slot="mono-label"
			className={cn(
				"mono-label",
				tone === "muted" && "text-muted-foreground",
				tone === "accent" && "text-primary-text",
				tone === "ink" && "text-foreground",
				className,
			)}
			{...props}
		/>
	);
}

export function DatedLabel({ label, href }: { label: string; href?: string }) {
	if (href)
		return (
			<a
				className="text-inherit underline decoration-current/40 underline-offset-4 hover:text-primary-text"
				href={href}
			>
				<DatedLabel label={label} />
			</a>
		);
	const match = label.match(/^(.*?)\s*·\s*([^·]*\d{4})\s*$/u);
	if (!match) return <>{label}</>;
	return (
		<>
			{match[1]?.trim()} · <span className="whitespace-nowrap">{match[2]?.trim()}</span>
		</>
	);
}

export function Eyebrow({ className, ...props }: React.ComponentProps<"p">) {
	return (
		<p
			data-slot="eyebrow"
			className={cn(
				"mono-label mb-4 min-w-0 max-w-full text-primary-text wrap-anywhere",
				className,
			)}
			{...props}
		/>
	);
}

export function StatusDot({
	className,
	tone = "success",
	pulse = true,
	...props
}: React.ComponentProps<"span"> & { tone?: "success" | "accent" | "muted"; pulse?: boolean }) {
	const color =
		tone === "success" ? "bg-success" : tone === "accent" ? "bg-primary" : "bg-muted-foreground";
	const pulseRef = React.useRef<HTMLSpanElement>(null);
	useOffscreenPause(pulseRef, pulse);
	return (
		<span
			data-slot="status-dot"
			aria-hidden="true"
			className={cn("relative inline-grid size-2 shrink-0 place-items-center", className)}
			{...props}
		>
			{pulse ? (
				<span
					ref={pulseRef}
					className={cn(
						"absolute inset-0 rounded-full motion-safe:animate-ping-soft motion-reduce:hidden data-paused:[animation-play-state:paused]!",
						color,
					)}
				/>
			) : null}
			<span className={cn("relative size-2 rounded-full", color)} />
		</span>
	);
}

export function Kbd({ className, ...props }: React.ComponentProps<"kbd">) {
	return (
		<kbd
			data-slot="kbd"
			className={cn(
				"inline-grid h-5 min-w-5 place-items-center rounded-[6px] border border-line-strong bg-surface-solid px-1 font-mono text-[11px] leading-none font-medium text-muted-foreground shadow-[0_1px_0_var(--theme-line)]",
				className,
			)}
			{...props}
		/>
	);
}

export function PageHeader({
	eyebrow,
	title,
	description,
	children,
	className,
	level = 1,
	...props
}: {
	eyebrow?: React.ReactNode;
	title: React.ReactNode;
	description?: React.ReactNode;
	children?: React.ReactNode;
	className?: string;
	level?: 1 | 2;
} & Omit<React.ComponentProps<"header">, "children" | "title">) {
	const Heading = level === 1 ? "h1" : "h2";
	const resolvedTitle = hasRenderableContent(title) ? title : "Untitled section";
	const resolvedDescription = hasRenderableContent(description) ? description : undefined;
	return (
		<header
			data-slot="page-header"
			className={cn("mb-[clamp(40px,6vw,72px)] min-w-0 max-w-[920px]", className)}
			{...props}
		>
			{eyebrow ? <Eyebrow>{eyebrow}</Eyebrow> : null}
			<Heading
				className={cn(
					"m-0 min-w-0 max-w-[920px] text-balance wrap-anywhere",
					level === 1 ? "text-display" : "text-title",
				)}
			>
				{resolvedTitle}
			</Heading>
			{resolvedDescription ? (
				<p className="mt-6 min-w-0 max-w-[62ch] text-lead text-muted-foreground wrap-anywhere">
					{resolvedDescription}
				</p>
			) : null}
			{children}
		</header>
	);
}

export function SectionHeading({
	index,
	eyebrow,
	title,
	description,
	actions,
	level = 2,
	align = "start",
	id,
	className,
	titleClassName,
	...props
}: {
	index?: React.ReactNode;
	eyebrow?: React.ReactNode;
	title: React.ReactNode;
	description?: React.ReactNode;
	actions?: React.ReactNode;
	level?: 2 | 3;
	align?: "start" | "center";
	id?: string;
	className?: string;
	titleClassName?: string;
} & Omit<React.ComponentProps<"header">, "children" | "title" | "id">) {
	const Heading = level === 2 ? "h2" : "h3";
	const resolvedTitle = hasRenderableContent(title) ? title : "Untitled section";
	const resolvedDescription = hasRenderableContent(description) ? description : undefined;
	const hasEyebrow = hasRenderableContent(index) || hasRenderableContent(eyebrow);
	const centered = align === "center";
	return (
		<header
			data-slot="section-heading"
			className={cn(
				"mb-[clamp(40px,6vw,72px)] grid min-w-0 gap-x-10 gap-y-6",
				actions && !centered && "md:grid-cols-[minmax(0,1fr)_auto] md:items-end",
				centered && "justify-items-center text-center",
				className,
			)}
			{...props}
		>
			<div className={cn("min-w-0", centered && "flex flex-col items-center")}>
				{hasEyebrow ? (
					<p className="mono-label m-0 mb-5 flex items-center gap-2.5 text-muted-foreground">
						{hasRenderableContent(index) ? (
							<span className="text-primary-text">{index}</span>
						) : null}
						{hasRenderableContent(index) && hasRenderableContent(eyebrow) ? (
							<span aria-hidden="true" className="h-px w-5 bg-line-strong" />
						) : null}
						{hasRenderableContent(eyebrow) ? <span>{eyebrow}</span> : null}
					</p>
				) : null}
				<Heading
					id={id}
					className={cn(
						"m-0 min-w-0 max-w-[22ch] text-title text-balance wrap-anywhere",
						centered && "mx-auto",
						titleClassName,
					)}
				>
					{resolvedTitle}
				</Heading>
				{resolvedDescription ? (
					<p
						className={cn(
							"mt-5 mb-0 min-w-0 max-w-[58ch] text-lead text-muted-foreground wrap-anywhere",
							centered && "mx-auto",
						)}
					>
						{resolvedDescription}
					</p>
				) : null}
			</div>
			{actions ? <div className="flex min-w-0 flex-wrap gap-2.5">{actions}</div> : null}
		</header>
	);
}

export function Section({
	className,
	spacing = "default",
	...props
}: React.ComponentProps<"section"> & { spacing?: "default" | "compact" | "none" }) {
	return (
		<section
			data-slot="section"
			className={cn(
				"min-w-0",
				spacing === "default" && "py-[calc(var(--section-space)/2)]",
				spacing === "compact" && "py-[calc(var(--section-space-sm)/2)]",
				className,
			)}
			{...props}
		/>
	);
}

const surfaceVariants = cva(
	"min-w-0 rounded-card border transition-[background-color,border-color,box-shadow,transform,translate,scale,rotate] duration-300 ease-trace",
	{
		variants: {
			variant: {
				glass: "border-line bg-surface-solid shadow-surface",
				solid: "border-line bg-surface-solid shadow-raised",
				quiet: "border-line bg-ink/2.5 shadow-none",
			},
		},
		defaultVariants: { variant: "solid" },
	},
);

export function Surface({
	className,
	variant,
	...props
}: React.ComponentProps<typeof Card> & VariantProps<typeof surfaceVariants>) {
	return (
		<Card
			data-variant={variant ?? "solid"}
			className={cn(surfaceVariants({ variant }), "ring-0", className)}
			{...props}
		/>
	);
}

export function Tag({ className, ...props }: React.ComponentProps<typeof Badge>) {
	return (
		<Badge
			variant="outline"
			className={cn(
				"inline-flex h-auto min-h-7 min-w-0 max-w-full shrink flex-wrap items-center justify-center gap-1 whitespace-normal border-line bg-ink/3 px-2.5 py-1 text-left text-[12.5px] font-medium text-ink-soft wrap-anywhere",
				className,
			)}
			{...props}
		/>
	);
}

export function TagList({ items, className }: { items: readonly string[]; className?: string }) {
	return (
		<div
			data-slot="tag-list"
			className={cn(
				"flex min-w-0 max-w-full flex-wrap gap-1.5 [&>*]:min-w-0 [&>*]:max-w-full",
				className,
			)}
		>
			{items.map((item) => (
				<Tag key={item}>{item}</Tag>
			))}
		</div>
	);
}

type StatusBadgeProps = React.ComponentProps<typeof Badge> & {
	tone?: "neutral" | "signal" | "accent" | "success";
};

export function StatusBadge({ className, tone = "neutral", ...props }: StatusBadgeProps) {
	return (
		<Badge
			variant="secondary"
			className={cn(
				"inline-flex h-auto min-h-6 min-w-0 max-w-full shrink flex-wrap items-center justify-center gap-1.5 whitespace-normal border-0 bg-ink/6 px-2.5 py-0.5 text-left text-xs font-medium text-foreground wrap-anywhere",
				tone === "signal" && "bg-signal/13 text-signal",
				tone === "accent" && "bg-primary-soft text-primary-text",
				tone === "success" && "bg-success/13 text-success",
				className,
			)}
			{...props}
		/>
	);
}

export function EmptyState({
	title,
	description,
	children,
	className,
	level = 2,
	...props
}: {
	title: React.ReactNode;
	description: React.ReactNode;
	children?: React.ReactNode;
	className?: string;
	level?: EmptyTitleLevel;
} & Omit<React.ComponentProps<typeof Empty>, "children">) {
	const resolvedTitle = hasRenderableContent(title) ? title : "Nothing here yet.";
	const resolvedDescription = hasRenderableContent(description)
		? description
		: "There is nothing to show here yet.";
	return (
		<Empty
			className={cn(
				"min-h-48 min-w-0 max-w-full border border-dashed border-line-strong bg-ink/2",
				className,
			)}
			{...props}
		>
			<EmptyHeader>
				<EmptyTitle level={level}>{resolvedTitle}</EmptyTitle>
				<EmptyDescription>{resolvedDescription}</EmptyDescription>
			</EmptyHeader>
			{children ? <EmptyContent>{children}</EmptyContent> : null}
		</Empty>
	);
}
