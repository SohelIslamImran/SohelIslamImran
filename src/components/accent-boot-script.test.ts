import { describe, expect, it, vi } from "bun:test";
import { accentIds, accentBootScript, themeColors, themeModes } from "./AccentSwitcher";

// The switcher's UI imports use the app's "@/" alias, which vitest does not set up.
vi.mock("./ui/popover", () => ({}));
vi.mock("./ui/portfolio", () => ({}));

/** Runs the inline boot script against a minimal stand-in for the page. */
function boot(stored: Record<string, string>, prefersDark = false) {
	const classes = new Set<string>();
	const root = {
		dataset: {} as Record<string, string>,
		classList: {
			toggle: (name: string, on: boolean) => (on ? classes.add(name) : classes.delete(name)),
		},
	};
	let themeColor = "";
	const document = {
		documentElement: root,
		querySelector: () => ({ setAttribute: (_: string, value: string) => (themeColor = value) }),
	};
	const localStorage = { getItem: (key: string) => stored[key] ?? null };
	const matchMedia = () => ({ matches: prefersDark });
	new Function("document", "localStorage", "matchMedia", accentBootScript)(
		document,
		localStorage,
		matchMedia,
	);
	return { dataset: root.dataset, dark: classes.has("dark"), themeColor };
}

describe("accentBootScript", () => {
	it("applies every stored accent and mode the switcher can write", () => {
		for (const accent of accentIds) {
			expect(boot({ "portfolio-accent": accent }).dataset.accent).toBe(accent);
		}
		for (const mode of themeModes) {
			expect(boot({ "portfolio-theme": mode }).dataset.theme).toBe(mode);
		}
	});

	it("ignores unknown values and follows the system theme in auto", () => {
		const page = boot({ "portfolio-accent": "nope", "portfolio-theme": "nope" }, true);
		expect(page.dataset.accent).toBeUndefined();
		expect(page.dataset).toMatchObject({ theme: "auto", themeResolved: "dark" });
		expect(page.dark).toBe(true);
		expect(page.themeColor).toBe(themeColors.dark);
		expect(boot({ "portfolio-theme": "light" }, true).themeColor).toBe(themeColors.light);
	});
});
