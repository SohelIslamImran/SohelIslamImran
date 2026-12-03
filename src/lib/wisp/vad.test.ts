import { describe, expect, it } from "bun:test";
import { FRAME_SAMPLES, VoiceActivityDetector, frameDb, type VadEvent } from "./vad";

let seed = 1;
const noise = () => {
	seed = (seed * 16807) % 2147483647;
	return seed / 2147483647 - 0.5;
};

/** A voiced-like frame: a 180 Hz tone plus a little noise at the given dBFS. */
function frame(db: number, offset = 0): Float32Array {
	const amplitude = 10 ** (db / 20) * Math.SQRT2;
	const out = new Float32Array(FRAME_SAMPLES);
	for (let i = 0; i < out.length; i++) {
		out[i] =
			amplitude * Math.sin((2 * Math.PI * 180 * (offset + i)) / 16000) + noise() * amplitude * 0.05;
	}
	return out;
}

function feed(
	vad: VoiceActivityDetector,
	frames: number,
	db: number,
	playbackDb = -120,
	speaking = false,
) {
	const events: VadEvent[] = [];
	for (let i = 0; i < frames; i++) {
		const event = vad.process(frame(db, i * FRAME_SAMPLES), playbackDb, speaking);
		if (event) events.push(event);
	}
	return events;
}

describe("VoiceActivityDetector", () => {
	it("measures frame level in dBFS", () => {
		expect(frameDb(frame(-20))).toBeCloseTo(-20, 0);
	});

	it("ignores a quiet room", () => {
		const vad = new VoiceActivityDetector();
		expect(feed(vad, 200, -68)).toEqual([]);
	});

	it("opens a turn on speech and closes it after the silence hangover", () => {
		const vad = new VoiceActivityDetector();
		feed(vad, 50, -66);
		const events = [...feed(vad, 50, -24), ...feed(vad, 80, -66)];
		expect(events.map((e) => e.type)).toEqual(["start", "eager", "end"]);
		const end = events[2] as Extract<VadEvent, { type: "end" }>;
		expect(end.voicedMs).toBeGreaterThan(800);
	});

	it("raises eager on a short pause and resume when the visitor keeps talking", () => {
		const vad = new VoiceActivityDetector();
		feed(vad, 50, -66);
		const events = [
			...feed(vad, 50, -24),
			...feed(vad, 20, -66), // 400 ms: past eager, before the hangover
			...feed(vad, 30, -24),
			...feed(vad, 80, -66),
		];
		expect(events.map((e) => e.type)).toEqual(["start", "eager", "resume", "eager", "end"]);
	});

	it("discards a click too short to be speech", () => {
		const vad = new VoiceActivityDetector();
		feed(vad, 50, -66);
		const events = [...feed(vad, 6, -24), ...feed(vad, 80, -66)];
		expect(events.map((e) => e.type)).toEqual(["start", "discard"]);
	});

	it("does not mistake Wisp's own voice for the visitor", () => {
		const vad = new VoiceActivityDetector();
		feed(vad, 50, -66);
		// Wisp plays at -18 dBFS and its echo reaches the mic about 16 dB lower.
		expect(feed(vad, 150, -34, -18, true)).toEqual([]);
	});

	it("lets the visitor interrupt by speaking clearly over Wisp", () => {
		const vad = new VoiceActivityDetector();
		feed(vad, 50, -66);
		feed(vad, 100, -34, -18, true);
		const events = feed(vad, 30, -12, -18, true);
		expect(events.map((e) => e.type)).toContain("barge-in");
	});

	it("ends a turn that runs too long", () => {
		const vad = new VoiceActivityDetector({ maxTurnMs: 2000 });
		feed(vad, 50, -66);
		const events = feed(vad, 140, -24);
		// The cap ends the turn; continued speech then opens the next one.
		expect(events.slice(0, 2).map((e) => e.type)).toEqual(["start", "end"]);
	});
});
