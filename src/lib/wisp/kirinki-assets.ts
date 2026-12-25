import type { LocalVoiceAsset } from "./local-voice-policy";

const FILES = [
	"encoder.int8.onnx",
	"decoder.onnx",
	"joint_decision.onnx",
	"parakeet_vocab.json",
	"fb.bin",
	"window.bin",
] as const;

export const KIRINKI_STORAGE_BYTES = 250_000_000;

export function readKirinkiManifest(input: unknown) {
	if (!input || typeof input !== "object") return null;
	const { version, ort, files } = input as Record<string, unknown>;
	if (
		typeof version !== "string" ||
		!/^kirinki-[\w-]+$/.test(version) ||
		typeof ort !== "string" ||
		!/^ort-[\w.-]+$/.test(ort) ||
		!files ||
		typeof files !== "object"
	)
		return null;
	const assets: Record<string, LocalVoiceAsset> = {};
	for (const name of FILES) {
		const asset = (files as Record<string, Partial<LocalVoiceAsset>>)[name];
		if (
			!asset ||
			typeof asset.size !== "number" ||
			!Number.isSafeInteger(asset.size) ||
			asset.size <= 0 ||
			!Array.isArray(asset.parts) ||
			!asset.parts.length ||
			asset.parts.some((part, i) => part !== name + ".gz." + i)
		)
			return null;
		assets[name] = { size: asset.size, parts: asset.parts };
	}
	return { version, ort, files: assets };
}
