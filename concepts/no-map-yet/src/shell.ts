import { places } from "./content";
import { buildUI } from "./ui";

export const storeKey = "no-map-yet:v1";
export type Saved = { mask?: string; trail?: string; found?: string[]; x?: number; z?: number; yaw?: number; at?: string };

function load(): Saved {
	try {
		return JSON.parse(localStorage.getItem(storeKey) ?? "{}") as Saved;
	} catch {
		return {};
	}
}

export const app = document.getElementById("app")!;
export const ui = buildUI(app);
export const saved = load();
export const byId = new Map(places.map((p) => [p.id, p]));

export function setPage(on: boolean) {
	document.documentElement.classList.toggle("page-mode", on);
	ui.page.hidden = !on;
	const begun = document.body.dataset.begun === "1";
	for (const n of [ui.header, ui.legend, ui.panel, ui.finale]) n.inert = on || !begun;
	ui.intro.inert = on;
	document.querySelector<HTMLElement>("canvas.world")?.toggleAttribute("inert", on);
	const h = document.getElementById("intro-name")!;
	if (on) ui.page.querySelector(".name-slot")!.append(h);
	else ui.intro.querySelector(".intro-role")!.after(h);
	if (on) {
		ui.intro.hidden = true;
		h.setAttribute("tabindex", "-1");
		h.focus();
		scrollTo(0, 0);
	}
}
