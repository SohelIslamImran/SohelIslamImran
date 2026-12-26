import { Button as ButtonPrimitive } from "@base-ui/react/button";
import { cva, type VariantProps } from "class-variance-authority";

import { cn } from "@/lib/utils";

const buttonVariants = cva(
	"group/button relative inline-flex min-w-0 max-w-full shrink-0 items-center justify-center rounded-full border border-transparent bg-clip-padding font-medium tracking-[-0.01em] whitespace-normal select-none outline-hidden transition-[transform,translate,scale,rotate,background-color,border-color,box-shadow,color,opacity] duration-(--motion-control) ease-trace focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-[3px] focus-visible:outline-ring hover:-translate-y-px active:translate-y-0 active:scale-[.97] active:duration-(--motion-press) motion-reduce:hover:translate-y-0 [&_:is([data-arrow],[data-icon=inline-end])]:transition-transform [&_:is([data-arrow],[data-icon=inline-end])]:duration-(--motion-control) [&_:is([data-arrow],[data-icon=inline-end])]:ease-trace hover:[&_:is([data-arrow],[data-icon=inline-end])]:translate-x-[3px] motion-reduce:hover:[&_:is([data-arrow],[data-icon=inline-end])]:translate-x-0 disabled:pointer-events-none disabled:opacity-45 aria-disabled:pointer-events-none aria-disabled:opacity-45 aria-invalid:border-destructive aria-invalid:outline-destructive [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4 wrap-anywhere",
	{
		variants: {
			variant: {
				default:
					"bg-primary text-primary-foreground before:pointer-events-none before:absolute before:inset-0 before:rounded-[inherit] before:bg-[radial-gradient(120%_90%_at_50%_0%,rgb(255_255_255/0.2),transparent_62%)] before:opacity-0 before:transition-opacity before:duration-(--motion-control) hover:before:opacity-100 shadow-[0_1px_2px_var(--theme-shadow-soft),0_8px_22px_var(--theme-accent-shadow),inset_0_1px_rgb(255_255_255/0.18)] hover:bg-[color-mix(in_srgb,var(--theme-accent)_88%,var(--theme-ink))] hover:shadow-[0_2px_4px_var(--theme-shadow-soft),0_14px_32px_var(--theme-accent-shadow),inset_0_1px_rgb(255_255_255/0.24)] active:shadow-[0_1px_2px_var(--theme-shadow-soft),0_4px_12px_var(--theme-accent-shadow),inset_0_1px_rgb(255_255_255/0.12)] dark:hover:bg-[color-mix(in_srgb,var(--theme-accent)_86%,white)]",
				ink: "bg-foreground text-background shadow-[0_1px_2px_var(--theme-shadow-soft),0_8px_22px_var(--theme-shadow)] hover:shadow-[0_2px_4px_var(--theme-shadow-soft),0_14px_32px_var(--theme-shadow)] hover:bg-[color-mix(in_srgb,var(--theme-ink)_86%,var(--theme-paper))]",
				outline:
					"border-line-strong bg-surface-solid text-foreground shadow-control hover:border-ink/28 hover:bg-surface-raised hover:shadow-[0_1px_2px_var(--theme-shadow-soft),0_10px_24px_var(--theme-shadow)] aria-expanded:bg-muted",
				secondary: "bg-ink/6 text-foreground hover:bg-ink/10 aria-expanded:bg-ink/10",
				ghost:
					"text-ink-soft hover:translate-y-0 hover:bg-ink/6 hover:text-foreground aria-expanded:bg-ink/6 aria-expanded:text-foreground",
				destructive:
					"bg-destructive/12 text-destructive hover:bg-destructive/18 focus-visible:outline-destructive",
				link: "rounded-md px-0 text-primary-text underline-offset-4 hover:translate-y-0 hover:underline active:scale-100",
			},
			size: {
				default:
					"min-h-11 gap-2 px-5 text-[15px] has-data-[icon=inline-end]:pr-4 has-data-[icon=inline-start]:pl-4",
				xs: "min-h-7 gap-1 px-2.5 text-xs has-data-[icon=inline-end]:pr-2 has-data-[icon=inline-start]:pl-2 [&_svg:not([class*='size-'])]:size-3",
				sm: "min-h-9 gap-1.5 px-3.5 text-[13px] has-data-[icon=inline-end]:pr-2.5 has-data-[icon=inline-start]:pl-2.5 [&_svg:not([class*='size-'])]:size-3.5",
				lg: "min-h-[52px] gap-2 px-6 text-base has-data-[icon=inline-end]:pr-5 has-data-[icon=inline-start]:pl-5",
				icon: "size-11",
				"icon-xs": "size-7 [&_svg:not([class*='size-'])]:size-3",
				"icon-sm": "size-9",
				"icon-lg": "size-[52px]",
			},
		},
		defaultVariants: {
			variant: "default",
			size: "default",
		},
	},
);

function Button({
	className,
	variant = "default",
	size = "default",
	...props
}: ButtonPrimitive.Props & VariantProps<typeof buttonVariants>) {
	return (
		<ButtonPrimitive
			data-slot="button"
			className={cn(buttonVariants({ variant, size, className }))}
			{...props}
		/>
	);
}

export { Button, buttonVariants };
