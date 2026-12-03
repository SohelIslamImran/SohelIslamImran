import { describe, expect, it } from "bun:test";
import {
	AMBIENT_BUDGET,
	CUE_SOUNDS,
	MIN_GAP_MS,
	MOOD_REACTIONS,
	REACTION_SOUNDS,
	SOUND_COOLDOWN_MS,
	SoundGate,
	pitchForMood,
} from "./sound-gate";

describe("SoundGate", () => {
	it("always lets conversation cues through, just spaced apart", () => {
		const gate = new SoundGate();
		expect(gate.allow("listen", 0, true)).toBe(true);
		expect(gate.allow("heard", MIN_GAP_MS - 1, true)).toBe(false);
		expect(gate.allow("heard", MIN_GAP_MS, true)).toBe(true);
	});

	it("keeps reactions quiet while Wisp is speaking", () => {
		const gate = new SoundGate();
		expect(gate.allow("giggle", 0, true)).toBe(false);
		expect(gate.allow("giggle", 0, false)).toBe(true);
	});

	it("does not repeat a reaction within its cooldown", () => {
		const gate = new SoundGate();
		expect(gate.allow("chirp", 0, false)).toBe(true);
		expect(gate.allow("chirp", 3_000, false)).toBe(false);
		expect(gate.allow("chirp", 6_000, false)).toBe(true);
	});

	it("caps reactions per half minute so play never turns into noise", () => {
		const gate = new SoundGate();
		let played = 0;
		for (let t = 0; t < AMBIENT_BUDGET.windowMs; t += 1_000) {
			if (gate.allow("boop", t, false)) played++;
		}
		expect(played).toBe(AMBIENT_BUDGET.count);
		expect(gate.allow("boop", AMBIENT_BUDGET.windowMs + 1_000, false)).toBe(true);
	});

	it("follows the mood with pitch", () => {
		expect(pitchForMood("happy")).toBeGreaterThan(1);
		expect(pitchForMood("sad")).toBeLessThan(1);
		expect(pitchForMood(undefined)).toBe(1);
	});

	it("treats mood sounds as rare reactions: never over the voice, long cooldowns", () => {
		for (const reaction of MOOD_REACTIONS) {
			for (const kind of REACTION_SOUNDS[reaction]) {
				expect(CUE_SOUNDS.has(kind)).toBe(false);
				expect(SOUND_COOLDOWN_MS[kind]).toBeGreaterThanOrEqual(6_000);
				expect(new SoundGate().allow(kind, 0, true)).toBe(false);
			}
		}
	});
});
