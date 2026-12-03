/**
 * Prepares Wisp's on-device voice (Pocket TTS by Kyutai, CC BY 4.0) as static
 * assets: `bun run wisp:voice [folder]`, by default `public/wisp-voice/`.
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
 * The output is generated, not committed (`.gitignore`). If the download
 * fails, the build continues without the on-device voice: Wisp falls back to
 * the studio and browser voices, and this script says so loudly.
 */

import { mkdirSync, existsSync, readFileSync, writeFileSync, rmSync, copyFileSync } from "node:fs";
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

const root = join(import.meta.dir, "..");
const cacheDir = join(root, "node_modules/.cache/wisp-voice", REVISION);
const outRoot = resolve(root, process.argv[2] ?? "public/wisp-voice");
const outDir = join(outRoot, VERSION);

function sha256(bytes: Uint8Array): string {
	return new Bun.CryptoHasher("sha256").update(bytes).digest("hex");
}

async function download(name: string, expected: string): Promise<Uint8Array> {
	const cached = join(cacheDir, name);
	if (existsSync(cached)) {
		const bytes = new Uint8Array(readFileSync(cached));
		if (sha256(bytes) === expected) return bytes;
	}
	const url = `https://huggingface.co/${REPO}/resolve/${REVISION}/onnx/${LANGUAGE}/${name}`;
	const response = await fetch(url);
	if (!response.ok) throw new Error(`${name}: HTTP ${response.status}`);
	const bytes = new Uint8Array(await response.arrayBuffer());
	const actual = sha256(bytes);
	if (actual !== expected) throw new Error(`${name}: checksum ${actual} does not match`);
	mkdirSync(cacheDir, { recursive: true });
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

function writeAsset(name: string, bytes: Uint8Array): AssetEntry {
	const gz = gzipSync(bytes, { level: 9 });
	const parts: string[] = [];
	for (let i = 0, n = 0; i < gz.length; i += PART_BYTES, n++) {
		const part = `${name}.gz.${n}`;
		writeFileSync(join(outDir, part), gz.subarray(i, i + PART_BYTES));
		parts.push(part);
	}
	return { size: bytes.length, parts };
}

async function main() {
	const manifestPath = join(outRoot, "manifest.json");
	if (existsSync(manifestPath)) {
		const current = JSON.parse(readFileSync(manifestPath, "utf8")) as { version?: string };
		if (current.version === VERSION && existsSync(outDir)) {
			console.log(`wisp-voice: ${VERSION} is ready`);
			return;
		}
	}
	rmSync(outRoot, { recursive: true, force: true });
	mkdirSync(outDir, { recursive: true });

	const files: Record<string, AssetEntry> = {};
	for (const [name, expected] of Object.entries(FILES)) {
		files[name] = writeAsset(name, await download(name, expected));
	}
	const voices: Record<string, AssetEntry> = {};
	const split = splitVoices(await download(VOICES_FILE, VOICES_SHA));
	for (const voice of VOICES) {
		const bytes = split.get(voice);
		if (!bytes) throw new Error(`voices.bin: no voice "${voice}"`);
		voices[voice] = writeAsset(`voice-${voice}.bin`, bytes);
	}

	const ortOut = join(outRoot, `ort-${ORT_VERSION}`);
	mkdirSync(ortOut, { recursive: true });
	const ortDist = join(root, "node_modules/onnxruntime-web/dist");
	for (const file of ORT_FILES) copyFileSync(join(ortDist, file), join(ortOut, file));

	writeFileSync(
		join(outRoot, "ATTRIBUTION.txt"),
		[
			"Wisp's on-device voice uses Pocket TTS by Kyutai (https://huggingface.co/kyutai/pocket-tts),",
			`ONNX export ${REPO}@${REVISION}, licensed under CC BY 4.0`,
			"(https://creativecommons.org/licenses/by/4.0/). Voices were split into one file each and",
			"the files were gzip-compressed and divided into parts; the model weights are unchanged.",
			`ONNX Runtime Web ${ORT_VERSION} (MIT License, Microsoft).`,
			"",
		].join("\n"),
	);
	// Written last: its presence means everything above is complete.
	writeFileSync(
		manifestPath,
		JSON.stringify({
			version: VERSION,
			language: LANGUAGE,
			ort: `ort-${ORT_VERSION}`,
			files,
			voices,
		}),
	);
	const total = [...Object.values(files), ...Object.values(voices)]
		.flatMap((entry) => entry.parts)
		.reduce((sum, part) => sum + Bun.file(join(outDir, part)).size, 0);
	console.log(`wisp-voice: prepared ${VERSION} (${(total / 1e6).toFixed(1)} MB gzipped)`);
}

try {
	await main();
} catch (error) {
	rmSync(join(outRoot, "manifest.json"), { force: true });
	console.warn(
		`\n⚠ wisp-voice: the on-device voice could not be prepared (${error instanceof Error ? error.message : String(error)}).\n` +
			"  The site still builds; Wisp will use the studio and browser voices until this succeeds.\n",
	);
}
