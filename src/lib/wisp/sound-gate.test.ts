import { describe, expect, it } from "bun:test";
import {
	AMBIENT_BUDGET,
	CUE_SOUNDS,
	EXPRESSION_GAP_MS,
	EXPRESSION_QUIET_MS,
	EXPRESSION_SOUNDS,
	FACE_SOUNDS,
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
		expect(gate.allow("chirp", 2_000, false)).toBe(false);
		expect(gate.allow("chirp", 2_500, false)).toBe(true);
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

	it("voices a change of face quietly, without crowding other sounds", () => {
		const gate = new SoundGate();
		expect(gate.allow("brighten", 0, true)).toBe(false);
		expect(gate.allow("brighten", 0, false)).toBe(true);
		expect(gate.allow("droop", EXPRESSION_GAP_MS - 1, false)).toBe(false);
		expect(gate.allow("droop", EXPRESSION_GAP_MS, false)).toBe(true);
		// A reaction just played: its sound already says what the new face says.
		const quiet = new SoundGate();
		expect(quiet.allow("giggle", 0, false)).toBe(true);
		expect(quiet.allow("brighten", EXPRESSION_QUIET_MS - 1, false)).toBe(false);
		expect(quiet.allow("brighten", EXPRESSION_QUIET_MS, false)).toBe(true);
		// Blips never use up the reaction budget.
		const busy = new SoundGate();
		for (let t = 0; t < 20 * EXPRESSION_GAP_MS; t += EXPRESSION_GAP_MS)
			busy.allow("wonder", t, false);
		expect(busy.allow("boop", 20 * EXPRESSION_GAP_MS + EXPRESSION_QUIET_MS, false)).toBe(true);
	});

	it("gives every face but rest a blip from the expression family", () => {
		expect(FACE_SOUNDS.neutral).toBeUndefined();
		for (const kind of Object.values(FACE_SOUNDS)) expect(EXPRESSION_SOUNDS.has(kind)).toBe(true);
		expect(FACE_SOUNDS.happy).toBe("brighten");
		expect(FACE_SOUNDS.bored).toBe("droop");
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
