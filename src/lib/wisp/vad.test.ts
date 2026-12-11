import { describe, expect, it } from "bun:test";
import {
	FRAME_SAMPLES,
	UNHEARD_VOICE_DB,
	VoiceActivityDetector,
	frameDb,
	periodicity,
	type VadEvent,
} from "./vad";

let seed = 1;
const noise = () => {
	seed = (seed * 16807) % 2147483647;
	return seed / 2147483647 - 0.5;
};

/**
 * A voiced-like frame at the given dBFS: a pitch gliding around 150 Hz (as
 * speech does) with two harmonics, plus a little noise. `offset` keeps the
 * phase continuous from frame to frame.
 */
function frame(db: number, offset = 0): Float32Array {
	return voice(db, offset, 150, 40);
}

function voice(db: number, offset: number, pitchHz: number, swingHz: number): Float32Array {
	const out = new Float32Array(FRAME_SAMPLES);
	for (let i = 0; i < out.length; i++) {
		const t = (offset + i) / 16000;
		const phase =
			2 *
			Math.PI *
			(pitchHz * t - (swingHz / (2 * Math.PI * 1.5)) * Math.cos(2 * Math.PI * 1.5 * t));
		out[i] =
			Math.sin(phase) + 0.5 * Math.sin(2 * phase) + 0.25 * Math.sin(3 * phase) + noise() * 0.05;
	}
	return scaled(out, db);
}

/** The same voice in syllables: four a second, with a dip of 25 dB between them. */
function syllables(db: number, offset = 0): Float32Array {
	const on = offset % 4000 < 2800;
	return voice(on ? db : db - 25, offset, 150, 40);
}

/** Talking: the voice in syllables with short silences between them. */
function words(db: number, offset = 0): Float32Array {
	const on = offset % 4000 < 2800;
	return voice(on ? db : -70, offset, 150, 40);
}

/** One held note with harmonics, like a car horn. */
function horn(db: number, offset = 0, hz = 220): Float32Array {
	const out = new Float32Array(FRAME_SAMPLES);
	for (let i = 0; i < out.length; i++) {
		const t = (offset + i) / 16000;
		for (let h = 1; h < 6; h++) out[i]! += Math.sin(2 * Math.PI * hz * h * t) / h;
	}
	return scaled(out, db);
}

/** Short held notes with gaps, alternating between two pitches: beeps, a ringtone, or glasses clinking. */
function notes(db: number, offset = 0): Float32Array {
	const on = offset % 8000 < 5600;
	return horn(on ? db : db - 30, offset, offset % 16000 < 8000 ? 220 : 330);
}

