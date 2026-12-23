import { cp, mkdir, rm } from "node:fs/promises";

const out = "dist";
await rm(out, { recursive: true, force: true });
await mkdir(`${out}/fonts`, { recursive: true });
const result = await Bun.build({ entrypoints: ["src/main.ts"], outdir: out, minify: false, target: "browser", naming: "main.js" });
if (!result.success) {
	console.error(result.logs);
	process.exit(1);
}
await cp("index.html", `${out}/index.html`);
await cp("styles.css", `${out}/styles.css`);
const fonts: [string, string][] = [
	["@fontsource/instrument-serif/files/instrument-serif-latin-400-normal.woff2", "instrument-serif-400.woff2"],
	["@fontsource/instrument-serif/files/instrument-serif-latin-400-italic.woff2", "instrument-serif-400-italic.woff2"],
	["@fontsource-variable/geist/files/geist-latin-wght-normal.woff2", "geist.woff2"],
	["@fontsource-variable/geist-mono/files/geist-mono-latin-wght-normal.woff2", "geist-mono.woff2"],
];
for (const [from, to] of fonts) await cp(`node_modules/${from}`, `${out}/fonts/${to}`);
console.log("built", result.outputs.map((o) => o.path));
