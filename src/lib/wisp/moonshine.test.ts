import { describe, expect, it } from "bun:test";
import {
	LOCAL_EARS_STORAGE_BYTES,
	detokenize,
	fixNames,
	localEarsAllowed,
	maxTokensFor,
	normalizeLevel,
	readLocalEarsManifest,
} from "./moonshine";

describe("Moonshine ears", () => {
	const vocab = ["<unk>", "<s>", "</s>", "▁Hi", "▁Wisp", ".", "▁caf", "<0xC3>", "<0xA9>", "!"];

	it("turns token ids back into text, joining raw bytes", () => {
		expect(detokenize([3, 4, 5], vocab)).toBe("Hi Wisp.");
		expect(detokenize([1, 6, 7, 8, 9, 2], vocab)).toBe("café!");
		expect(detokenize([99], vocab)).toBe("");
	});

	it("caps decoding by the utterance's length", () => {
		expect(maxTokensFor(16_000 * 4)).toBe(26);
		expect(maxTokensFor(100)).toBe(8);
	});

	it("puts right the names a small recogniser can't know", () => {
		expect(fixNames("Hi Whisper. What is the best project Sahul has built?")).toBe(
			"Hi, Wisp. What is the best project Sohel has built?",
		);
		expect(fixNames("whisper, who is Sohail Islam Imraan?")).toBe(
			"Wisp, who is Sohel Islam Imran?",
		);
		expect(fixNames("Thai Whisper: what does he do?")).toBe("Hi, Wisp, what does he do?");
		// What Moonshine Base heard from Indian and British English voices.
		expect(fixNames("Hi whisk, what is the best project so hell has built?")).toBe(
			"Hi, Wisp, what is the best project Sohel has built?",
		);
		expect(fixNames("Hi Wiz, what has Sawhole built with the 10-stack and CloudFla?")).toBe(
			"Hi, Wisp, what has Sohel built with the TanStack and Cloudflare?",
		);
		expect(fixNames("I wanted to ask about the Tanstek work")).toBe(
			"I wanted to ask about the TanStack work",
		);
		// "So he'll", "the wiz", and "ten tech jobs" are left alone.
		expect(fixNames("So he'll build it? The wiz kid had ten tech jobs.")).toBe(
			"So he'll build it? The wiz kid had ten tech jobs.",
		);
		// Ordinary words stay as they are.
		expect(fixNames("Can you whisper the answer?")).toBe("Can you whisper the answer?");
	});

	it("downloads only on a device and connection that can take it", () => {
		const ok = { capable: true, now: 0 };
		expect(localEarsAllowed(ok)).toBe(true);
		expect(localEarsAllowed({ ...ok, capable: false })).toBe(false);
		expect(localEarsAllowed({ ...ok, saveData: true })).toBe(false);
		expect(localEarsAllowed({ ...ok, effectiveType: "3g" })).toBe(false);
		expect(localEarsAllowed({ ...ok, deviceMemory: 1 })).toBe(false);
		// The ears need a few hundred MB while they run.
		expect(localEarsAllowed({ ...ok, deviceMemory: 2 })).toBe(false);
		expect(localEarsAllowed({ ...ok, deviceMemory: 4, cores: 4 })).toBe(true);
		expect(localEarsAllowed({ ...ok, freeStorage: LOCAL_EARS_STORAGE_BYTES - 1 })).toBe(false);
	});

	it("reads the ears manifest, refusing anything unexpected", () => {
		const file = { size: 10, parts: ["encoder.onnx.gz.0"] };
		const manifest = {
			version: "moonshine-b1e9b6a-2",
			ort: "ort-1.20.0",
			model: { layers: 8, heads: 8, headDim: 52 },
			files: { "encoder.onnx": file, "decoder.onnx": file, "vocab.json": file },
		};
		expect(readLocalEarsManifest(manifest)?.files["vocab.json"]).toEqual(file);
		expect(readLocalEarsManifest(manifest)?.model).toEqual({ layers: 8, heads: 8, headDim: 52 });
		expect(readLocalEarsManifest({ ...manifest, version: "../x" })).toBeNull();
		// An older manifest without the decoder's shape: no ears, rather than a wrong decoder.
		expect(readLocalEarsManifest({ ...manifest, model: undefined })).toBeNull();
		expect(
			readLocalEarsManifest({ ...manifest, model: { layers: 8, heads: 8, headDim: 1e6 } }),
		).toBeNull();
		expect(
			readLocalEarsManifest({ ...manifest, files: { "encoder.onnx": file, "decoder.onnx": file } }),
		).toBeNull();
		expect(
			readLocalEarsManifest({
				...manifest,
				files: { ...manifest.files, "vocab.json": { size: 1, parts: ["../../evil"] } },
			}),
		).toBeNull();
		expect(readLocalEarsManifest(null)).toBeNull();
	});
	it("lifts a quiet utterance to a steady level and leaves a loud one alone", () => {
		const quiet = new Float32Array([0.05, -0.1, 0.02]);
		const lifted = normalizeLevel(quiet);
		expect(Math.max(...lifted.map(Math.abs))).toBeCloseTo(0.7, 5);
		// At most +24 dB, so silence and hiss aren't blown up.
		expect(normalizeLevel(new Float32Array([0.001]))[0]).toBeCloseTo(0.016, 5);
		const loud = new Float32Array([0.9, -0.2]);
		expect(normalizeLevel(loud)).toBe(loud);
	});
});
