import { describe, expect, it } from "bun:test";
import { encodeWav, toBase64 } from "./wav";

describe("encodeWav", () => {
	it("writes a 16 kHz mono PCM16 header and clamped samples", () => {
		const wav = encodeWav([new Float32Array([0, 1, -1, 2])]);
		const view = new DataView(wav.buffer);
		expect(String.fromCharCode(...wav.subarray(0, 4))).toBe("RIFF");
		expect(view.getUint32(24, true)).toBe(16_000);
		expect(view.getUint32(40, true)).toBe(8);
		expect([44, 46, 48, 50].map((o) => view.getInt16(o, true))).toEqual([0, 32767, -32768, 32767]);
	});

	it("base64-encodes large buffers without overflowing the stack", () => {
		const bytes = new Uint8Array(200_000).fill(65);
		expect(toBase64(bytes).length).toBe(Math.ceil(200_000 / 3) * 4);
	});
});
