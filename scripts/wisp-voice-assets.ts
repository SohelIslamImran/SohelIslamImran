/**
 * Prepares Wisp's on-device voice (Pocket TTS by Kyutai, CC BY 4.0) and ears
 * (Moonshine Base by Useful Sensors, MIT) as static assets:
 * `bun run wisp:voice [folder]`, by default `public/wisp-voice/`.
 * `dev` runs it into `public/`; the deploy commands run it into the built
 * `dist/client/wisp-voice/` after `vite build`, so the build itself stays
 * offline and fast (CI never downloads the model).
 *
 * - Downloads the pinned int8 model files from Hugging Face once (cached in
 *   `node_modules/.cache/wisp-voice`) and verifies their SHA-256.
 * - Splits the built-in voices into one file per voice, so a visitor fetches
 *   ~6 MB for one voice instead of 52 MB for all of them.
 * - Gzips everything (125 MB → ~71 MB on the wire) and cuts files into parts
 *   below Cloudflare's 25 MiB static-asset limit. The browser decompresses
 *   them itself (`local-voice.ts`), so no edge compression is assumed.
 * - Copies the pinned ONNX Runtime web files next to them, so nothing loads
 *   from a third-party CDN at runtime.
 *
 * - The ears get their own folder and `ears.json`, so either can be prepared
 *   (or fail) without the other. The tokenizer is reduced to the list of
 *   token strings the browser needs (`vocab.json`).
 *
 * The output is generated, not committed (`.gitignore`). If a download fails,
 * the build continues without that part: Wisp falls back to its other voices
 * or ears, and this script says so loudly.
 */

import {
	copyFileSync,
	existsSync,
	mkdirSync,
	readFileSync,
	readdirSync,
	rmSync,
	writeFileSync,
} from "node:fs";
import { join, resolve } from "node:path";
import { gzipSync } from "node:zlib";

const REPO = "vlapky/pocket-tts-onnx";
const REVISION = "c469236dbc5f68287fa2fbf175b66de3b80123af";
const LANGUAGE = "english_2026-04";
/** Bump when the asset layout changes; part of every URL, so caches never mix versions. */
const LAYOUT = 1;
const VERSION = `pocket-${REVISION.slice(0, 7)}-${LAYOUT}`;
const ORT_VERSION = "1.20.0";
const PART_BYTES = 20 * 1024 * 1024;

const FILES = {
	"bundle.json": "bab643150f437f37df080a710520ff39ed9ebd9a339f8ebdc739f7eddfc28b3f",
	"tokenizer.model": "d461765ae179566678c93091c5fa6f2984c31bbe990bf1aa62d92c64d91bc3f6",
	"text_conditioner_int8.onnx": "24c0642bff11a4e1435c004d0c2aa6c68e093fadfa35f0f0dba849ac67f25ac3",
	"flow_lm_main_int8.onnx": "f9bd8106b79a0192c1c43399ab938fb24900a95c1c599870d75a884e99000116",
	"flow_lm_flow_int8.onnx": "3dd781ee5abee9e195320bf0106bebd6372a852b3b36352524ee78b40554635d",
	"mimi_decoder_int8.onnx": "3630450a3297a101792a6ac66619ebc70ab916b265e6220c2afaef8b1673f925",
} as const;
const VOICES_FILE = "voices.bin";
const VOICES_SHA = "044364b05514d99f72c63830b0675951137c36f836e1e71bb2546e59b8c6d625";
/** Keep in sync with WISP_POCKET_VOICES in src/lib/wisp/settings.ts. */
const VOICES = ["alba", "azelma", "cosette", "eponine", "fantine"] as const;
const ORT_FILES = ["ort.min.mjs", "ort-wasm-simd-threaded.mjs", "ort-wasm-simd-threaded.wasm"];

const EARS_REPO = "onnx-community/moonshine-base-ONNX";
const EARS_REVISION = "b1e9b6aae3c3c7298f10c3798393fdf38e8fbbad";
const EARS_LAYOUT = 2;
const EARS_VERSION = `moonshine-${EARS_REVISION.slice(0, 7)}-${EARS_LAYOUT}`;
/** The decoder's shape (the model's `config.json`), for its key/value cache. */
const EARS_MODEL = { layers: 8, heads: 8, headDim: 52 };
/** Hugging Face path → published name, with its SHA-256. */
const EARS_FILES = {
	"onnx/encoder_model_quantized.onnx": [
		"encoder.onnx",
		"1dd9ab0a7f987113d30affcba5a068d11c8f90fa0223caa3e491ade431ad9751",
	],
	"onnx/decoder_model_merged_quantized.onnx": [
		"decoder.onnx",
		"cc9f3cd6698a369c6008b41aa60aa3fb3322e7f03c9bdf19d8e6b7200afca4f3",
	],
} as const;
const EARS_TOKENIZER = "tokenizer.json";
const EARS_TOKENIZER_SHA = "7b913404bdd039af4756783218af4440bc07fb7d6d8258d677e34f95b3ec416f";

