import { chromium } from "playwright";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const origin = process.env.WISP_BENCH_ORIGIN ?? "http://localhost:5763";
if (!["localhost", "127.0.0.1"].includes(new URL(origin).hostname))
	throw Error("Use a local development origin");
const models =
	process.argv.length > 2 ? process.argv.slice(2) : ["whistle", "moonshine", "kirinki"];
const corpusRoot = mkdtempSync(join(tmpdir(), "wisp-asr-"));
const rows = [
	["Aman (English (India))", "Tell me about Kuno."],
	["Daniel (English (UK))", "What has Sohel built with TanStack and Cloudflare Workers?"],
	["Karen (en_AU)", "Hi Wisp, my name is Sohel Islam Imran."],
	["Moira (English (Ireland))", "Take me to the contact section."],
	["Eddy (English (US))", "Show me his open source work."],
	["Aman (English (India))", "How does account linking work in this project?"],
	["Kathy (en_US)", "Tell me more about it."],
	["Eddy (English (UK))", "Um, could you maybe, uh, show me the work?"],
	["Karen (en_AU)", "I want to know whether role based access is enforced on the server."],
	[
		"Aman (English (India))",
		"Please explain the difference between the interface, the API, the data layer, and the security checks.",
	],
	["Samantha (en_US)", "Scroll down."],
	["Daniel (English (UK))", "Is Expo in app updates still maintained?"],
	["Aman (English (India))", "Which project would you recommend for a mobile engineer?"],
	["Daniel (English (UK))", "Can you tell me what he does at Kuno?"],
	["Karen (en_AU)", "Who built this website and how long did it take?"],
	["Moira (English (Ireland))", "Where is he based and is he looking for work?"],
	["Eddy (English (US))", "Go back to the top."],
	["Aman (English (India))", "How did he get started with React Native?"],
	["Kathy (en_US)", "And what was his role there?"],
	["Eddy (English (UK))", "Well I was wondering if you could show me his resume."],
	["Karen (en_AU)", "What happens when a database migration goes wrong?"],
	["Aman (English (India))", "Does Sohel have any open source libraries that people actually use?"],
	["Samantha (en_US)", "Sing to me."],
	["Daniel (English (UK))", "Explain the difference between the two projects."],
].map(([voice, text], id) => ({ voice, text, id }));
function words(text) {
	return text
		.toLowerCase()
		.normalize("NFKD")
		.replace(/[̀-ͯ]/g, "")
		.replace(/[^a-z0-9]+/g, " ")
		.trim()
		.split(/\s+/)
		.filter(Boolean);
}

function score(expected, actual) {
	const a = words(expected);
	const b = words(actual);
	const table = Array.from({ length: a.length + 1 }, () =>
		Array.from({ length: b.length + 1 }, () => ({ cost: 0, del: 0 })),
	);
	for (let i = 1; i <= a.length; i++) {
		table[i][0] = { cost: i, del: i };
	}
	for (let j = 1; j <= b.length; j++) table[0][j] = { cost: j, del: 0 };
	for (let i = 1; i <= a.length; i++) {
		for (let j = 1; j <= b.length; j++) {
			const same = a[i - 1] === b[j - 1];
			const sub = { cost: table[i - 1][j - 1].cost + (same ? 0 : 1), del: table[i - 1][j - 1].del };
			const deletion = { cost: table[i - 1][j].cost + 1, del: table[i - 1][j].del + 1 };
			const insertion = { cost: table[i][j - 1].cost + 1, del: table[i][j - 1].del };
			table[i][j] = [sub, deletion, insertion].sort((x, y) => x.cost - y.cost)[0];
		}
	}
	const result = table[a.length][b.length];
	return { words: a.length, errors: result.cost, deletions: result.del };
}

const browser = await chromium.launch({
	args: ["--use-angle=metal", "--enable-gpu", "--ignore-gpu-blocklist"],
});
try {
	for (const { id, voice, text } of rows) {
		const file = join(corpusRoot, String(id));
		for (const cmd of [
			["say", "-v", voice, "-o", file + ".aiff", text],
			[
				"ffmpeg",
				"-loglevel",
				"error",
				"-i",
				file + ".aiff",
				"-ar",
				"16000",
				"-ac",
				"1",
				file + ".wav",
			],
		]) {
			const result = Bun.spawnSync(cmd);
			if (result.exitCode !== 0) throw Error(result.stderr.toString());
		}
	}
	for (const model of models) {
		const page = await browser.newPage();
		await page.route("**/api/wisp/config", (route) =>
			route.fulfill({
				status: 200,
				contentType: "application/json",
				body: JSON.stringify({ enabled: false }),
			}),
		);
		await page.goto(new URL("/robots.txt", origin).href, { waitUntil: "domcontentloaded" });
		const loaded = await page.evaluate(async (model) => {
			const { LocalEars } = await import("/src/components/wisp/local-ears.ts");
			const ears = new LocalEars(model);
			const started = performance.now();
			await ears.prepare();
			if (!ears.ready) throw new Error(model + " failed to load: " + ears.state);
			globalThis.__benchEars = ears;
			return { loadMs: performance.now() - started };
		}, model);
		const output = [];
		for (const row of rows) {
			const bytes = Buffer.from(
				await Bun.file(`${corpusRoot}/${row.id}.wav`).arrayBuffer(),
			).toString("base64");
			const result = await page.evaluate(async (bytes) => {
				const ears = globalThis.__benchEars;
				const audio = new AudioContext({ sampleRate: 16_000 });
				const data = Uint8Array.from(atob(bytes), (char) => char.charCodeAt(0));
				const decoded = await audio.decodeAudioData(data.buffer);
				const samples = decoded.getChannelData(0).slice();
				const started = performance.now();
				const text = await ears.hear(samples);
				await audio.close();
				return { text, hearMs: performance.now() - started };
			}, bytes);
			const actual = result.text ?? "";
			output.push({ ...row, hearMs: result.hearMs, actual, ...score(row.text, actual) });
		}
		const total = (key) => output.reduce((sum, row) => sum + row[key], 0);
		const times = output.map((row) => row.hearMs).sort((a, b) => a - b);
		const middle = Math.floor(times.length / 2);
		console.log(
			JSON.stringify({
				model,
				loadMs: Math.round(loaded.loadMs),
				wer: total("errors") / total("words"),
				errors: total("errors"),
				deletions: total("deletions"),
				words: total("words"),
				medianMs: (times[middle] + times[middle - 1]) / 2,
				output,
			}),
		);
		await page.close();
	}
} finally {
	await browser.close();
	rmSync(corpusRoot, { recursive: true, force: true });
}
