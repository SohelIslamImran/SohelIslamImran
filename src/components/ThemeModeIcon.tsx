import { cn } from "../lib/utils";
import type { ThemeMode } from "./appearance";

export function ThemeModeIcon({ mode, className }: { mode: ThemeMode; className?: string }) {
	const iconClassName = cn(
		"size-4 fill-none stroke-current stroke-[1.6] [stroke-linecap:round] [stroke-linejoin:round]",
		className,
	);
	if (mode === "light") {
		return (
			<svg className={iconClassName} viewBox="0 0 20 20" aria-hidden="true">
				<circle cx="10" cy="10" r="3.25" />
				<path d="M10 1.75v2M10 16.25v2M1.75 10h2M16.25 10h2M4.17 4.17l1.42 1.42M14.41 14.41l1.42 1.42M15.83 4.17l-1.42 1.42M5.59 14.41l-1.42 1.42" />
			</svg>
		);
	}
	if (mode === "dark") {
		return (
			<svg className={iconClassName} viewBox="0 0 20 20" aria-hidden="true">
				<path d="M16.75 12.44A7 7 0 0 1 7.56 3.25a7 7 0 1 0 9.19 9.19Z" />
			</svg>
		);
	}
	return (
		<svg className={iconClassName} viewBox="0 0 20 20" aria-hidden="true">
			<circle cx="10" cy="10" r="7.25" />
			<path d="M10 2.75v14.5" />
			<path d="M10 2.75a7.25 7.25 0 0 1 0 14.5Z" className="fill-current stroke-none" />
		</svg>
	);
}
