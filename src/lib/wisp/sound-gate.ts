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
	| "peekaboo";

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
	chirp: 6_000,
	coo: 6_000,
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

export const AMBIENT_BUDGET = { count: 8, windowMs: 30_000 } as const;
/** No two sounds closer than this (they would blur into one). */
export const MIN_GAP_MS = 90;

export class SoundGate {
	#last = new Map<SoundKind, number>();
	#lastAny = -Infinity;
	#ambient: number[] = [];

	allow(kind: SoundKind, now: number, speaking: boolean): boolean {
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
	hover: ["chirp", "coo"],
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
]);
