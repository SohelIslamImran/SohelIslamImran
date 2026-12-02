import { useRef, useState, type CSSProperties } from "react";
import { cn } from "../lib/utils";
import { accentOptions, themeModeLabels, useAppearance, useSystemThemeSync } from "./appearance";
import { ThemeModeIcon } from "./ThemeModeIcon";

type AppearancePopoverComponent = typeof import("./AppearancePanel").default;
const loadAppearancePopover = () => import("./AppearancePanel");

const triggerClassName =
	"pressable relative grid size-11 shrink-0 place-items-center rounded-full border-0 bg-transparent p-0 text-ink-soft outline-hidden hover:bg-ink/6 hover:text-foreground focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring aria-expanded:bg-ink/7 aria-expanded:text-foreground";

/**
 * Appearance popover: theme mode (light / dark / auto) and accent. Sits in the
 * nav dock; the command palette offers the same actions.
 *
 * The entry chunk ships a plain button. Base UI's popover (trigger
 * interactions, Floating UI, focus management) loads on first hover, focus,
 * touch, or press. The button stays in place until activation. A press before
 * the module loads opens the popover once it mounts, and focus moves with the
 * trigger.
 */
export function AccentSwitcher({ className }: { className?: string }) {
	const [AppearancePopover, setPopover] = useState<AppearancePopoverComponent | null>(null);
	const [open, setOpen] = useState(false);
	const [loadFailed, setLoadFailed] = useState(false);
	const loading = useRef(false);
	const loaded = useRef<AppearancePopoverComponent | null>(null);
	const activationRequested = useRef(false);

	const commit = () => {
		const popover = loaded.current;
		if (!popover || !activationRequested.current) return;
		setPopover(() => popover);
	};
	const arm = () => {
		if (loading.current || loaded.current) return;
		loading.current = true;
		void loadAppearancePopover().then(
			({ default: popover }) => {
				loading.current = false;
				loaded.current = popover;
				setLoadFailed(false);
				commit();
			},
			() => {
				loading.current = false;
				setLoadFailed(true);
			},
		);
	};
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

	if (AppearancePopover) {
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

	return (
		<>
			<button
				type="button"
				data-slot="popover-trigger"
				className={cn(triggerClassName, className)}
				aria-label={label}
				aria-haspopup="dialog"
				aria-expanded={false}
				title={
					loadFailed ? "Appearance could not load. Reload when connected to try again." : undefined
				}
				onPointerEnter={arm}
				onFocus={arm}
				onTouchStart={arm}
				onClick={() => {
					activationRequested.current = true;
					arm();
					setOpen(true);
					commit();
				}}
			>
				{icon}
			</button>
			{open && loadFailed && (
				<span role="status" className="sr-only">
					Appearance could not load. Reload the page when connected to try again.
				</span>
			)}
		</>
	);
}
