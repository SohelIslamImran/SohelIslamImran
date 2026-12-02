import type { ReactNode } from "react";
import {
	accentOptions,
	applyAccent,
	applyThemeMode,
	themeModeLabels,
	themeModes,
	useAppearance,
	type ThemeMode,
} from "./appearance";
import { ThemeModeIcon } from "./ThemeModeIcon";
import { Popover, PopoverContent, PopoverHeader, PopoverTitle, PopoverTrigger } from "./ui/popover";
import { MenuIndicator, MenuSurface } from "./ui/portfolio";

interface AppearancePopoverProps {
	className: string;
	label: string;
	open: boolean;
	onOpenChange: (open: boolean) => void;
	children: ReactNode;
}

/**
 * The appearance popover with its trigger. `AccentSwitcher` loads it on first
 * hover, focus, touch, or press, so Base UI's popover and Floating UI stay out
 * of the entry chunk, and renders it in place of its placeholder button.
 */
export default function AppearancePopover({
	className,
	label,
	open,
	onOpenChange,
	children,
}: AppearancePopoverProps) {
	const { theme, resolvedTheme, accent, transitioning } = useAppearance();

	// The popover trigger may move focus during the reveal; hand it back after.
	const selectTheme = (mode: ThemeMode, source: HTMLButtonElement) => {
		if (transitioning || mode === theme) return;
		void applyThemeMode(mode, source).then(() => {
			if (source.isConnected && document.activeElement !== source) {
				source.focus({ preventScroll: true });
			}
		});
	};

	const currentAccent = accentOptions.find(({ id }) => id === accent) ?? accentOptions[0];
	const swatch = (option: (typeof accentOptions)[number]) =>
		resolvedTheme === "dark" ? option.darkColor : option.color;

	return (
		<Popover open={open} onOpenChange={(next) => onOpenChange(next)}>
			<PopoverTrigger className={className} aria-label={label} aria-haspopup="dialog">
				{children}
			</PopoverTrigger>
			{/* Fixed, like the dock it opens from, so scrolling never moves it. */}
			<PopoverContent
				align="end"
				sideOffset={12}
				positionMethod="fixed"
				className="appearance-pop w-auto rounded-none border-0 bg-transparent p-0 shadow-none ring-0 data-[ending-style]:animate-none data-[starting-style]:animate-none"
			>
				<MenuSurface className="flex w-[min(300px,calc(100vw-24px))] flex-col gap-3 p-3">
					<PopoverHeader className="sr-only">
						<PopoverTitle>Appearance</PopoverTitle>
					</PopoverHeader>
					<p className="mono-label px-1 pt-0.5 text-muted-foreground" aria-hidden="true">
						Theme
					</p>
					<div
						className="grid grid-cols-3 gap-1 rounded-[18px] bg-ink/5 p-1"
						role="group"
						aria-label="Theme"
					>
						{themeModes.map((mode) => (
							<button
								key={mode}
								type="button"
								aria-pressed={theme === mode}
								aria-disabled={transitioning || undefined}
								className="pressable relative flex min-h-11 items-center justify-center gap-1.5 rounded-[14px] border-0 bg-transparent px-2 text-[13px] font-medium text-muted-foreground outline-hidden hover:text-foreground focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring aria-pressed:text-foreground aria-disabled:pointer-events-none"
								onClick={(event) => selectTheme(mode, event.currentTarget)}
							>
								{theme === mode ? (
									<MenuIndicator
										className="rounded-[14px] bg-surface-raised shadow-raised"
										layoutId="appearance-mode-indicator"
										transition={{ type: "spring", duration: 0.3, bounce: 0 }}
									/>
								) : null}
								<span className="relative z-1">
									<ThemeModeIcon mode={mode} />
								</span>
								<span className="relative z-1">{themeModeLabels[mode]}</span>
							</button>
						))}
					</div>
					<p className="mono-label flex items-baseline justify-between px-1 pt-1 text-muted-foreground">
						<span aria-hidden="true">Accent</span>
						<span className="normal-case tracking-normal text-foreground" aria-hidden="true">
							{currentAccent.name}
						</span>
					</p>
					<div
						className="grid grid-cols-6 justify-items-center"
						role="group"
						aria-label="Accent color"
					>
						{accentOptions.map((option) => (
							<button
								key={option.id}
								type="button"
								aria-label={option.name}
								aria-pressed={accent === option.id}
								aria-disabled={transitioning || undefined}
								className="pressable group/swatch grid size-11 place-items-center rounded-full border-0 bg-transparent p-0 outline-hidden focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-ring aria-disabled:pointer-events-none"
								onClick={(event) => {
									if (transitioning || accent === option.id) return;
									const source = event.currentTarget;
									void applyAccent(option.id, source)
										.then(() => {
											if (source.isConnected && document.activeElement !== source) {
												source.focus({ preventScroll: true });
											}
										})
										.catch((error: unknown) => console.error("Could not change the accent", error));
								}}
							>
								<span
									className="grid size-[26px] place-items-center rounded-full shadow-[inset_0_0_0_1px_rgb(0_0_0/0.12)] transition-[scale,box-shadow] duration-200 ease-trace group-hover/swatch:scale-110 group-aria-pressed/swatch:shadow-[0_0_0_2px_var(--theme-surface-solid),0_0_0_3.5px_currentColor]"
									style={{ background: swatch(option), color: swatch(option) }}
									aria-hidden="true"
								>
									{accent === option.id ? (
										<svg
											viewBox="0 0 16 16"
											className="size-3 fill-none stroke-white stroke-[2.2] [stroke-linecap:round] [stroke-linejoin:round] dark:stroke-[#0a0a0c]"
										>
											<path d="m4 8.4 2.6 2.4L12 5.4" />
										</svg>
									) : null}
								</span>
							</button>
						))}
					</div>
				</MenuSurface>
			</PopoverContent>
		</Popover>
	);
}
