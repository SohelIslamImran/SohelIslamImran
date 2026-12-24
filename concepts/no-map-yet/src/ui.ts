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
		el("p", { class: "lede" }, p.line),
		...p.body.map((t) => el("p", { class: "more" }, t)),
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
		el("p", { class: "intro-role" }, `${person.role} at Kuno \u00b7 maintainer of expo-in-app-updates`),
		el("h1", { id: "intro-name" }, person.name),
		el("p", { class: "intro-pitch" }, person.pitch),
		el("p", { class: "intro-line" }, "There is no map of this place yet. Walk, and you\u2019ll draw one."),
		el(
			"div",
			{ class: "intro-actions" },
			el("button", { type: "button", class: "primary", "data-begin": "sound" }, "Begin with sound"),
			el("button", { type: "button", "data-begin": "quiet" }, "Begin quietly"),
		),
		el(
			"p",
			{ class: "intro-alt" },
			el("button", { type: "button", class: "text", "data-page": "" }, "Read it as a page"),
			el("a", { href: person.resume, ...external(person.resume) }, "R\u00e9sum\u00e9"),
			el("a", { href: `mailto:${person.email}` }, person.email),
		),
		el("p", { class: "intro-resume", hidden: "" }),
	);
	const header = el(
		"header",
		{ class: "bar", inert: "" },
		el("p", { class: "who" }, el("strong", {}, person.name), el("span", {}, person.role)),
		el(
			"div",
			{ class: "tools" },
			el("button", { type: "button", "data-contact": "" }, "Contact"),
			el("a", { class: "pill", href: person.resume, ...external(person.resume) }, "R\u00e9sum\u00e9"),
			el("button", { type: "button", "data-atlas": "", "aria-pressed": "false", "aria-keyshortcuts": "M" }, "Atlas", el("kbd", { "aria-hidden": "true" }, "M")),
			el("button", { type: "button", "data-sound": "", "aria-pressed": "false" }, "Sound"),
			el("button", { type: "button", "data-page": "" }, "Page"),
		),
	);
	const legendList = el(
		"ol",
		{ class: "legend-list", id: "places", hidden: "" },
		...places.map((p) =>
			el(
				"li",
				{},
				el(
					"button",
					{ type: "button", "data-go": p.id, class: p.optional ? "unknown optional" : "unknown" },
					el("span", { class: "k" }, p.key),
					el("span", { class: "n" }, p.name),
					el("span", { class: "s" }, p.optional ? "off the trail" : "uncharted"),
				),
			),
		),
	);
	const legend = el(
		"nav",
		{ class: "legend", "aria-label": "Places on the map", inert: "" },
		el(
			"div",
			{ class: "legend-head" },
			el("canvas", { class: "mini", width: "176", height: "246", "aria-hidden": "true" }),
			el(
				"div",
				{ class: "legend-row" },
				el("p", { class: "surveyed" }, el("strong", {}, "0 of 7"), " charted"),
				el(
					"button",
					{ type: "button", class: "places-toggle", "aria-expanded": "false", "aria-controls": "places" },
					"Places",
				),
			),
		),
		legendList,
		el(
			"div",
			{ class: "legend-more" },
			el("button", { type: "button", "data-sound": "", "aria-pressed": "false" }, "Sound"),
		),
		el(
			"div",
			{ class: "legend-foot" },
			el("button", { type: "button", "data-next": "", "aria-keyshortcuts": "N" }, "Next place", el("kbd", { "aria-hidden": "true" }, "N")),
			el("button", { type: "button", "data-guide": "", "aria-pressed": "false" }, "Guide me"),
		),
		el(
			"div",
			{ class: "legend-links" },
			el("button", { type: "button", class: "text", "data-page": "" }, "Read all 7 places"),
			el("button", { type: "button", class: "text", "data-reset": "" }, "Erase my map"),
		),
	);
	const panel = el("aside", { class: "panel", role: "region", hidden: "", inert: "" });
	const hint = el(
		"p",
		{ class: "hint", hidden: "" },
		el("span", { class: "fine" }, "Click the ground to walk"),
		el("span", { class: "fine" }, "Drag to turn"),
		el("span", { class: "fine" }, "Scroll to follow the trail"),
		el("span", { class: "coarse" }, "Tap the ground to walk"),
		el("span", { class: "coarse" }, "Drag to turn"),
		el("span", { class: "keys" }, "WASD or arrows \u00b7 1\u20137 to travel \u00b7 M atlas"),
	);
	const labels = el("div", { class: "labels", "aria-hidden": "true" });
	const cartouche = el(
		"div",
		{ class: "cartouche", "aria-hidden": "true" },
		el("p", { class: "c-title" }, "A survey of the work of ", el("em", {}, person.name)),
		el("p", { class: "c-meta" }),
		el(
			"div",
			{ class: "c-scale" },
			el("span", { class: "c-bar" }),
			el("span", {}, "100 paces"),
			el("span", { class: "c-north" }, "N \u2191"),
		),
	);
	const finale = el(
		"section",
		{ class: "finale", hidden: "", "aria-labelledby": "finale-title" },
		el("h2", { id: "finale-title" }, "That\u2019s the map so far."),
		el(
			"p",
			{},
			"From a phone and a question to a lead role in five years, and the land past this beacon is still blank. If you\u2019re building something that has to hold up end to end, I\u2019d like to help survey it.",
		),
		el(
			"p",
			{ class: "links" },
			el("a", { href: `mailto:${person.email}` }, "Email me"),
			el("a", { href: person.resume, ...external(person.resume) }, "R\u00e9sum\u00e9"),
			el("button", { type: "button", "data-copy": person.email }, "Copy address"),
		),
		el("button", { type: "button", class: "text", "data-finale-close": "" }, "Keep exploring"),
	);
	const page = el(
		"article",
		{ class: "page", hidden: "", "aria-label": "The whole map, as a page" },
		el(
			"header",
			{},
			el("p", { class: "era" }, person.role),
			el("div", { class: "name-slot" }),
			el("p", { class: "intro-pitch" }, person.pitch),
			el(
				"p",
				{ class: "links" },
				el("button", { type: "button", "data-world": "" }, "Back to the world"),
				el("a", { href: person.resume, ...external(person.resume) }, "R\u00e9sum\u00e9"),
				el("a", { href: `mailto:${person.email}` }, "Email"),
			),
		),
		...places.map((p) => el("section", { id: `page-${p.id}` }, noteBody(p, "h2"))),
	);
	const toast = el("p", { class: "toast", hidden: "", "aria-hidden": "true" });
	root.append(intro, header, legend, panel, finale, page, hint, toast, labels, cartouche, live);
	return { intro, header, panel, legend, legendList, hint, labels, page, live, toast, cartouche, finale };
}

