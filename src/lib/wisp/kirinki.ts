export const KIRINKI_SAMPLE_RATE = 16_000;
export const KIRINKI_MAX_SECONDS = 15;
export const KIRINKI_MAX_SAMPLES = KIRINKI_SAMPLE_RATE * KIRINKI_MAX_SECONDS;
export const KIRINKI_FRAME_LENGTH = 400;
export const KIRINKI_HOP_LENGTH = 160;
export const KIRINKI_MEL_BINS = 80;
export const KIRINKI_FFT_BINS = 257;
export const KIRINKI_BLANK = 1024;
export const KIRINKI_DECODER_HIDDEN = 640;
export const KIRINKI_MAX_SYMBOLS_PER_STEP = 10;

export interface KirinkiUrls {
	"encoder.int8.onnx": string;
	"decoder.onnx": string;
	"joint_decision.onnx": string;
	"parakeet_vocab.json": string;
	"fb.bin": string;
	"window.bin": string;
}

export type KirinkiRequest =
	| { type: "load"; ortBase: string; cacheName: string; urls: KirinkiUrls }
	| { type: "hear"; id: number; samples: Float32Array };

export type KirinkiReply =
	{ type: "loaded" } | { type: "failed" } | { type: "heard"; id: number; text: string | null };

export function readKirinkiText(value: unknown): string[] | null {
	if (Array.isArray(value) && value.every((item) => typeof item === "string")) {
		return value as string[];
	}
	if (value && typeof value === "object") {
		const entries = Object.entries(value as Record<string, unknown>);
		const out: string[] = [];
		for (const [key, token] of entries) {
			const index = Number(key);
			if (!Number.isInteger(index) || typeof token !== "string") return null;
			out[index] = token;
		}
		return out.every((token) => typeof token === "string") ? out : null;
	}
	return null;
}

export function detokenizeKirinki(ids: readonly number[], vocab: readonly string[]): string {
	return ids
		.map((id) => vocab[id] ?? "")
		.join("")
		.replaceAll("▁", " ")
		.replace(/\s+/gu, " ")
		.trim();
}

function fft(real: Float32Array, imag: Float32Array): void {
	const n = real.length;
	for (let i = 1, j = 0; i < n; i++) {
		let bit = n >> 1;
		for (; j & bit; bit >>= 1) j ^= bit;
		j ^= bit;
		if (i < j) {
			const r = real[i]!;
			real[i] = real[j]!;
			real[j] = r;
			const im = imag[i]!;
			imag[i] = imag[j]!;
			imag[j] = im;
		}
	}
	for (let length = 2; length <= n; length <<= 1) {
		const angle = (-2 * Math.PI) / length;
		const wr = Math.cos(angle);
		const wi = Math.sin(angle);
		for (let start = 0; start < n; start += length) {
			let cr = 1;
			let ci = 0;
			const half = length >> 1;
			for (let i = 0; i < half; i++) {
				const even = start + i;
				const odd = even + half;
				const tr = cr * real[odd]! - ci * imag[odd]!;
				const ti = cr * imag[odd]! + ci * real[odd]!;
				real[odd] = real[even]! - tr;
				imag[odd] = imag[even]! - ti;
				real[even] += tr;
				imag[even] += ti;
				const next = cr * wr - ci * wi;
				ci = cr * wi + ci * wr;
				cr = next;
			}
		}
	}
}

export function kirinkiMel(
	samples: Float32Array,
	filterbank: Float32Array,
	window: Float32Array,
): Float32Array {
	const length = Math.min(samples.length, KIRINKI_MAX_SAMPLES);
	const frames = Math.max(1, Math.floor(length / KIRINKI_HOP_LENGTH));
	const output = new Float32Array(KIRINKI_MEL_BINS * frames);
	const real = new Float32Array(512);
	const imag = new Float32Array(512);
	for (let frame = 0; frame < frames; frame++) {
		real.fill(0);
		imag.fill(0);
		const offset = frame * KIRINKI_HOP_LENGTH - 200;
		for (let i = 0; i < KIRINKI_FRAME_LENGTH; i++) {
			const index = offset + i;
			if (index >= 0 && index < length)
				real[i] = (samples[index]! - 0.97 * (samples[index - 1] ?? 0)) * window[i]!;
		}
		fft(real, imag);
		for (let mel = 0; mel < KIRINKI_MEL_BINS; mel++) {
			let energy = 0;
			const bank = mel * KIRINKI_FFT_BINS;
			for (let bin = 0; bin < KIRINKI_FFT_BINS; bin++) {
				const weight = filterbank[bank + bin]!;
				if (weight) energy += weight * (real[bin]! * real[bin]! + imag[bin]! * imag[bin]!);
			}
			output[mel * frames + frame] = Math.log(energy + 2 ** -24);
		}
	}
	for (let i = 0; i < output.length; i += frames) {
		const band = output.subarray(i, i + frames);
		const mean = band.reduce((s, v) => s + v, 0) / frames;
		const std =
			Math.sqrt(band.reduce((s, v) => s + (v - mean) ** 2, 0) / Math.max(frames - 1, 1)) + 1e-5;
		for (let j = 0; j < frames; j++) band[j] = (band[j]! - mean) / std;
	}
	return output;
}
