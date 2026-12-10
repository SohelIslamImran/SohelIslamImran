import type { WispMood } from "./protocol";

/**
 * When Wisp may make a sound. Sounds are seasoning: frequent enough to feel
 * alive, rare enough that nobody reaches for the mute button.
 *
 * Every sound belongs to one family (`SOUND_FAMILY`), and each family has its
 * own rule:
 *   - `cue` sounds mark conversation moments (listening, heard, oops). The
 *     visitor caused them, so they always play (spaced by a hair).
 *   - `touch` sounds answer the visitor's hand (hover, petting, a toss), and
 *     `mood` sounds are Wisp's own feelings and idle play (a yawn, a hum, a
 *     sneeze). Both are ambient: per-kind cooldowns (moods' are long), one
 *     shared budget per half minute, and never while Wisp is speaking.
 *   - `movement` sounds follow the body (a hop, a flight, a landing). Wisp
 *     moves often, so they are the most rationed: their own small budget, a
 *     cooldown each, never over the voice, and they give way to any other
 *     sound that just played (the reaction says enough).
 *   - `expression` blips voice a change of face. They are the quietest, share
 *     one short cooldown, stay out of the budgets, and give way to any sound
 *     that just played.
 *
 * Nothing plays before the visitor opts in to sound (their first tap on Wisp);
 * that rule lives in the session, which owns the audio context.
 */

export type SoundFamily = "cue" | "touch" | "mood" | "movement" | "expression";

/** Every sound Wisp can make, and its family. */
export const SOUND_FAMILY = {
	// Conversation cues.
	hello: "cue",
	listen: "cue",
	heard: "cue",
	hmm: "cue",
	pop: "cue",
	oops: "cue",
	happy: "cue",
	sad: "cue",
	// Reactions to touch and play.
	chirp: "touch",
	coo: "touch",
	boop: "touch",
	squeak: "touch",
	giggle: "touch",
	purr: "touch",
	whee: "touch",
	oof: "touch",
	gasp: "touch",
	// Moving about.
	blip: "movement",
	whoosh: "movement",
	plip: "movement",
	splash: "movement",
	swoop: "movement",
	// Wisp's own feelings, greetings and idle play.
	yawn: "mood",
	sigh: "mood",
	ooh: "mood",
	chirrup: "mood",
	yay: "mood",
	dizzy: "mood",
	peekaboo: "mood",
	wiggle: "mood",
	twirl: "mood",
	blep: "mood",
	hum: "mood",
	sneeze: "mood",
	hiccup: "mood",
	gulp: "mood",
	shake: "mood",
	doze: "mood",
	// Expression blips: the face changed.
	brighten: "expression",
	wonder: "expression",
	droop: "expression",
	eep: "expression",
} as const satisfies Record<string, SoundFamily>;

export type SoundKind = keyof typeof SOUND_FAMILY;

export const SOUND_KINDS = Object.keys(SOUND_FAMILY) as SoundKind[];

const kindsOf = (family: SoundFamily): ReadonlySet<SoundKind> =>
	new Set(SOUND_KINDS.filter((kind) => SOUND_FAMILY[kind] === family));

export const CUE_SOUNDS = kindsOf("cue");
export const MOVEMENT_SOUNDS = kindsOf("movement");
export const EXPRESSION_SOUNDS = kindsOf("expression");

/** Milliseconds before the same sound may play again (cues have none). */
export const SOUND_COOLDOWN_MS: Partial<Record<SoundKind, number>> = {
	// Hover sounds alternate, so a visitor who comes back after a breath is greeted again.
	chirp: 2_500,
	coo: 2_500,
	boop: 700,
	squeak: 1_500,
	giggle: 1_600,
	purr: 2_400,
	whee: 1_500,
	oof: 1_500,
	gasp: 4_000,
	// The body: a landing after every flight would be a metronome.
	blip: 2_500,
	whoosh: 5_000,
	plip: 2_000,
	splash: 8_000,
	swoop: 10_000,
	// Moods come from Wisp, not a touch, so they are rarer still.
	yawn: 20_000,
	sigh: 90_000,
	ooh: 12_000,
	chirrup: 30_000,
	yay: 15_000,
	dizzy: 6_000,
	peekaboo: 20_000,
	wiggle: 12_000,
	twirl: 12_000,
	blep: 25_000,
	hum: 45_000,
	sneeze: 40_000,
	hiccup: 20_000,
	gulp: 25_000,
	shake: 25_000,
	doze: 60_000,
};

/** Touch and mood sounds together, per window. */
export const AMBIENT_BUDGET = { count: 8, windowMs: 30_000 } as const;
/** Movement sounds, per window: a few, then the body moves in silence. */
export const MOVEMENT_BUDGET = { count: 4, windowMs: 20_000 } as const;
/** Movement sounds wait this long after any other sound, and after each other. */
export const MOVEMENT_QUIET_MS = 450;
/** Expression blips share this gap, and wait this long after any other sound. */
export const EXPRESSION_GAP_MS = 1_400;
export const EXPRESSION_QUIET_MS = 600;
/** No two sounds closer than this (they would blur into one). */
export const MIN_GAP_MS = 90;

export class SoundGate {
	#last = new Map<SoundKind, number>();
	#lastAny = -Infinity;
	/** When recent ambient and movement sounds played, for their budgets. */
	#spent = { ambient: [] as number[], movement: [] as number[] };
	#lastExpression = -Infinity;

