import { describe, expect, it } from "bun:test";
import { WISP_MOODS } from "./protocol";
import {
	AMBIENT_BUDGET,
	CUE_SOUNDS,
	EXPRESSION_GAP_MS,
	EXPRESSION_QUIET_MS,
	EXPRESSION_SOUNDS,
	FACE_SOUNDS,
	MIN_GAP_MS,
	MOOD_REACTIONS,
	MOVEMENT_BUDGET,
	MOVEMENT_QUIET_MS,
	MOVEMENT_SOUNDS,
	REACTION_SOUNDS,
	SOUND_COOLDOWN_MS,
	SOUND_FAMILY,
	SOUND_KINDS,
	SoundGate,
	colourForMood,
	pitchForMood,
	type LifeReaction,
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

	it("moves quietly: never over the voice, after another sound, or more than its budget", () => {
		const gate = new SoundGate();
		expect(gate.allow("plip", 0, true)).toBe(false);
		// A reaction just played: the landing that follows it stays silent.
		expect(gate.allow("giggle", 0, false)).toBe(true);
		expect(gate.allow("plip", MOVEMENT_QUIET_MS - 1, false)).toBe(false);
		expect(gate.allow("plip", MOVEMENT_QUIET_MS, false)).toBe(true);
		expect(gate.allow("plip", MOVEMENT_QUIET_MS + 1_000, false)).toBe(false);

		// Hopping and flying about all the time: a few sounds, then silence.
		const busy = new SoundGate();
		let played = 0;
		for (let t = 0; t < MOVEMENT_BUDGET.windowMs; t += 600) {
			for (const kind of MOVEMENT_SOUNDS) if (busy.allow(kind, t, false)) played++;
		}
		expect(played).toBe(MOVEMENT_BUDGET.count);
		// Movement has its own budget: a touch still answers.
		expect(busy.allow("giggle", MOVEMENT_BUDGET.windowMs, false)).toBe(true);
	});

	it("gives every movement sound a cooldown of its own", () => {
		for (const kind of MOVEMENT_SOUNDS) {
			expect(SOUND_COOLDOWN_MS[kind]).toBeGreaterThanOrEqual(2_000);
		}
		// Fling bounces land several times a second: one plip, not a patter.
		const gate = new SoundGate();
		let plips = 0;
		for (let t = 0; t < 1_900; t += 150) if (gate.allow("plip", t, false)) plips++;
		expect(plips).toBe(1);
	});

	it("puts every sound in one family, and only touch and moods share the ambient budget", () => {
		expect(new Set(SOUND_KINDS).size).toBe(SOUND_KINDS.length);
		for (const kind of SOUND_KINDS) {
			const family = SOUND_FAMILY[kind];
			expect(CUE_SOUNDS.has(kind)).toBe(family === "cue");
			expect(MOVEMENT_SOUNDS.has(kind)).toBe(family === "movement");
			expect(EXPRESSION_SOUNDS.has(kind)).toBe(family === "expression");
			// Everything but cues and blips (which share one gap) waits its own cooldown.
			if (family === "touch" || family === "mood" || family === "movement") {
				expect(SOUND_COOLDOWN_MS[kind]).toBeGreaterThan(0);
			}
		}
	});

	it("gives every face but rest a blip from the expression family", () => {
		expect(FACE_SOUNDS.neutral).toBeUndefined();
		for (const kind of Object.values(FACE_SOUNDS)) expect(EXPRESSION_SOUNDS.has(kind)).toBe(true);
		expect(FACE_SOUNDS.happy).toBe("brighten");
		expect(FACE_SOUNDS.bored).toBe("droop");
	});

	it("colours sounds by mood: pitch, brightness and pace", () => {
		expect(pitchForMood("happy")).toBeGreaterThan(1);
		expect(pitchForMood("sad")).toBeLessThan(1);
		expect(pitchForMood(undefined)).toBe(1);
		expect(colourForMood(undefined)).toEqual({ pitch: 1, bright: 1, pace: 1 });
		const glad = colourForMood("laugh");
		const sleepy = colourForMood("sleepy");
		expect(glad.bright).toBeGreaterThan(1);
		expect(glad.pace).toBeLessThan(1);
		expect(sleepy.bright).toBeLessThan(1);
		expect(sleepy.pace).toBeGreaterThan(1);
		// Gentle: a mood tints the palette, it never turns it into another creature.
		for (const mood of WISP_MOODS) {
			for (const value of Object.values(colourForMood(mood))) {
				expect(value).toBeGreaterThanOrEqual(0.6);
				expect(value).toBeLessThanOrEqual(1.25);
			}
		}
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

	it("voices the body's moves and idle play with sounds of their own", () => {
		const own: [LifeReaction, string][] = [
			["hop", "blip"],
			["fly", "whoosh"],
			["land", "plip"],
			["splash", "splash"],
			["catchup", "swoop"],
			["wave", "wiggle"],
			["spin", "twirl"],
			["blep", "blep"],
			["yawn", "yawn"],
			["hum", "hum"],
			["sneeze", "sneeze"],
			["hiccup", "hiccup"],
			["gulp", "gulp"],
			["shake", "shake"],
			["doze", "doze"],
		];
		for (const [reaction, kind] of own) expect(REACTION_SOUNDS[reaction]).toEqual([kind] as never);
		for (const reaction of ["hop", "fly", "land", "splash", "catchup"] as const) {
			for (const kind of REACTION_SOUNDS[reaction]) expect(SOUND_FAMILY[kind]).toBe("movement");
		}
		// Every sound in the palette is voiced by something.
		const voiced = new Set<string>([
			...Object.values(REACTION_SOUNDS).flat(),
			...Object.values(FACE_SOUNDS),
			...CUE_SOUNDS,
		]);
		for (const kind of SOUND_KINDS) expect(voiced.has(kind)).toBe(true);
	});
});
