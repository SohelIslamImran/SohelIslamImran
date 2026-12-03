import { useState, type CSSProperties } from "react";
import { cn } from "../lib/utils";
import { accentOptions, themeModeLabels, useAppearance, useSystemThemeSync } from "./appearance";
import { ThemeModeIcon } from "./ThemeModeIcon";

import AppearancePopover from "./AppearancePanel";

const triggerClassName =
	"pressable relative grid size-11 shrink-0 place-items-center rounded-full border-0 bg-transparent p-0 text-ink-soft outline-hidden hover:bg-ink/6 hover:text-foreground focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring aria-expanded:bg-ink/7 aria-expanded:text-foreground";

/**
 * Appearance popover: theme mode (light / dark / auto) and accent. Sits in the
 * nav dock; the command palette offers the same actions.
 */
export function AccentSwitcher({ className }: { className?: string }) {
	const [open, setOpen] = useState(false);
	const { theme, accent } = useAppearance();
	useSystemThemeSync();
	const currentAccent = accentOptions.find(({ id }) => id === accent) ?? accentOptions[0];
	const label = `Appearance: ${themeModeLabels[theme]} theme, ${currentAccent.name} accent`;
	const icon = (
		<>
			<ThemeModeIcon mode={theme} className="size-[18px]" />
			<span
				className="absolute bottom-[9px] right-[9px] size-2 rounded-full ring-2 ring-paper pointer-fine:in-[.cms-rail-appearance]:right-1 pointer-fine:in-[.cms-rail-appearance]:bottom-1"
				style={{ background: "var(--theme-accent)" } as CSSProperties}
				aria-hidden="true"
			/>
		</>
	);

	return (
		<AppearancePopover
			className={cn(triggerClassName, className)}
			label={label}
			open={open}
			onOpenChange={setOpen}
		>
			{icon}
		</AppearancePopover>
	);
}