	allow(kind: SoundKind, now: number, speaking: boolean): boolean {
		const family: SoundFamily = SOUND_FAMILY[kind];
		if (family === "expression") {
			if (speaking || now - this.#lastAny < EXPRESSION_QUIET_MS) return false;
			if (now - this.#lastExpression < EXPRESSION_GAP_MS) return false;
			this.#lastExpression = this.#lastAny = now;
			return true;
		}
		if (now - this.#lastAny < MIN_GAP_MS) return false;
		if (family !== "cue") {
			if (speaking) return false;
			const cooldown = SOUND_COOLDOWN_MS[kind] ?? 0;
			if (now - (this.#last.get(kind) ?? -Infinity) < cooldown) return false;
			const moving = family === "movement";
			if (moving && now - this.#lastAny < MOVEMENT_QUIET_MS) return false;
			const budget = moving ? MOVEMENT_BUDGET : AMBIENT_BUDGET;
			const pool = moving ? "movement" : "ambient";
			const recent = this.#spent[pool].filter((t) => now - t < budget.windowMs);
			if (recent.length >= budget.count) return false;
			recent.push(now);
			this.#spent[pool] = recent;
		}
		this.#last.set(kind, now);
		this.#lastAny = now;
		return true;
	}
}

/**
 * How a mood colours every sound: `pitch` (a multiplier), `bright` (scales
 * the low-pass cutoff: open and sparkly when glad, muffled when low) and
 * `pace` (scales timing: quick when excited, slow and drawn out when sleepy).
 */
export interface SoundColour {
	pitch: number;
	bright: number;
	pace: number;
}

export function colourForMood(mood: WispMood | undefined): SoundColour {
	switch (mood) {
		case "happy":
		case "proud":
			return { pitch: 1.06, bright: 1.15, pace: 0.94 };
		case "laugh":
			return { pitch: 1.08, bright: 1.2, pace: 0.9 };
		case "surprised":
			return { pitch: 1.1, bright: 1.2, pace: 0.88 };
		case "shy":
			return { pitch: 1.03, bright: 0.85, pace: 1.06 };
		case "curious":
		case "thinking":
			return { pitch: 1.02, bright: 1, pace: 1.04 };
		case "sad":
			return { pitch: 0.9, bright: 0.7, pace: 1.15 };
		case "sleepy":
			return { pitch: 0.9, bright: 0.65, pace: 1.22 };
		default:
			return { pitch: 1, bright: 1, pace: 1 };
	}
}

/** Sounds follow the face: brighter when happy or surprised, lower when sad or sleepy. */
export function pitchForMood(mood: WispMood | undefined): number {
	return colourForMood(mood).pitch;
}

/**
 * Where a sound came from and how hard: `pan` is Wisp's place across the
 * window (-1 left edge, 1 right edge; sounds use a narrow part of the stereo
 * field), `strength` 0–1 is how fast it flew or how hard it landed (quieter
 * and softer when gentle). Both are optional; movement sounds default to a
 * gentle 0.5.
 */
export interface SoundDetail {
	pan?: number;
	strength?: number;
}

/** Life-engine reactions and the sounds that voice them (a choice keeps repeats fresh). */
export const REACTION_SOUNDS = {
	hover: ["chirp", "coo", "boop"],
	pet: ["giggle"],
	purr: ["purr"],
	grab: ["squeak", "oof"],
	throw: ["whee"],
	land: ["plip"],
	startle: ["gasp"],
	wake: ["yawn"],
	greet: ["hello"],
	celebrate: ["happy"],
	// Moods and play (switchable with `wisp.sounds.moods`).
	sigh: ["sigh"],
	linger: ["ooh"],
	welcome: ["chirrup"],
	excited: ["yay"],
	dizzy: ["dizzy"],
	peek: ["peekaboo"],
	theme: ["ooh"],
	// Games and tricks the visitor starts.
	tag: ["giggle", "whee"],
	caught: ["yay", "giggle"],
	sniff: ["ooh", "chirp"],
	trick: ["whee"],
	// Moving about: a hop in place, setting off on a long flight, a wet landing
	// after one, and flying back into view after the visitor scrolled away.
	hop: ["blip"],
	fly: ["whoosh"],
	splash: ["splash"],
	catchup: ["swoop"],
	// Greetings: a side-to-side wiggle, and turning round on the spot.
	wave: ["wiggle"],
	spin: ["twirl"],
	// Things it does by itself while idle (switchable with `wisp.sounds.moods`).
	blep: ["blep"],
	yawn: ["yawn"],
	hum: ["hum"],
	sneeze: ["sneeze"],
	hiccup: ["hiccup"],
	gulp: ["gulp"],
	shake: ["shake"],
	doze: ["doze"],
} as const satisfies Record<string, readonly SoundKind[]>;

export type LifeReaction = keyof typeof REACTION_SOUNDS;

/** Reactions that voice Wisp's own mood or play rather than a touch. */
export const MOOD_REACTIONS: ReadonlySet<LifeReaction> = new Set([
	"sigh",
	"linger",
	"welcome",
	"excited",
	"dizzy",
	"peek",
	"theme",
	"blep",
	"yawn",
	"hum",
	"sneeze",
	"hiccup",
	"gulp",
	"shake",
	"doze",
]);

/** Wisp's faces: the moods it can be given, plus the two it finds by itself. */
export type FaceName = WispMood | "bored" | "excited";

/**
 * The blip each new face makes: brightening faces rise, wondering ones lilt,
 * drooping ones fall, startled ones squeak. A return to rest is silent.
 */
export const FACE_SOUNDS: Partial<Record<FaceName, SoundKind>> = {
	happy: "brighten",
	proud: "brighten",
	laugh: "brighten",
	excited: "brighten",
	curious: "wonder",
	thinking: "wonder",
	surprised: "eep",
	shy: "eep",
	sad: "droop",
	sleepy: "droop",
	bored: "droop",
};