const root = join(import.meta.dir, "..");
const cacheRoot = join(root, "node_modules/.cache/wisp-voice");
const outRoot = resolve(root, process.argv[2] ?? "public/wisp-voice");

function sha256(bytes: Uint8Array): string {
	return new Bun.CryptoHasher("sha256").update(bytes).digest("hex");
}

async function download(
	repo: string,
	revision: string,
	path: string,
	expected: string,
): Promise<Uint8Array> {
	const name = path.split("/").at(-1)!;
	const cached = join(cacheRoot, revision, name);
	if (existsSync(cached)) {
		const bytes = new Uint8Array(readFileSync(cached));
		if (sha256(bytes) === expected) return bytes;
	}
	const url = `https://huggingface.co/${repo}/resolve/${revision}/${path}`;
	const response = await fetch(url);
	if (!response.ok) throw new Error(`${name}: HTTP ${response.status}`);
	const bytes = new Uint8Array(await response.arrayBuffer());
	const actual = sha256(bytes);
	if (actual !== expected) throw new Error(`${name}: checksum ${actual} does not match`);
	mkdirSync(join(cacheRoot, revision), { recursive: true });
	writeFileSync(cached, bytes);
	return bytes;
}

/** Splits the "PTVB1" voices file into one single-voice file per name. */
function splitVoices(bytes: Uint8Array): Map<string, Uint8Array> {
	const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
	if (new TextDecoder().decode(bytes.subarray(0, 5)) !== "PTVB1")
		throw new Error("voices.bin: bad header");
	const count = view.getUint32(5, true);
	let offset = 9;
	const out = new Map<string, Uint8Array>();
	for (let v = 0; v < count; v++) {
		const start = offset;
		const nameLength = view.getUint16(offset, true);
		offset += 2;
		const name = new TextDecoder().decode(bytes.subarray(offset, offset + nameLength));
		offset += nameLength;
		const tensors = view.getUint16(offset, true);
		offset += 2;
		for (let t = 0; t < tensors; t++) {
			offset += 2 + view.getUint16(offset, true);
			const rank = view.getUint8(offset + 1);
			offset += 2 + rank * 4;
			offset += 4 + view.getUint32(offset, true);
		}
		const record = bytes.subarray(start, offset);
		const single = new Uint8Array(9 + record.length);
		single.set(bytes.subarray(0, 5));
		new DataView(single.buffer).setUint32(5, 1, true);
		single.set(record, 9);
		out.set(name, single);
	}
	if (offset !== bytes.length) throw new Error("voices.bin: trailing bytes");
	return out;
}

interface AssetEntry {
	/** Decompressed size in bytes. */
	size: number;
	/** Gzipped parts, in order, relative to the version folder. */
	parts: string[];
}

function writeAsset(outDir: string, name: string, bytes: Uint8Array): AssetEntry {
	const gz = gzipSync(bytes, { level: 9 });
	const parts: string[] = [];
	for (let i = 0, n = 0; i < gz.length; i += PART_BYTES, n++) {
		const part = `${name}.gz.${n}`;
		writeFileSync(join(outDir, part), gz.subarray(i, i + PART_BYTES));
		parts.push(part);
	}
	return { size: bytes.length, parts };
}

/** Removes earlier versions of one kind of asset (`pocket-`, `moonshine-`), keeping `keep`. */
function dropStale(prefix: string, keep: string) {
	if (!existsSync(outRoot)) return;
	for (const name of readdirSync(outRoot)) {
		if (name.startsWith(prefix) && name !== keep) {
			rmSync(join(outRoot, name), { recursive: true, force: true });
		}
	}
}

function isReady(manifest: string, version: string): boolean {
	const path = join(outRoot, manifest);
	if (!existsSync(path) || !existsSync(join(outRoot, version))) return false;
	return (JSON.parse(readFileSync(path, "utf8")) as { version?: string }).version === version;
}

function copyOrt(): string {
	const ortOut = join(outRoot, `ort-${ORT_VERSION}`);
	mkdirSync(ortOut, { recursive: true });
	const ortDist = join(root, "node_modules/onnxruntime-web/dist");
	for (const file of ORT_FILES) copyFileSync(join(ortDist, file), join(ortOut, file));
	dropStale("ort-", `ort-${ORT_VERSION}`);
	return `ort-${ORT_VERSION}`;
}

function sizeOf(outDir: string, entries: AssetEntry[]): string {
	const total = entries
		.flatMap((entry) => entry.parts)
		.reduce((sum, part) => sum + Bun.file(join(outDir, part)).size, 0);
	return `${(total / 1e6).toFixed(1)} MB gzipped`;
}

