import { describe, expect, it } from "bun:test";
import { WHISTLE_KEYWORDS, readWhistleManifest, readWhistleText } from "./whistle";

const manifest = {
	version: "whistle-88cb00e-4.2.2-1",
	runtime: "cactus.mjs",
	files: {
		"whistle.cact": { size: 16_919_407, parts: ["whistle.cact.gz.0"] },
		"cactus.wasm": { size: 1_409_412, parts: ["cactus.wasm.gz.0"] },
	},
};

describe("readWhistleManifest", () => {
	it("reads a complete manifest", () => {
		expect(readWhistleManifest(manifest)).toEqual(manifest);
	});

	it("refuses missing files and unsafe names", () => {
		expect(readWhistleManifest({ ...manifest, files: {} })).toBeNull();
		expect(readWhistleManifest({ ...manifest, runtime: "../evil.mjs" })).toBeNull();
		expect(
			readWhistleManifest({
				...manifest,
				files: { ...manifest.files, "cactus.wasm": { size: 1, parts: ["a/b"] } },
			}),
		).toBeNull();
		expect(readWhistleManifest(null)).toBeNull();
	});
});

describe("readWhistleText", () => {
	it("takes the text from the engine's JSON", () => {
		expect(readWhistleText('{"text":" What does Sohel do? ","language":"en"}')).toBe(
			"What does Sohel do?",
		);
		expect(readWhistleText('{"text":"\\"Hi, Wisp! Give me a tour.\\""}')).toBe(
			"Hi, Wisp! Give me a tour.",
		);
		expect(readWhistleText('{"text":"\\"Okay, be quiet, please."}')).toBe(
			"Okay, be quiet, please.",
		);
	});

	it("is null for anything else", () => {
		expect(readWhistleText("")).toBeNull();
		expect(readWhistleText('{"error":"x"}')).toBeNull();
		expect(readWhistleText('{"text":" \\"\\" "}')).toBeNull();
	});

	it("passes keywords one per line", () => {
		expect(WHISTLE_KEYWORDS.split("\n")).toContain("Sohel");
		expect(WHISTLE_KEYWORDS).not.toContain(",");
	});
});
