import { CONTENT, EMAIL } from "./memories";

const esc = (s: string) =>
	s
		.replaceAll("&", "&amp;")
		.replaceAll("<", "&lt;")
		.replaceAll(">", "&gt;")
		.replaceAll('"', "&quot;");

const ext = (href: string, label: string, kind = "link") =>
	`<a class="pebble" data-kind="${kind}" href="${esc(href)}"${href.startsWith("mailto:") ? "" : ' target="_blank" rel="noopener"'}>${esc(label)}</a>`;

export function renderSheet(root: HTMLElement) {
	const c = CONTENT;
	const featured = c.projects.filter((p) => p.featured || ["sdm", "gphotos"].includes(p.id));
	const proof = c.hero.metrics;
	const quote = c.testimonials[0];
	root.innerHTML = `
<div class="sheet__inner">
	<button class="pebble sheet__close" type="button" data-close>Back to the water</button>
	<h2 id="sheet-title">${esc(c.identity.name)}<span class="home-dot" data-sheet-dot aria-hidden="true"></span></h2>
	<p class="sheet__role">${esc(c.identity.role)} at Kuno · ${esc(c.identity.location)}, UTC+6 · Remote since 2021 · ${esc(c.identity.availability)}</p>
	<p class="sheet__lede">${esc(c.hero.intro.replace("I'm Sohel. ", ""))}</p>
	<div class="sheet__contact">
		${ext(`mailto:${EMAIL}`, EMAIL, "mail")}
		${c.contact.links.map((l) => ext(l.href, l.label)).join("")}
		${window.self === window.top ? '<button class="pebble" type="button" data-print>Print or save as PDF</button>' : ""}
	</div>

	<div class="sheet__proof">
		${proof
			.map(
				(m) =>
					`<a href="${esc(m.href ?? "")}" target="_blank" rel="noopener"><strong>${esc(m.value)}</strong><span>${esc(m.label)}</span></a>`,
			)
			.join("")}
	</div>
	${
		quote
			? `<blockquote class="sheet__quote"><p>“${esc(quote.quote)}”</p><footer>${esc(quote.author)}, ${esc(quote.role)}, ${esc(quote.date ?? "")}</footer></blockquote>`
			: ""
	}

	<h3>Experience</h3>
	${c.experience
		.map(
			(e) => `<article class="sheet__item">
		<div class="sheet__when">${esc(e.period)}</div>
		<div>
			<h4>${esc(e.role)} · ${esc(e.company)}</h4>
			<p>${esc(e.summary)}</p>
			${e.highlights.length ? `<ul>${e.highlights.map((h) => `<li>${esc(h)}</li>`).join("")}</ul>` : ""}
		</div>
	</article>`,
		)
		.join("")}

	<h3>Open source and his own apps</h3>
	${featured
		.map(
			(p) => `<article class="sheet__item">
		<div class="sheet__when">${esc(p.year)}<br />${esc(p.status)}</div>
		<div>
			<h4>${esc(p.title)}</h4>
			<p>${esc(p.summary)}</p>
			<ul>${p.highlights
				.slice(0, 3)
				.map((h) => `<li>${esc(h)}</li>`)
				.join("")}</ul>
		</div>
	</article>`,
		)
		.join("")}

	<h3>What he's good at</h3>
	<div class="sheet__caps">
		${c.capabilities.map((k) => `<div><h4>${esc(k.title)}</h4><p>${esc(k.description)}</p></div>`).join("")}
	</div>

	<h3>${esc(c.contact.title)}</h3>
	<p class="sheet__lede">${esc(c.contact.intro)}</p>
	<div class="sheet__contact">${ext(`mailto:${EMAIL}`, `Email ${EMAIL}`, "mail")}</div>
</div>`;
}