/** A voice whose pitch moves but whose loudness only swells slowly, like an engine passing. */
function engine(db: number, offset = 0): Float32Array {
	return voice(db - 20 + Math.min(20, (offset / 16000) * 8), offset, 110, 40);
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
		const events = [...feed(vad, 50, -24, -120, false, words), ...feed(vad, 80, -66)];
		expect(events.map((e) => e.type)).toEqual(["start", "eager", "end"]);
		const end = events[2] as Extract<VadEvent, { type: "end" }>;
		expect(end.voicedMs).toBeGreaterThan(600);
	});

	it("raises eager on a short pause and resume when the visitor keeps talking", () => {
		const vad = new VoiceActivityDetector();
		feed(vad, 50, -66);
		const events = [
			...feed(vad, 50, -24, -120, false, words),
			...feed(vad, 20, -66), // 400 ms: past eager, before the hangover
			...feed(vad, 30, -24, -120, false, words),
			...feed(vad, 80, -66),
		];
		expect(events.map((e) => e.type)).toEqual(["start", "eager", "resume", "eager", "end"]);
	});

	it("says nothing about a sound too short to be speech", () => {
		const vad = new VoiceActivityDetector();
		feed(vad, 50, -66);
		const events = [...feed(vad, 6, -24), ...feed(vad, 80, -66)];
		expect(events).toEqual([]);
	});

	it("starts a turn once it sounds like speech, from its first syllable", () => {
		const vad = new VoiceActivityDetector();
		feed(vad, 50, -66);
		const events = feed(vad, 40, -24, -120, false, words);
		const start = events.find((e) => e.type === "start");
		expect(start).toBeDefined();
		const at = events.indexOf(start!);
		// However long it took to be sure, the utterance reaches back past the first frame of voice.
		const { preRollFrames } = start as Extract<VadEvent, { type: "start" }>;
		expect(preRollFrames).toBeGreaterThan(at + 1);
	});

	it("never sends held notes, however they come and go (beeps, a ringtone, clinking)", () => {
		const vad = new VoiceActivityDetector();
		feed(vad, 50, -66);
		expect(feed(vad, 300, -24, -120, false, notes)).toEqual([]);
		expect(feed(vad, 300, -24, -120, false, horn)).toEqual([]);
	});

	it("never sends an engine passing (its pitch moves, but it only swells slowly)", () => {
		const vad = new VoiceActivityDetector();
		feed(vad, 50, -66);
		expect(feed(vad, 200, -24, -120, false, engine)).toEqual([]);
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
		const events = feed(vad, 40, -12, -18, true, syllables);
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
		expect(feed(vad, 50, -20, -120, false, words).map((e) => e.type)).toContain("start");
		feed(vad, 80, -66);
		expect(vad.voiceDb).toBeCloseTo(-20, 0);
		// Someone across the room, or a TV: clearly a voice, but not the visitor.
		expect(feed(vad, 100, -40)).toEqual([]);
		feed(vad, 50, -34, -18, true);
		expect(feed(vad, 100, -32, -18, true)).toEqual([]);
		// The visitor themselves still can.
		expect(feed(vad, 40, -18, -18, true, syllables).map((e) => e.type)).toContain("barge-in");
	});

	it("ends a turn that runs too long", () => {
		const vad = new VoiceActivityDetector({ maxTurnMs: 2000 });
		feed(vad, 50, -66);
		const events = feed(vad, 140, -24, -120, false, words);
		// The cap ends the turn; continued speech then opens the next one.
		expect(events.slice(0, 2).map((e) => e.type)).toEqual(["start", "end"]);
	});
	it("does not take a beep or a whistle for a voice", () => {
		for (const hz of [2000, 1200, 600]) {
			const beep = new Float32Array(FRAME_SAMPLES * 2).map((_, i) =>
				Math.sin((2 * Math.PI * hz * i) / 16000),
			);
			expect(periodicity(beep)).toBe(0);
		}
	});

	it("is not interrupted by a horn holding one note", () => {
		const vad = new VoiceActivityDetector();
		feed(vad, 50, -66);
		feed(vad, 100, -34, -18, true);
		const events = feed(vad, 60, -10, -18, true, horn);
		expect(events.map((e) => e.type)).not.toContain("barge-in");
	});

	it("is not interrupted by a drone whose pitch moves but whose loudness doesn't (an engine)", () => {
		const drone = new VoiceActivityDetector();
		feed(drone, 50, -66);
		feed(drone, 100, -40, -18, true);
		expect(feed(drone, 45, -12, -18, true).map((e) => e.type)).not.toContain("barge-in");
		// The same voice in syllables does.
		const speech = new VoiceActivityDetector();
		feed(speech, 50, -66);
		feed(speech, 100, -40, -18, true);
		expect(feed(speech, 45, -12, -18, true, syllables).map((e) => e.type)).toContain("barge-in");
	});

	it("needs the visitor about as loud as they usually are to interrupt", () => {
		const vad = new VoiceActivityDetector();
		feed(vad, 50, -66);
		feed(vad, 50, -20, -120, false, words);
		feed(vad, 80, -66);
		feed(vad, 100, -40, -18, true);
		// A voice a few dB under theirs (someone nearby, a TV) is heard but doesn't cut Wisp off…
		expect(feed(vad, 100, -25, -18, true, syllables).map((e) => e.type)).not.toContain("barge-in");
		feed(vad, 50, -40, -18, true);
		// …the visitor does, from where they started.
		const events = feed(vad, 40, -19, -18, true, syllables);
		const barge = events.find((e) => e.type === "barge-in");
		expect(barge).toBeDefined();
		expect((barge as Extract<VadEvent, { type: "barge-in" }>).preRollFrames).toBeGreaterThan(15);
	});

	describe("other voices in the room (a TV, people nearby)", () => {
		/** The visitor has spoken once at -20 dBFS; then Wisp talks while a TV plays at -30. */
		function withTv() {
			const vad = new VoiceActivityDetector();
			feed(vad, 50, -66);
			feed(vad, 50, -20, -120, false, words);
			feed(vad, 80, -66);
			feed(vad, 100, -30, -60, true, words);
			return vad;
		}

		it("learns how loud they are while Wisp talks", () => {
			const vad = withTv();
			expect(vad.othersDb).toBeGreaterThan(-33);
			expect(vad.othersDb).toBeLessThanOrEqual(-26);
		});

		it("doesn't take them for the visitor, who still can be heard over them", () => {
			const vad = withTv();
			expect(feed(vad, 150, -30, -120, false, words)).toEqual([]);
			const events = [
				...feed(vad, 60, -20, -120, false, words),
				...feed(vad, 60, -30, -120, false, words),
			];
			// The TV carrying on doesn't hold the visitor's turn open.
			expect(events.map((e) => e.type)).toEqual(["start", "eager", "end"]);
		});

		it("forgets them once they stop", () => {
			const vad = withTv();
			feed(vad, 50 + 60 * 50, -66);
			expect(vad.othersDb).toBeUndefined();
		});

		it("takes a voice that talks on without a pause, quieter than the visitor, for a TV switched on", () => {
			const vad = new VoiceActivityDetector({ maxTurnMs: 3000 });
			feed(vad, 50, -66);
			feed(vad, 50, -20, -120, false, words);
			feed(vad, 80, -66);
			const events = feed(vad, 200, -25, -120, false, words);
			expect(events.map((e) => e.type)).toEqual(["start", "discard"]);
			expect(vad.othersDb).toBeCloseTo(-26, 0);
		});
	});

	describe("Wisp's own echo, heard late", () => {
		/** Wisp's voice: higher, with syllables, so its level curve has a shape to follow. */
		const wisp = (i: number) => {
			const syllable = Math.abs(Math.sin((2 * Math.PI * 3 * i * FRAME_SAMPLES) / 16000));
			return voice(-18 - 30 * (1 - syllable), i * FRAME_SAMPLES, 290, 50);
		};
		const gain = (frame: Float32Array, db: number) => frame.map((x) => x * 10 ** (db / 20));
		const quiet = () => new Float32Array(FRAME_SAMPLES).map(() => noise() * 0.0004);
		/** Wisp plays; the microphone hears it `delay` frames later, `couplingDb` down, plus `visitor`. */
		function talk(
			vad: VoiceActivityDetector,
			frames: number,
			delay: number,
			couplingDb: number,
			visitor?: (i: number) => Float32Array,
			start = 0,
		) {
			const events: VadEvent[] = [];
			for (let i = start; i < start + frames; i++) {
				const echo = i - delay >= 0 ? gain(wisp(i - delay), couplingDb) : quiet();
				const extra = visitor?.(i);
				const mic = echo.map((x, j) => x + (extra?.[j] ?? 0) + noise() * 0.0004);
				const event = vad.process(mic, wisp(i), true);
				if (event) events.push(event);
			}
			return events;
		}

		it("measures how late and how loud it comes back", () => {
			const vad = new VoiceActivityDetector();
			feed(vad, 50, -66);
			expect(talk(vad, 200, 9, -14)).toEqual([]);
			expect(vad.delay).toBeGreaterThanOrEqual(8);
			expect(vad.delay).toBeLessThanOrEqual(10);
			expect(vad.coupling).toBeGreaterThan(-18);
			expect(vad.coupling).toBeLessThan(-8);
		});

		it("never interrupts itself, even when the echo is loud and late (Bluetooth)", () => {
			const vad = new VoiceActivityDetector();
			feed(vad, 50, -66);
			const events = talk(vad, 300, 13, -2);
			expect(events.map((e) => e.type)).not.toContain("barge-in");
		});

		it("still lets the visitor talk over it", () => {
			const vad = new VoiceActivityDetector();
			feed(vad, 50, -66);
			talk(vad, 150, 4, -14);
			const events = talk(vad, 60, 4, -14, (i) => syllables(-18, i * FRAME_SAMPLES), 150);
			expect(events.map((e) => e.type)).toContain("barge-in");
		});
	});

	describe("what Wisp is playing", () => {
		const played = new Float32Array(FRAME_SAMPLES).fill(0.01);
		const playback = VoiceActivityDetector.playback;

		it("assumes the browser's voice, which the page can't hear, at a fixed level", () => {
			expect(playback(-120, { browserVoice: true, muted: false })).toBe(UNHEARD_VOICE_DB);
			expect(playback(played, { browserVoice: true, muted: false })).toBe(UNHEARD_VOICE_DB);
			expect(playback(played, { browserVoice: false, muted: false })).toBe(played);
			expect(playback(-30, { browserVoice: false, muted: false })).toBe(-30);
		});

		it("expects no echo while Wisp is muted", () => {
			expect(playback(-120, { browserVoice: true, muted: true })).toBe(-120);
			// A level is measured before the mute; a captured frame after it, so it is the truth.
			expect(playback(-30, { browserVoice: false, muted: true })).toBe(-120);
			expect(playback(played, { browserVoice: true, muted: true })).toBe(played);
		});

		it("hears the visitor over a muted browser voice as over silence", () => {
			const assumed = new VoiceActivityDetector();
			const muted = new VoiceActivityDetector();
			feed(assumed, 50, -66);
			feed(muted, 50, -66);
			// The browser's voice reads a reply while the room is quiet.
			feed(assumed, 5, -66, playback(-120, { browserVoice: true, muted: false }) as number, true);
			feed(muted, 5, -66, playback(-120, { browserVoice: true, muted: true }) as number, true);
			// An ordinary voice (-30 dBFS) is masked by the assumed echo only when Wisp is audible.
			expect(assumed.threshold()).toBeGreaterThan(-30);
			expect(muted.threshold()).toBeLessThan(-40);
		});
	});
});
