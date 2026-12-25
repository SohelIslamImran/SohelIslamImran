import { describe, expect, it } from "bun:test";
import { DepthOrder, moveFace, musclesFor, readHead } from "./head";
import { Manner } from "./manner";

function fileOf(count: number, moved: number): ArrayBuffer {
	const header = JSON.stringify({
		count,
		extent: 1,
		scale: [-8, -4],
		pivot: [0, 0, 0],
		channels: [{ name: "jaw", reach: 0.5, count: 1 }],
	});
	const text = new TextEncoder().encode(header.padEnd(Math.ceil(header.length / 4) * 4));
	const body = count * 19;
	const start = 8 + text.length;
	const buffer = new ArrayBuffer(start + body + (body % 2) + 5);
	const view = new DataView(buffer);
	view.setUint32(0, 0x48454144);
	view.setUint32(4, text.length, true);
	new Uint8Array(buffer).set(text, 8);
	for (let i = 0; i < count; i++)
		view.setInt16(start + i * 6 + 4, Math.round((((i * 7) % count) / count) * 32767), true);
	const channel = start + body + (body % 2);
	view.setUint16(channel, moved, true);
	view.setInt8(channel + 3, -127);
	return buffer;
}

describe("head", () => {
	it("moves only the points a muscle pulls", () => {
		const head = readHead(fileOf(9, 4));
		const still = new Float32Array(36);
		const open = new Float32Array(36);
		moveFace(head, {}, still);
		moveFace(head, { jaw: 1 }, open);
		expect(open[17]! - still[17]!).toBeCloseTo(-0.5, 3);
		open[17] = still[17]!;
		expect(open).toEqual(still);
	});

	it("draws every point once, from the back to the front", () => {
		const head = readHead(fileOf(64, 0));
		const places = new Float32Array(256);
		moveFace(head, {}, places);
		const order = new DepthOrder(64).sort(head, places, { yaw: 0, pitch: 0 });
		expect(new Set(order).size).toBe(64);
		const depths = [...order].map((point) => places[point * 4 + 2]!);
		expect(depths).toEqual([...depths].sort((a, b) => a - b));
	});

	it("refuses a page that came back in place of the file", () => {
		const page = new TextEncoder().encode("<!doctype html><title>Not found</title>");
		expect(() => readHead(page.buffer)).toThrow("Not a head file");
	});

	it("opens the mouth to speak, and closes both eyes to blink", () => {
		const manner = new Manner(3);
		const cue = {
			doing: "speaking",
			mood: "neutral",
			visitor: { x: 0, y: 0 },
			reading: { x: 0, y: 1 },
			showing: undefined,
			mouth: { open: 1, width: 0.1 },
			hearing: 0,
			calm: false,
		} as const;
		const spoken = Array.from({ length: 300 }, () => musclesFor(manner.step(1 / 60, cue)));
		expect(Math.max(...spoken.map(({ jaw }) => jaw ?? 0))).toBeGreaterThan(0.2);
		expect(Math.max(...spoken.map(({ jaw }) => jaw ?? 0))).toBeLessThan(0.45);
		expect(spoken.some(({ blinkLeft, blinkRight }) => blinkLeft! > 0.9 && blinkRight! > 0.9)).toBe(
			true,
		);
	});
});