async function prepareVoice() {
	if (isReady("manifest.json", VERSION)) {
		console.log(`wisp-voice: ${VERSION} is ready`);
		return;
	}
	rmSync(join(outRoot, "manifest.json"), { force: true });
	const outDir = join(outRoot, VERSION);
	rmSync(outDir, { recursive: true, force: true });
	mkdirSync(outDir, { recursive: true });

	const pocket = (name: string, sha: string) =>
		download(REPO, REVISION, `onnx/${LANGUAGE}/${name}`, sha);
	const files: Record<string, AssetEntry> = {};
	for (const [name, expected] of Object.entries(FILES)) {
		files[name] = writeAsset(outDir, name, await pocket(name, expected));
	}
	const voices: Record<string, AssetEntry> = {};
	const split = splitVoices(await pocket(VOICES_FILE, VOICES_SHA));
	for (const voice of VOICES) {
		const bytes = split.get(voice);
		if (!bytes) throw new Error(`voices.bin: no voice "${voice}"`);
		voices[voice] = writeAsset(outDir, `voice-${voice}.bin`, bytes);
	}
	const ort = copyOrt();
	dropStale("pocket-", VERSION);
	// Written last: its presence means everything above is complete.
	writeFileSync(
		join(outRoot, "manifest.json"),
		JSON.stringify({ version: VERSION, language: LANGUAGE, ort, files, voices }),
	);
	const size = sizeOf(outDir, [...Object.values(files), ...Object.values(voices)]);
	console.log(`wisp-voice: prepared ${VERSION} (${size})`);
}

/** The token strings by id, all the browser needs from the 3.7 MB tokenizer. */
function vocabulary(tokenizer: Uint8Array): Uint8Array {
	const parsed = JSON.parse(new TextDecoder().decode(tokenizer)) as {
		model: { vocab: Record<string, number> };
		added_tokens: { id: number; content: string }[];
	};
	const vocab: string[] = [];
	for (const [token, id] of Object.entries(parsed.model.vocab)) vocab[id] = token;
	for (const token of parsed.added_tokens) vocab[token.id] = token.content;
	if (vocab.length < 1000 || vocab.some((token) => typeof token !== "string")) {
		throw new Error("tokenizer.json: unexpected vocabulary");
	}
	return new TextEncoder().encode(JSON.stringify(vocab));
}

async function prepareEars() {
	if (isReady("ears.json", EARS_VERSION)) {
		console.log(`wisp-voice: ${EARS_VERSION} is ready`);
		return;
	}
	rmSync(join(outRoot, "ears.json"), { force: true });
	const outDir = join(outRoot, EARS_VERSION);
	rmSync(outDir, { recursive: true, force: true });
	mkdirSync(outDir, { recursive: true });

	const files: Record<string, AssetEntry> = {};
	for (const [path, [name, expected]] of Object.entries(EARS_FILES)) {
		files[name] = writeAsset(
			outDir,
			name,
			await download(EARS_REPO, EARS_REVISION, path, expected),
		);
	}
	const tokenizer = await download(EARS_REPO, EARS_REVISION, EARS_TOKENIZER, EARS_TOKENIZER_SHA);
	files["vocab.json"] = writeAsset(outDir, "vocab.json", vocabulary(tokenizer));
	const ort = copyOrt();
	dropStale("moonshine-", EARS_VERSION);
	writeFileSync(
		join(outRoot, "ears.json"),
		JSON.stringify({ version: EARS_VERSION, ort, model: EARS_MODEL, files }),
	);
	console.log(`wisp-voice: prepared ${EARS_VERSION} (${sizeOf(outDir, Object.values(files))})`);
}

function writeAttribution() {
	writeFileSync(
		join(outRoot, "ATTRIBUTION.txt"),
		[
			"Wisp's on-device voice uses Pocket TTS by Kyutai (https://huggingface.co/kyutai/pocket-tts),",
			`ONNX export ${REPO}@${REVISION}, licensed under CC BY 4.0`,
			"(https://creativecommons.org/licenses/by/4.0/). Voices were split into one file each and",
			"the files were gzip-compressed and divided into parts; the model weights are unchanged.",
			"",
			"Wisp's on-device ears use Moonshine Base by Useful Sensors",
			`(https://huggingface.co/UsefulSensors/moonshine-base), ONNX export ${EARS_REPO}@${EARS_REVISION},`,
			"MIT License. The tokenizer was reduced to its list of tokens; the weights are unchanged.",
			"",
			`ONNX Runtime Web ${ORT_VERSION} (MIT License, Microsoft).`,
			"",
		].join("\n"),
	);
}

mkdirSync(outRoot, { recursive: true });
for (const [part, prepare, manifest, fallback] of [
	["on-device voice", prepareVoice, "manifest.json", "the studio and browser voices"],
	["on-device ears", prepareEars, "ears.json", "the server's and the browser's ears"],
] as const) {
	try {
		await prepare();
	} catch (error) {
		rmSync(join(outRoot, manifest), { force: true });
		console.warn(
			`\n⚠ wisp-voice: the ${part} could not be prepared (${error instanceof Error ? error.message : String(error)}).\n` +
				`  The site still builds; Wisp will use ${fallback} until this succeeds.\n`,
		);
	}
}
writeAttribution();
