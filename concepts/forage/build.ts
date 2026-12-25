import { existsSync } from "node:fs";
import { cp, mkdir, rm } from "node:fs/promises";

const out = "dist";
await rm(out, { recursive: true, force: true });
await mkdir(`${out}/fonts`, { recursive: true });
const result = await Bun.build({ entrypoints: ["src/main.ts"], outdir: out, minify: false, target: "browser", naming: "main.js" });
if (!result.success) {
	console.error(result.logs);
	process.exit(1);
}
const { specimens, person } = await import("./src/content.ts");
const esc = (t: string) => t.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const text = [
	`<header><button id="text-close" type="button">Back to the dish</button><h1 id="text-title">${esc(person.name)}</h1><p>Lead Full Stack Engineer. ${esc(person.line)}</p><p>${esc(person.proof)}</p></header>`,
	...specimens.map(
		(s) =>
			`<section><p class="kicker">${esc(s.no)} · ${esc(s.kicker)}</p><h3>${esc(s.name)}: ${esc(s.title)}</h3>${s.body.map((p) => `<p>${esc(p)}</p>`).join("")}${s.facts ? `<ul>${s.facts.map((f) => `<li>${esc(f.value)}: ${esc(f.label)}</li>`).join("")}</ul>` : ""}${s.across ? `<ul>${s.across.map((a) => `<li>${esc(a.title)}: ${esc(a.text)}</li>`).join("")}</ul>` : ""}${s.quote ? `<blockquote>${esc(s.quote)}</blockquote>` : ""}${s.links ? `<p>${s.links.map((l) => `<a href="${esc(l.href)}">${esc(l.label)}</a>`).join(" · ")}</p>` : ""}</section>`,
	),
].join("\n");
const html = (await Bun.file("index.html").text()).replace("<!--TEXT-->", text);
await Bun.write(`${out}/index.html`, html);
await cp("styles.css", `${out}/styles.css`);
const fonts: [string, string][] = [
	["@fontsource/instrument-serif/files/instrument-serif-latin-400-normal.woff2", "instrument-serif-400.woff2"],
	["@fontsource/instrument-serif/files/instrument-serif-latin-400-italic.woff2", "instrument-serif-400-italic.woff2"],
	["@fontsource-variable/geist/files/geist-latin-wght-normal.woff2", "geist.woff2"],
	["@fontsource-variable/geist-mono/files/geist-mono-latin-wght-normal.woff2", "geist-mono.woff2"],
];
await Promise.all(fonts.map(([from, to]) => cp(`node_modules/${from}`, `${out}/fonts/${to}`)));
if (existsSync("specimens")) await cp("specimens", `${out}/specimens`, { recursive: true });
console.log("built", result.outputs.map((o) => o.path));