export type UI = ReturnType<typeof buildUI>;

export function showPanel(ui: UI, p: Place | null) {
	if (!p) {
		ui.panel.hidden = true;
		ui.panel.dataset.place = "";
		return false;
	}
	if (ui.panel.dataset.place === p.id && !ui.panel.hidden) return false;
	const body = el("div", { class: "panel-body", tabindex: "0" }, noteBody(p));
	ui.panel.replaceChildren(
		el("button", { type: "button", class: "close", "aria-label": "Close field note", "data-close": "" }, "\u00d7"),
		body,
		el("button", { type: "button", class: "expand", "data-expand": "", "aria-expanded": "false" }, "Read the note"),
	);
	ui.panel.setAttribute("aria-label", `Field note: ${p.name}`);
	ui.panel.classList.remove("open");
	ui.panel.dataset.place = p.id;
	ui.panel.hidden = false;
	ui.panel.querySelector(".title")?.setAttribute("tabindex", "-1");
	ui.panel.classList.remove("rise");
	void ui.panel.offsetWidth;
	ui.panel.classList.add("rise");
	return true;
}

const optionalIds = new Set(places.filter((p) => p.optional).map((p) => p.id));

export function markLegend(ui: UI, id: string, state: "known" | "here" | "unknown") {
	const b = ui.legendList.querySelector<HTMLButtonElement>(`[data-go="${id}"]`);
	if (!b) return;
	const optional = optionalIds.has(id);
	b.className = state === "unknown" ? (optional ? "unknown optional" : "unknown") : state === "here" ? "known here" : "known";
	b.querySelector(".s")!.textContent =
		state === "here" ? "you are here" : state === "known" ? "charted" : optional ? "off the trail" : "uncharted";
	if (state === "here") b.setAttribute("aria-current", "location");
	else b.removeAttribute("aria-current");
}
