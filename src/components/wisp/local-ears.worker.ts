import type * as Ort from "onnxruntime-web";
import {
	MOONSHINE,
	detokenize,
	maxTokensFor,
	normalizeLevel,
	type MoonshineShape,
} from "../../lib/wisp/moonshine";

/**
 * Moonshine in a worker: an encoder over the utterance, then greedy
 * decoding with the merged decoder and its key/value cache. Model files come
 * from Cache Storage (filled by `local-ears.ts`), the runtime from Wisp's own
 * copy of ONNX Runtime Web, so nothing here reaches the network. Audio and
 * words stay in this worker and its page; nothing is logged.
 */

export type EarsRequest =
	| {
			type: "load";
			ortBase: string;
			cacheName: string;
			model: MoonshineShape;
			urls: { encoder: string; decoder: string; vocab: string };
	  }
	| { type: "hear"; id: number; samples: Float32Array };

export type EarsReply =
	{ type: "loaded" } | { type: "failed" } | { type: "heard"; id: number; text: string | null };

interface Scope {
	onmessage: ((event: MessageEvent<EarsRequest>) => void) | null;
	postMessage(message: EarsReply): void;
	crossOriginIsolated?: boolean;
}
const scope = self as unknown as Scope;

let ort: typeof Ort | undefined;
let encoder: Ort.InferenceSession | undefined;
let decoder: Ort.InferenceSession | undefined;
let vocab: string[] = [];
let shape: MoonshineShape | undefined;
/** One utterance at a time: ONNX sessions don't run concurrently. */
let queue: Promise<unknown> = Promise.resolve();

async function fromCache(cache: Cache, url: string): Promise<Uint8Array> {
	const response = await cache.match(url);
	if (!response) throw new Error("missing");
	return new Uint8Array(await response.arrayBuffer());
}

async function load(request: Extract<EarsRequest, { type: "load" }>) {
	const runtime = (await import(/* @vite-ignore */ `${request.ortBase}ort.min.mjs`)) as typeof Ort;
	runtime.env.wasm.wasmPaths = request.ortBase;
	runtime.env.wasm.numThreads = scope.crossOriginIsolated ? 2 : 1;
	const cache = await caches.open(request.cacheName);
	const options = { executionProviders: ["wasm"] };
	const [encoderBytes, decoderBytes, vocabBytes] = await Promise.all([
		fromCache(cache, request.urls.encoder),
		fromCache(cache, request.urls.decoder),
		fromCache(cache, request.urls.vocab),
	]);
	encoder = await runtime.InferenceSession.create(encoderBytes, options);
	decoder = await runtime.InferenceSession.create(decoderBytes, options);
	vocab = JSON.parse(new TextDecoder().decode(vocabBytes)) as string[];
	shape = request.model;
	ort = runtime;
}

async function hear(samples: Float32Array): Promise<string | null> {
	if (!ort || !encoder || !decoder || !shape) return null;
	const { Tensor } = ort;
	const { layers, heads, headDim } = shape;
	const { bos, eos } = MOONSHINE;
	const encoded = await encoder.run({
		input_values: new Tensor("float32", normalizeLevel(samples), [1, samples.length]),
	});
	const hidden = encoded.last_hidden_state!;
	const empty = () => new Tensor("float32", new Float32Array(0), [1, heads, 0, headDim]);
	const past: Record<string, Ort.Tensor> = {};
	for (let i = 0; i < layers; i++) {
		for (const part of ["decoder.key", "decoder.value", "encoder.key", "encoder.value"]) {
			past[`past_key_values.${i}.${part}`] = empty();
		}
	}
	const ids: number[] = [];
	let next: number = bos;
	const limit = maxTokensFor(samples.length);
	for (let step = 0; step < limit; step++) {
		const out = await decoder.run({
			input_ids: new Tensor("int64", BigInt64Array.from([BigInt(next)]), [1, 1]),
			encoder_hidden_states: hidden,
			use_cache_branch: new Tensor("bool", [step > 0], [1]),
			...past,
		});
		const logits = out.logits!.data as Float32Array;
		let best = 0;
		for (let v = 1; v < logits.length; v++) if (logits[v]! > logits[best]!) best = v;
		if (best === eos) break;
		ids.push(best);
		next = best;
		for (let i = 0; i < layers; i++) {
			// The encoder's keys and values are made once, at the first step, then reused.
			const parts = step === 0 ? ["decoder", "encoder"] : ["decoder"];
			for (const part of parts) {
				for (const kind of ["key", "value"]) {
					past[`past_key_values.${i}.${part}.${kind}`] = out[`present.${i}.${part}.${kind}`]!;
				}
			}
		}
	}
	return detokenize(ids, vocab);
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
	const run = () =>
		hear(samples).then(
			(text) => scope.postMessage({ type: "heard", id, text }),
			() => scope.postMessage({ type: "heard", id, text: null }),
		);
	queue = queue.then(run, run);
};
