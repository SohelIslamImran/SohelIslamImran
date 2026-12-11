import { describe, expect, it } from "bun:test";
import {
	LOCAL_VOICE_SLOW_RETRY_MS,
	LOCAL_VOICE_STORAGE_BYTES,
	arrivalDownloadAllowed,
	localVoiceVerdict,
	readLocalVoiceManifest,
} from "./local-voice-policy";

const NOW = 1_800_000_000_000;
const desktop = { capable: true, cores: 8, deviceMemory: 8, effectiveType: "4g", now: NOW };

describe("localVoiceVerdict", () => {
	it("allows a capable device on a fast connection", () => {
		expect(localVoiceVerdict(desktop)).toEqual({ ok: true });
		// Browsers that don't report network or memory (Safari, Firefox) are not penalised.
		expect(localVoiceVerdict({ capable: true, now: NOW })).toEqual({ ok: true });
	});

	it("never downloads on a metered, slow, or small device", () => {
		expect(localVoiceVerdict({ ...desktop, saveData: true })).toMatchObject({
			reason: "save-data",
		});
		expect(localVoiceVerdict({ ...desktop, effectiveType: "3g" })).toMatchObject({
			reason: "slow-network",
		});
		expect(localVoiceVerdict({ ...desktop, deviceMemory: 2 })).toMatchObject({
			reason: "small-device",
		});
		expect(localVoiceVerdict({ ...desktop, cores: 2, deviceMemory: 4 })).toMatchObject({
			reason: "small-device",
		});
		expect(localVoiceVerdict({ capable: true, cores: 3, now: NOW })).toMatchObject({
			reason: "small-device",
		});
		expect(localVoiceVerdict({ ...desktop, cores: 1 })).toMatchObject({ reason: "small-device" });
		expect(
			localVoiceVerdict({ ...desktop, freeStorage: LOCAL_VOICE_STORAGE_BYTES - 1 }),
		).toMatchObject({ reason: "storage" });
		expect(localVoiceVerdict({ ...desktop, capable: false })).toMatchObject({
			reason: "unsupported",
		});
	});

	it("lets a big machine through when a privacy browser under-reports its cores", () => {
		expect(localVoiceVerdict({ ...desktop, cores: 2 })).toEqual({ ok: true });
	});

	it("remembers a device that was too slow, then tries again later", () => {
		expect(localVoiceVerdict({ ...desktop, slowSince: NOW - 1000 })).toMatchObject({
			reason: "too-slow",
		});
		expect(
			localVoiceVerdict({ ...desktop, slowSince: NOW - LOCAL_VOICE_SLOW_RETRY_MS - 1 }),
		).toEqual({ ok: true });
	});
});

describe("readLocalVoiceManifest", () => {
	const manifest = {
		version: "pocket-c469236-1",
		language: "english_2026-04",
		ort: "ort-1.20.0",
		files: { "bundle.json": { size: 10, parts: ["bundle.json.gz.0"] } },
		voices: { alba: { size: 20, parts: ["voice-alba.bin.gz.0"] } },
	};

	it("reads the manifest the asset script writes", () => {
		expect(readLocalVoiceManifest(manifest)).toEqual(manifest);
	});

	it("rejects anything that could point outside the voice folder", () => {
		expect(readLocalVoiceManifest(null)).toBeNull();
		expect(readLocalVoiceManifest({ ...manifest, version: "../x" })).toBeNull();
		expect(
			readLocalVoiceManifest({
				...manifest,
				files: { "bundle.json": { size: 10, parts: ["https://evil.example/x"] } },
			}),
		).toBeNull();
		expect(
			readLocalVoiceManifest({ ...manifest, voices: { alba: { size: 0, parts: ["a"] } } }),
		).toBeNull();
	});
});

describe("arrivalDownloadAllowed", () => {
	const voice = 130_000_000;
	const desktop = {
		capable: true,
		cores: 8,
		deviceMemory: 8,
		effectiveType: "4g",
		downlink: 10,
		rtt: 50,
		mobile: false,
		now: NOW,
	};
	it("downloads on arrival only on a plainly fast, roomy device", () => {
		expect(arrivalDownloadAllowed(desktop, voice)).toBe(true);
		expect(arrivalDownloadAllowed({ ...desktop, freeStorage: voice * 2 }, voice)).toBe(true);
	});

	it("waits for interest when the browser can't vouch for the connection", () => {
		// Safari and Firefox report neither network nor memory.
		expect(arrivalDownloadAllowed({ capable: true, cores: 8, now: NOW }, voice)).toBe(false);
		expect(arrivalDownloadAllowed({ ...desktop, effectiveType: undefined }, voice)).toBe(false);
		expect(arrivalDownloadAllowed({ ...desktop, deviceMemory: undefined }, voice)).toBe(false);
		// "4g" alone is anything over about 0.7 Mbps.
		expect(arrivalDownloadAllowed({ ...desktop, downlink: 4 }, voice)).toBe(false);
		expect(arrivalDownloadAllowed({ ...desktop, rtt: 300 }, voice)).toBe(false);
		expect(arrivalDownloadAllowed({ ...desktop, downlink: undefined }, voice)).toBe(false);
		// A phone that doesn't say what it is connected through may be on its data plan.
		expect(arrivalDownloadAllowed({ ...desktop, mobile: true }, voice)).toBe(false);
		expect(arrivalDownloadAllowed({ ...desktop, mobile: undefined }, voice)).toBe(false);
		expect(
			arrivalDownloadAllowed({ ...desktop, mobile: true, connectionType: "wifi" }, voice),
		).toBe(true);
	});

	it("never on a phone's data, a small device, or a full disk", () => {
		expect(arrivalDownloadAllowed({ ...desktop, connectionType: "cellular" }, voice)).toBe(false);
		expect(arrivalDownloadAllowed({ ...desktop, saveData: true }, voice)).toBe(false);
		expect(arrivalDownloadAllowed({ ...desktop, cores: 2 }, voice)).toBe(false);
		expect(arrivalDownloadAllowed({ ...desktop, freeStorage: voice }, voice)).toBe(false);
	});
});
