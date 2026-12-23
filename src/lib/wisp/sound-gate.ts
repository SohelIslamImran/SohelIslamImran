import type { WispMood } from "./protocol";

export type SoundFamily = "cue" | "touch" | "mood" | "movement" | "expression";

export const SOUND_FAMILY = {
	hello: "cue",
	listen: "cue",
	heard: "cue",
	hmm: "cue",
	pop: "cue",
	oops: "cue",
	happy: "cue",
	sad: "cue",
	chirp: "touch",
	coo: "touch",
	boop: "touch",
	squeak: "touch",
	giggle: "touch",
	purr: "touch",
	whee: "touch",
	oof: "touch",
	gasp: "touch",
	blip: "movement",
	whoosh: "movement",
	plip: "movement",
	splash: "movement",
	swoop: "movement",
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

export const SOUND_COOLDOWN_MS: Partial<Record<SoundKind, number>> = {
	chirp: 2_500,
	coo: 2_500,
	boop: 700,
	squeak: 1_500,
	giggle: 1_600,
	purr: 2_400,
	whee: 1_500,
	oof: 1_500,
	gasp: 4_000,
	blip: 2_500,
	whoosh: 5_000,
	plip: 2_000,
	splash: 8_000,
	swoop: 10_000,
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

export const AMBIENT_BUDGET = { count: 8, windowMs: 30_000 } as const;
export const MOVEMENT_BUDGET = { count: 4, windowMs: 20_000 } as const;
export const MOVEMENT_QUIET_MS = 450;
export const EXPRESSION_GAP_MS = 1_400;
export const EXPRESSION_QUIET_MS = 600;
export const MIN_GAP_MS = 90;

export class SoundGate {
	#last = new Map<SoundKind, number>();
	#lastAny = -Infinity;
	#spent = { ambient: [] as number[], movement: [] as number[] };
	#lastExpression = -Infinity;

	allow(kind: SoundKind, now: number, speaking: boolean, echo = false): boolean {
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
			const cooldown = echo && kind === "hum" ? 1800 : (SOUND_COOLDOWN_MS[kind] ?? 0);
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

export function pitchForMood(mood: WispMood | undefined): number {
	return colourForMood(mood).pitch;
}

export interface SoundDetail {
	tune?: readonly number[];
	pan?: number;
	strength?: number;
}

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
	sigh: ["sigh"],
	linger: ["ooh"],
	welcome: ["chirrup"],
	excited: ["yay"],
	dizzy: ["dizzy"],
	peek: ["peekaboo"],
	theme: ["ooh"],
	tag: ["giggle", "whee"],
	caught: ["yay", "giggle"],
	sniff: ["ooh", "chirp"],
	trick: ["whee"],
	hop: ["blip"],
	fly: ["whoosh"],
	splash: ["splash"],
	catchup: ["swoop"],
	wave: ["wiggle"],
	spin: ["twirl"],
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

export type FaceName = WispMood | "bored" | "excited";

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
