import { describe, expect, it } from "bun:test";
import { FRAME_SAMPLES, VoiceActivityDetector, frameDb, periodicity, type VadEvent } from "./vad";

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

function scaled(out: Float32Array, db: number): Float32Array {
	const rms = Math.sqrt(out.reduce((sum, x) => sum + x * x, 0) / out.length) || 1;
	const gain = 10 ** (db / 20) / rms;
	return out.map((x) => x * gain);
}

/** Rumble: low-frequency noise (traffic, a fan, handling the phone), loud but unpitched. */
let brown = 0;
function rumble(db: number): Float32Array {
	const out = new Float32Array(FRAME_SAMPLES);
	for (let i = 0; i < out.length; i++) {
		brown = brown * 0.995 + noise();
		out[i] = brown;
	}
	return scaled(out, db);
}

/** A keyboard or a knock: a few sharp clicks. */
function clicks(db: number): Float32Array {
	const out = new Float32Array(FRAME_SAMPLES);
	for (const at of [17, 133, 251]) {
		for (let i = 0; i < 12; i++) out[at + i] = (i % 2 ? -1 : 1) * Math.exp(-i / 3);
	}
	return scaled(out, db);
}

function feed(
	vad: VoiceActivityDetector,
	frames: number,
	db: number,
	playbackDb = -120,
	speaking = false,
	make: (db: number, offset: number) => Float32Array = frame,
) {
	const events: VadEvent[] = [];
	for (let i = 0; i < frames; i++) {
		const event = vad.process(make(db, i * FRAME_SAMPLES), playbackDb, speaking);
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

	it("tells a pitched voice from noise", () => {
		const two = (make: () => Float32Array) => {
			const out = new Float32Array(FRAME_SAMPLES * 2);
			out.set(make());
			out.set(make(), FRAME_SAMPLES);
			return out;
		};
		const tone = new Float32Array(FRAME_SAMPLES * 2).map((_, i) =>
			Math.sin((2 * Math.PI * 140 * i) / 16000),
		);
		expect(periodicity(tone)).toBeGreaterThan(0.85);
		const hiss = new Float32Array(FRAME_SAMPLES * 2).map(() => noise());
		expect(periodicity(hiss)).toBeLessThan(0.4);
		expect(periodicity(two(() => rumble(-20)))).toBeLessThan(0.5);
		expect(periodicity(two(() => clicks(-20)))).toBeLessThan(0.5);
	});

	it("never opens a turn on loud noise", () => {
		const vad = new VoiceActivityDetector();
		feed(vad, 50, -66);
		expect(feed(vad, 150, -24, -120, false, rumble)).toEqual([]);
		expect(feed(vad, 150, -24, -120, false, clicks)).toEqual([]);
	});

	it("is never interrupted by noise while Wisp talks", () => {
		const vad = new VoiceActivityDetector();
		feed(vad, 50, -66);
		expect(feed(vad, 150, -12, -18, true, rumble)).toEqual([]);
		expect(feed(vad, 150, -12, -18, true, clicks)).toEqual([]);
	});

	it("lowers Wisp's voice for a moment of speech, then carries on if it stops", () => {
		const vad = new VoiceActivityDetector();
		feed(vad, 50, -66);
		feed(vad, 50, -34, -18, true);
		const events = [...feed(vad, 10, -12, -18, true), ...feed(vad, 30, -34, -18, true)];
		expect(events.map((e) => e.type)).toEqual(["duck", "unduck"]);
	});

	it("ignores voices far quieter than the visitor's", () => {
		const vad = new VoiceActivityDetector();
		feed(vad, 50, -66);
		// The visitor speaks once, close to the microphone.
		expect(feed(vad, 50, -20).map((e) => e.type)).toContain("start");
		feed(vad, 80, -66);
		expect(vad.voiceDb).toBeCloseTo(-20, 0);
		// Someone across the room, or a TV: clearly a voice, but not the visitor.
		expect(feed(vad, 100, -40)).toEqual([]);
		feed(vad, 50, -34, -18, true);
		expect(feed(vad, 100, -32, -18, true)).toEqual([]);
		// The visitor themselves still can.
		expect(feed(vad, 40, -18, -18, true).map((e) => e.type)).toContain("barge-in");
	});

	it("ends a turn that runs too long", () => {
		const vad = new VoiceActivityDetector({ maxTurnMs: 2000 });
		feed(vad, 50, -66);
		const events = feed(vad, 140, -24);
		// The cap ends the turn; continued speech then opens the next one.
		expect(events.slice(0, 2).map((e) => e.type)).toEqual(["start", "end"]);
	});
});
