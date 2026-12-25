import { describe, expect, it } from "bun:test";
import { readKirinkiManifest } from "./kirinki-assets";
import { clientWispSettings, readWispSettings } from "./settings";

const files = Object.fromEntries(
	[
		"encoder.int8.onnx",
		"decoder.onnx",
		"joint_decision.onnx",
		"parakeet_vocab.json",
		"window.bin",
		"fb.bin",
	].map((key) => [key, { size: 123, parts: [key + ".gz.0"] }]),
);
const manifest = { version: "kirinki-53cffce-1", ort: "ort-1.31.1-wasm", files };

describe("Kirinki on-device speech", () => {
	it("keeps the published recognition choice through client configuration", () => {
		for (const deviceEarsModel of ["kirinki", "moonshine", "whistle"] as const) {
			const settings = readWispSettings({ features: { deviceEarsModel } });
			expect(clientWispSettings(settings).features.deviceEarsModel).toBe(deviceEarsModel);
		}
	});
	it("requires a complete same-origin model with contiguous parts", () => {
		expect(readKirinkiManifest(manifest)).toEqual(manifest);
		expect(readKirinkiManifest({ ...manifest, ort: "//host" })).toBeNull();
		expect(
			readKirinkiManifest({ ...manifest, files: { ...files, "window.bin": undefined } }),
		).toBeNull();
		for (const parts of [[], ["encoder.int8.onnx.gz.1"], ["../evil"]]) {
			expect(
				readKirinkiManifest({
					...manifest,
					files: { ...files, "encoder.int8.onnx": { size: 123, parts } },
				}),
			).toBeNull();
		}
	});
});
