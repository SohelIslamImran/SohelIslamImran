import { mkdir, writeFile } from "node:fs/promises";
import { chromium } from "playwright";

type Bake = { no: number; mode: string; reached: Record<string, number>; edges: [string, string][]; at: number; stamp: [number, number]; view: { x: number; y: number; r: number } };

const plates: { no: number; mode: "work" | "tokyo"; frames: number }[] = [
	{ no: 1774, mode: "work", frames: 1000 },
	{ no: 42, mode: "work", frames: 1000 },
	{ no: 3, mode: "work", frames: 1000 },
	{ no: 2010, mode: "tokyo", frames: 1000 },
];

const server = Bun.serve({
	port: 0,
	async fetch(request) {
		const path = new URL(request.url).pathname;
		const file = Bun.file(`dist${path === "/" ? "/index.html" : path}`);
		return (await file.exists()) ? new Response(file) : new Response("", { status: 404 });
	},
});

await mkdir("specimens", { recursive: true });
const browser = await chromium.launch({
	executablePath: process.env.FORAGE_CHROMIUM,
	args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"],
});
const index: (Omit<Bake, "view"> & { file: string })[] = [];
for (const plate of plates) {
	const page = await browser.newPage({ viewport: { width: 1600, height: 1300 } });
	page.setDefaultTimeout(0);
	await page.goto(`http://localhost:${server.port}/?capture#specimen-${plate.no}`);
	await page.addStyleTag({ content: "body > :not(#plate) { visibility: hidden !important; }" });
	const result = await page.evaluate(
		({ mode, frames }) => {
			const forage = (window as unknown as { forage: { setMode: (m: string) => void; advance: (n: number) => void; bake: () => Bake } }).forage;
			if (mode === "tokyo") forage.setMode("tokyo");
			for (let i = 0; i < frames; i += 100) forage.advance(100);
			return forage.bake();
		},
		{ mode: plate.mode, frames: plate.frames },
	);
	const file = `${plate.mode}-${String(plate.no).padStart(4, "0")}.jpg`;
	const { x, y, r } = result.view;
	await page.screenshot({ path: `specimens/${file}`, type: "jpeg", quality: 86, clip: { x: x - r, y: y - r, width: r * 2, height: r * 2 } });
	const round = (v: number) => Math.round(v * 10) / 10;
	const reached = Object.fromEntries(Object.entries(result.reached).filter(([, h]) => h >= 0).map(([id, h]) => [id, round(h)]));
	index.push({ no: result.no, mode: plate.mode, reached, edges: result.edges, at: round(result.at), stamp: [Math.round(result.stamp[0] * 100) / 100, Math.round(result.stamp[1] * 100) / 100], file });
	console.log(file, result.at);
	await page.close();
}
await writeFile("specimens/index.json", `${JSON.stringify(index, null, "\t")}\n`);
await browser.close();
server.stop();
