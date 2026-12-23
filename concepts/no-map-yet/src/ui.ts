import { person, places, type Place } from "./content";

type Child = Node | string | null | undefined | false;

export function el<K extends keyof HTMLElementTagNameMap>(
	tag: K,
	attrs: Record<string, string> = {},
	...children: Child[]
) {
	const node = document.createElement(tag);
	for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v);
	for (const c of children) if (c) node.append(c);
	return node;
}

const external = (href: string): Record<string, string> =>
	href.startsWith("http") ? { target: "_blank", rel: "noopener" } : {};

export function noteBody(p: Place, heading: "h2" | "h3" = "h2") {
	const frag = document.createDocumentFragment();
	frag.append(
		el("p", { class: "era" }, `${p.name} · ${p.era}`),
		el(heading, { class: "title" }, p.title),
		...p.body.map((t) => el("p", {}, t)),
	);
	if (p.figures)
		frag.append(
			el(
				"dl",
				{ class: "figures" },
				...p.figures.map((f) => el("div", {}, el("dt", {}, f.value), el("dd", {}, f.label))),
			),
		);
	if (p.points) frag.append(el("ul", { class: "points" }, ...p.points.map((t) => el("li", {}, t))));
	if (p.tags) frag.append(el("p", { class: "tags" }, p.tags.join(" · ")));
	if (p.note) frag.append(el("p", { class: "note" }, p.note));
	if (p.links)
		frag.append(
			el(
				"p",
				{ class: "links" },
				...p.links.map((l) => el("a", { href: l.href, ...external(l.href) }, l.label)),
			),
		);
	if (p.id === "edge")
		frag.append(
			el(
				"p",
				{ class: "mail" },
				el("span", {}, person.email),
				el("button", { type: "button", "data-copy": person.email }, "Copy address"),
			),
		);
	return frag;
}

export function buildUI(root: HTMLElement) {
	const live = el("p", { class: "sr", "aria-live": "polite", id: "live" });
	const intro = el(
		"section",
		{ class: "intro", "aria-labelledby": "intro-name" },
		el("p", { class: "intro-role" }, person.role),
		el("h1", { id: "intro-name" }, person.name),
		el("p", { class: "intro-line" }, "There is no map of this place yet. Walk, and you\u2019ll draw one."),
		el(
			"div",
			{ class: "intro-actions" },
			el("button", { type: "button", class: "primary", "data-begin": "sound" }, "Begin with sound"),
			el("button", { type: "button", "data-begin": "quiet" }, "Begin quietly"),
		),
		el("button", { type: "button", class: "quiet-link", "data-page": "" }, "Read it as a page instead"),
		el("p", { class: "intro-resume", hidden: "" }),
	);
	const header = el(
		"header",
		{ class: "bar" },
		el("p", { class: "who" }, el("strong", {}, person.name), el("span", {}, person.role)),
		el(
			"div",
			{ class: "tools" },
			el("button", { type: "button", "data-atlas": "", "aria-pressed": "false" }, "Atlas", el("kbd", {}, "M")),
			el("button", { type: "button", "data-sound": "", "aria-pressed": "false" }, "Sound"),
			el("button", { type: "button", "data-page": "" }, "Page"),
		),
	);
	const panel = el("aside", { class: "panel", "aria-live": "off", hidden: "" });
	const legendList = el(
		"ol",
		{ class: "legend-list" },
		...places.map((p) =>
			el(
				"li",
				{},
				el(
					"button",
					{ type: "button", "data-go": p.id, class: "unknown" },
					el("span", { class: "k" }, p.key),
					el("span", { class: "n" }, p.name),
					el("span", { class: "s" }, "uncharted"),
				),
			),
		),
	);
	const legend = el(
		"nav",
		{ class: "legend", "aria-label": "Atlas legend" },
		el(
			"div",
			{ class: "legend-head" },
			el("canvas", { class: "mini", width: "176", height: "246", "aria-hidden": "true" }),
			el("p", { class: "surveyed" }, el("strong", {}, "0%"), " surveyed"),
		),
		legendList,
		el(
			"div",
			{ class: "legend-foot" },
			el("button", { type: "button", "data-next": "" }, "Next place", el("kbd", {}, "N")),
			el("button", { type: "button", class: "quiet-link", "data-reset": "" }, "Erase my map"),
		),
	);
	const hint = el(
		"p",
		{ class: "hint", hidden: "" },
		el("span", { class: "fine" }, "Click the ground to walk"),
		el("span", { class: "fine" }, "Drag to turn"),
		el("span", { class: "fine" }, "Scroll to follow the trail"),
		el("span", { class: "coarse" }, "Tap the ground to walk"),
		el("span", { class: "coarse" }, "Drag to turn"),
		el("span", { class: "keys" }, "WASD or arrows · 1\u20137 to travel · M atlas"),
	);
	const labels = el("div", { class: "labels", "aria-hidden": "true" });
	const page = el(
		"article",
		{ class: "page", hidden: "", "aria-label": "The whole map, as a page" },
		el(
			"header",
			{},
			el("p", { class: "era" }, person.role),
			el("h1", {}, person.name),
			el("button", { type: "button", "data-world": "" }, "Back to the world"),
		),
		...places.map((p) => el("section", { id: `page-${p.id}` }, noteBody(p, "h2"))),
	);
	const toast = el("p", { class: "toast", hidden: "" });
	root.append(labels, header, panel, legend, hint, toast, intro, page, live);
	return { intro, header, panel, legend, legendList, hint, labels, page, live, toast };
}

export type UI = ReturnType<typeof buildUI>;

export function showPanel(ui: UI, p: Place | null) {
	if (!p) {
		ui.panel.hidden = true;
		ui.panel.dataset.place = "";
		return;
	}
	if (ui.panel.dataset.place === p.id && !ui.panel.hidden) return;
	ui.panel.replaceChildren(
		el("button", { type: "button", class: "close", "aria-label": "Close field note", "data-close": "" }, "\u00d7"),
		noteBody(p),
	);
	ui.panel.dataset.place = p.id;
	ui.panel.hidden = false;
	ui.panel.classList.remove("rise");
	void ui.panel.offsetWidth;
	ui.panel.classList.add("rise");
}

export function markLegend(ui: UI, id: string, state: "known" | "here" | "unknown") {
	const b = ui.legendList.querySelector<HTMLButtonElement>(`[data-go="${id}"]`);
	if (!b) return;
	const known = state !== "unknown" || b.classList.contains("known");
	b.className = known ? "known" : "unknown";
	if (state === "here") b.classList.add("here");
	b.querySelector(".s")!.textContent = state === "here" ? "you are here" : known ? "charted" : "uncharted";
	if (state === "here") b.setAttribute("aria-current", "location");
	else b.removeAttribute("aria-current");
}
