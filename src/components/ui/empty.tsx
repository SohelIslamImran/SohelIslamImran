import { cn } from "@/lib/utils";

function Empty({ className, ...props }: React.ComponentProps<"div">) {
	return (
		<div
			data-slot="empty"
			className={cn(
				"flex w-full min-w-0 flex-1 flex-col items-center justify-center gap-4 rounded-card border-dashed p-8 text-center text-balance",
				className,
			)}
			{...props}
		/>
	);
}

function EmptyHeader({ className, ...props }: React.ComponentProps<"div">) {
	return (
		<div
			data-slot="empty-header"
			className={cn("flex min-w-0 max-w-full flex-col items-center gap-2", className)}
			{...props}
		/>
	);
}

export type EmptyTitleLevel = 2 | 3 | 4 | 5 | 6;

type EmptyTitleProps = Omit<React.ComponentProps<"h2">, "children"> & {
	children?: React.ReactNode;
	level?: EmptyTitleLevel;
};

function EmptyTitle({ className, children, level = 3, ...props }: EmptyTitleProps) {
	const Heading = `h${level}` as "h2" | "h3" | "h4" | "h5" | "h6";
	const content =
		typeof children === "string" && !children.trim()
			? "Nothing here yet."
			: (children ?? "Nothing here yet.");

	return (
		<Heading
			data-slot="empty-title"
			{...props}
			className={cn(
				"m-0 min-w-0 max-w-full font-heading text-[17px] font-semibold tracking-[-0.015em] wrap-anywhere",
				className,
			)}
		>
			{content}
		</Heading>
	);
}

function EmptyDescription({ className, ...props }: React.ComponentProps<"p">) {
	return (
		<p
			data-slot="empty-description"
			className={cn(
				"m-0 min-w-0 max-w-[48ch] text-[15px]/relaxed text-muted-foreground wrap-anywhere [&>a]:underline [&>a]:underline-offset-4 [&>a:hover]:text-primary-text",
				className,
			)}
			{...props}
		/>
	);
}

function EmptyContent({ className, ...props }: React.ComponentProps<"div">) {
	return (
		<div
			data-slot="empty-content"
			className={cn(
				"flex w-full max-w-full min-w-0 flex-col items-center gap-2.5 text-sm text-balance",
				className,
			)}
			{...props}
		/>
	);
}

export { Empty, EmptyHeader, EmptyTitle, EmptyDescription, EmptyContent };
