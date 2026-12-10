import type { WispMood } from "./protocol";

/**
 * When Wisp may make a sound. Sounds are seasoning: frequent enough to feel
 * alive, rare enough that nobody reaches for the mute button.
 *
 * Two families:
 *   - `cue` sounds mark conversation moments (listening, heard, oops). The
 *     visitor caused them, so they always play (spaced by a hair).
 *   - `ambient` sounds are reactions to touch and play (hover, petting, toss).
 *     They have per-kind cooldowns, a shared budget per half minute, and are
 *     skipped while Wisp is speaking so they never talk over it.
 *   - `expression` blips voice a change of face. They are the quietest, share
 *     one short cooldown, stay out of the ambient budget, and give way to any
 *     sound that just played (the reaction that changed the face says enough).
 *
 * Nothing plays before the visitor opts in to sound (their first tap on Wisp);
 * that rule lives in the session, which owns the audio context.
 */

export type SoundKind =
	// Conversation cues.
	| "hello"
	| "listen"
	| "heard"
	| "hmm"
	| "pop"
	| "oops"
	| "happy"
	| "sad"
	| "yawn"
	// Reactions to touch and play.
	| "chirp"
	| "coo"
	| "boop"
	| "squeak"
	| "giggle"
	| "purr"
	| "whee"
	| "oof"
	| "gasp"
	// Moods and play: Wisp's own feelings, after the visitor has opted in to sound.
	| "sigh"
	| "ooh"
	| "chirrup"
	| "yay"
	| "dizzy"
	| "peekaboo"
	// Expression blips: the face changed.
	| "brighten"
	| "wonder"
	| "droop"
	| "eep";

export const CUE_SOUNDS: ReadonlySet<SoundKind> = new Set([
	"hello",
	"listen",
	"heard",
	"hmm",
	"pop",
	"oops",
	"happy",
	"sad",
]);

/** Milliseconds before the same ambient sound may play again. */
export const SOUND_COOLDOWN_MS: Partial<Record<SoundKind, number>> = {
	// Hover sounds alternate, so a visitor who comes back after a breath is greeted again.
	chirp: 2_500,
	coo: 2_500,
	boop: 700,
	squeak: 1_500,
	giggle: 1_600,
	purr: 2_400,
	whee: 1_500,
	oof: 900,
	gasp: 4_000,
	yawn: 20_000,
	// Mood sounds come from Wisp, not a touch, so they are rarer still.
	sigh: 90_000,
	ooh: 12_000,
	chirrup: 30_000,
	yay: 15_000,
	dizzy: 6_000,
	peekaboo: 20_000,
};

export const EXPRESSION_SOUNDS: ReadonlySet<SoundKind> = new Set([
	"brighten",
	"wonder",
	"droop",
	"eep",
]);
/** Expression blips share this gap, and wait this long after any other sound. */
export const EXPRESSION_GAP_MS = 1_400;
export const EXPRESSION_QUIET_MS = 600;

export const AMBIENT_BUDGET = { count: 8, windowMs: 30_000 } as const;
/** No two sounds closer than this (they would blur into one). */
export const MIN_GAP_MS = 90;

export class SoundGate {
	#last = new Map<SoundKind, number>();
	#lastAny = -Infinity;
	#ambient: number[] = [];
	#lastExpression = -Infinity;

	allow(kind: SoundKind, now: number, speaking: boolean): boolean {
		if (EXPRESSION_SOUNDS.has(kind)) {
			if (speaking || now - this.#lastAny < EXPRESSION_QUIET_MS) return false;
			if (now - this.#lastExpression < EXPRESSION_GAP_MS) return false;
			this.#lastExpression = this.#lastAny = now;
			return true;
		}
		if (now - this.#lastAny < MIN_GAP_MS) return false;
		const cue = CUE_SOUNDS.has(kind);
		if (!cue) {
			if (speaking) return false;
			const cooldown = SOUND_COOLDOWN_MS[kind] ?? 0;
			if (now - (this.#last.get(kind) ?? -Infinity) < cooldown) return false;
			this.#ambient = this.#ambient.filter((t) => now - t < AMBIENT_BUDGET.windowMs);
			if (this.#ambient.length >= AMBIENT_BUDGET.count) return false;
			this.#ambient.push(now);
		}
		this.#last.set(kind, now);
		this.#lastAny = now;
		return true;
	}
}

/** Sounds follow the face: brighter when happy or surprised, lower when sad or sleepy. */
export function pitchForMood(mood: WispMood | undefined): number {
	switch (mood) {
		case "happy":
		case "proud":
		case "laugh":
			return 1.06;
		case "surprised":
			return 1.1;
		case "shy":
			return 1.03;
		case "sad":
		case "sleepy":
			return 0.9;
		default:
			return 1;
	}
}

/** Life-engine reactions and the sounds that voice them (a choice keeps repeats fresh). */
export const REACTION_SOUNDS = {
	hover: ["chirp", "coo", "boop"],
	pet: ["giggle"],
	purr: ["purr"],
	grab: ["squeak"],
	throw: ["whee"],
	land: ["oof", "boop"],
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
	hop: ["chirp"],
	fly: ["whee"],
	splash: ["oof", "boop"],
	catchup: ["whee"],
	// Greetings: a side-to-side wiggle, and turning round on the spot.
	wave: ["chirrup"],
	spin: ["whee"],
	// Things it does by itself while idle (switchable with `wisp.sounds.moods`).
	blep: ["peekaboo"],
	yawn: ["yawn"],
	hum: ["ooh"],
	sneeze: ["dizzy"],
	hiccup: ["dizzy"],
	gulp: ["yay"],
	shake: ["dizzy"],
	doze: ["sigh"],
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
