import { normalizeLevel } from "../../lib/wisp/moonshine";
import { readWhistleText } from "../../lib/wisp/whistle";
import type { EarsReply } from "./local-ears.worker";

/**
 * Whistle in a worker: Cactus's WebAssembly engine, imported from Wisp's own
 * copy of its ES module, with the model and the engine's binary read from
 * Cache Storage (filled by `local-ears.ts`), so nothing here reaches another
 * site. Single-threaded, so it runs the same with or without cross-origin
 * isolation. Audio and words stay in this worker and its page.
 */

export type WhistleRequest =
	| {
			type: "load";
			/** The engine's ES module (`cactus.mjs`), same origin. */
			runtime: string;
			cacheName: string;
			urls: { model: string; wasm: string };
			/** Names to bias decoding towards, one per line. */
			keywords: string;
	  }
	| { type: "hear"; id: number; samples: Float32Array };

/** The few exports of the engine Wisp uses (`cactus.h`). */
interface Cactus {
	HEAPU8: Uint8Array;
	_malloc(bytes: number): number;
	_free(pointer: number): void;
	_cactus_load(model: number, bytes: bigint): number;
	_cactus_transcribe(
		pcm: number,
		samples: number,
		language: number,
		keywords: number,
		wordTimestamps: number,
		out: number,
		outCapacity: number,
	): number;
}
type CreateCactus = (options: { wasmBinary: ArrayBuffer }) => Promise<Cactus>;

interface Scope {
	onmessage: ((event: MessageEvent<WhistleRequest>) => void) | null;
	postMessage(message: EarsReply): void;
}
const scope = self as unknown as Scope;

/** Room for the engine's answer: at most 320 tokens, as JSON. */
const OUT_BYTES = 1 << 15;

let engine: Cactus | undefined;
let keywords = "";
let queue: Promise<unknown> = Promise.resolve();

async function fromCache(cache: Cache, url: string): Promise<ArrayBuffer> {
	const response = await cache.match(url);
	if (!response) throw new Error("missing");
	return response.arrayBuffer();
}

/** A C string in the engine's memory; the caller frees it. */
function cString(cactus: Cactus, text: string): number {
	const bytes = new TextEncoder().encode(`${text}\0`);
	const pointer = cactus._malloc(bytes.length);
	cactus.HEAPU8.set(bytes, pointer);
	return pointer;
}

async function load(request: Extract<WhistleRequest, { type: "load" }>) {
	const { default: create } = (await import(/* @vite-ignore */ request.runtime)) as {
		default: CreateCactus;
	};
	const cache = await caches.open(request.cacheName);
	const [wasm, model] = await Promise.all([
		fromCache(cache, request.urls.wasm),
		fromCache(cache, request.urls.model),
	]);
	const cactus = await create({ wasmBinary: wasm });
	// The engine keeps using the model's bytes, so they stay allocated for good.
	const pointer = cactus._malloc(model.byteLength);
	cactus.HEAPU8.set(new Uint8Array(model), pointer);
	if (cactus._cactus_load(pointer, BigInt(model.byteLength)) !== 0) throw new Error("load");
	keywords = request.keywords;
	engine = cactus;
}

function hear(samples: Float32Array): string | null {
	const cactus = engine;
	if (!cactus) return null;
	const level = normalizeLevel(samples);
	const pcm = cactus._malloc(level.length * 4);
	const out = cactus._malloc(OUT_BYTES);
	const language = cString(cactus, "en");
	const words = cString(cactus, keywords);
	try {
		// Views are taken after every allocation: memory growth replaces the buffer.
		new Float32Array(cactus.HEAPU8.buffer, pcm, level.length).set(level);
		const status = cactus._cactus_transcribe(pcm, level.length, language, words, 0, out, OUT_BYTES);
		if (status < 0) return null;
		const bytes = cactus.HEAPU8.subarray(out, out + OUT_BYTES);
		const end = bytes.indexOf(0);
		return readWhistleText(new TextDecoder().decode(bytes.subarray(0, end < 0 ? OUT_BYTES : end)));
	} finally {
		for (const pointer of [pcm, out, language, words]) cactus._free(pointer);
	}
}

scope.onmessage = ({ data }) => {
	if (data.type === "load") {
		load(data).then(
			() => scope.postMessage({ type: "loaded" }),
			() => scope.postMessage({ type: "failed" }),
		);
		return;
	}
	const { id, samples } = data;
	const run = async () => {
		let text: string | null;
		try {
			text = hear(samples);
		} catch {
			text = null;
		}
		scope.postMessage({ type: "heard", id, text });
	};
	queue = queue.then(run, run);
};
