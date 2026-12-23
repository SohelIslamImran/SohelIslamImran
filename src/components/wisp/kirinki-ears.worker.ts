import type * as Ort from "onnxruntime-web";
import {
	detokenizeKirinki,
	readKirinkiText,
	kirinkiMel,
	KIRINKI_BLANK,
	KIRINKI_DECODER_HIDDEN,
	KIRINKI_MAX_SYMBOLS_PER_STEP,
	KIRINKI_MEL_BINS,
	type KirinkiReply,
	type KirinkiRequest,
} from "../../lib/wisp/kirinki";

interface Scope {
	onmessage: ((event: MessageEvent<KirinkiRequest>) => void) | null;
	postMessage(message: KirinkiReply): void;
}

const scope = self as unknown as Scope;
let ort: typeof Ort | undefined;
let encoder: Ort.InferenceSession | undefined;
let decoder: Ort.InferenceSession | undefined;
let joint: Ort.InferenceSession | undefined;
let vocab: string[] = [];
let filterbank: Float32Array | undefined;
let window: Float32Array | undefined;
let queue: Promise<unknown> = Promise.resolve();

async function fromCache(cache: Cache, url: string): Promise<Uint8Array> {
	const response = await cache.match(url);
	if (!response) throw new Error("missing Kirinki asset");
	return new Uint8Array(await response.arrayBuffer());
}

async function load(request: Extract<KirinkiRequest, { type: "load" }>) {
	const runtime = (await import(/* @vite-ignore */ `${request.ortBase}ort.min.mjs`)) as typeof Ort;
	runtime.env.wasm.wasmPaths = request.ortBase;
	runtime.env.wasm.numThreads = self.crossOriginIsolated ? 2 : 1;
	const cache = await caches.open(request.cacheName);
	const [encoderBytes, decoderBytes, jointBytes, vocabBytes, fbBytes, windowBytes] =
		await Promise.all([
			fromCache(cache, request.urls["encoder.int8.onnx"]),
			fromCache(cache, request.urls["decoder.onnx"]),
			fromCache(cache, request.urls["joint_decision.onnx"]),
			fromCache(cache, request.urls["parakeet_vocab.json"]),
			fromCache(cache, request.urls["fb.bin"]),
			fromCache(cache, request.urls["window.bin"]),
		]);
	encoder = await runtime.InferenceSession.create(encoderBytes, { executionProviders: ["wasm"] });
	decoder = await runtime.InferenceSession.create(decoderBytes, { executionProviders: ["wasm"] });
	joint = await runtime.InferenceSession.create(jointBytes, { executionProviders: ["wasm"] });
	const tokens = readKirinkiText(JSON.parse(new TextDecoder().decode(vocabBytes)));
	if (!tokens || tokens.length < KIRINKI_BLANK) throw Error("Invalid Kirinki vocabulary");
	vocab = tokens;
	filterbank = new Float32Array(fbBytes.buffer, fbBytes.byteOffset, fbBytes.byteLength / 4);
	window = new Float32Array(windowBytes.buffer, windowBytes.byteOffset, windowBytes.byteLength / 4);
	ort = runtime;
}

async function hear(samples: Float32Array): Promise<string | null> {
	if (!ort || !encoder || !decoder || !joint || !filterbank || !window) return null;
	const { Tensor } = ort;
	const mel = kirinkiMel(samples, filterbank, window);
	const frames = mel.length / KIRINKI_MEL_BINS;
	const encoded = await encoder.run({
		audio_signal: new Tensor("float32", mel, [1, KIRINKI_MEL_BINS, frames]),
		length: new Tensor("int64", BigInt64Array.from([BigInt(frames)]), [1]),
	});
	const hidden = encoded.outputs;
	const encodedLength = Number(encoded.encoded_lengths?.data[0] ?? 0);
	if (!hidden || !encodedLength) return null;
	const stride = hidden.dims[2]!;
	let h: Float32Array = new Float32Array(KIRINKI_DECODER_HIDDEN);
	let c: Float32Array = new Float32Array(KIRINKI_DECODER_HIDDEN);
	const column = new Float32Array(512);
	const values = hidden.data as Float32Array;
	let dec = await decoder.run({
		targets: new Tensor("int32", Int32Array.from([KIRINKI_BLANK]), [1, 1]),
		h_in: new Tensor("float32", h, [1, 1, KIRINKI_DECODER_HIDDEN]),
		c_in: new Tensor("float32", c, [1, 1, KIRINKI_DECODER_HIDDEN]),
	});
	let step = dec.decoder;
	const ids: number[] = [];
	let position = 0;
	let emitted = 0;
	while (position < Math.min(stride, encodedLength)) {
		for (let i = 0; i < 512; i++) column[i] = values[i * stride + position]!;
		const out = await joint.run({
			encoder_step: new Tensor("float32", column, [1, 512, 1]),
			decoder_step: step,
		});
		const token = Number((out.token_id.data as Int32Array)[0]);
		const duration = Number((out.duration.data as Int32Array)[0]);
		if (token === KIRINKI_BLANK) {
			position += Math.max(1, duration);
			emitted = 0;
			continue;
		}
		ids.push(token);
		dec = await decoder.run({
			targets: new Tensor("int32", Int32Array.from([token]), [1, 1]),
			h_in: new Tensor("float32", h, [1, 1, KIRINKI_DECODER_HIDDEN]),
			c_in: new Tensor("float32", c, [1, 1, KIRINKI_DECODER_HIDDEN]),
		});
		step = dec.decoder;
		h = dec.h_out.data as Float32Array;
		c = dec.c_out.data as Float32Array;
		if (duration > 0) {
			position += duration;
			emitted = 0;
		} else if (++emitted >= KIRINKI_MAX_SYMBOLS_PER_STEP) {
			position++;
			emitted = 0;
		}
	}
	return detokenizeKirinki(ids, vocab);
}

scope.onmessage = ({ data }) => {
	if (data.type === "load") {
		load(data).then(
			() => scope.postMessage({ type: "loaded" }),
			() => scope.postMessage({ type: "failed" }),
		);
		return;
	}
	const run = async () => {
		try {
			scope.postMessage({ type: "heard", id: data.id, text: await hear(data.samples) });
		} catch {
			scope.postMessage({ type: "heard", id: data.id, text: null });
		}
	};
	queue = queue.then(run, run);
};
