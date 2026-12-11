import type { SoundKind } from "../../../lib/wisp/sound-gate";

export interface PreviewSoundGroup {
	title: string;
	sounds: readonly { kind: SoundKind; label: string }[];
}

/**
 * Every sound Wisp makes, grouped by when it makes them, for the CMS sound
 * board (`wisp-editor.tsx`). Every kind in `sound-gate.ts` must be here, so
 * the owner can hear each one before visitors do (`wisp-sounds.test.ts`).
 */
export const PREVIEW_SOUNDS: readonly PreviewSoundGroup[] = [
	{
		title: "Talking",
		sounds: [
			{ kind: "hello", label: "Hello" },
			{ kind: "listen", label: "Listening" },
			{ kind: "heard", label: "Heard you" },
			{ kind: "hmm", label: "Thinking" },
			{ kind: "pop", label: "Pop" },
			{ kind: "happy", label: "Happy" },
			{ kind: "sad", label: "Sad" },
			{ kind: "oops", label: "Oops" },
		],
	},
	{
		title: "Touch",
		sounds: [
			{ kind: "chirp", label: "Chirp" },
			{ kind: "coo", label: "Coo" },
			{ kind: "boop", label: "Boop" },
			{ kind: "squeak", label: "Squeak" },
			{ kind: "giggle", label: "Giggle" },
			{ kind: "purr", label: "Purr" },
			{ kind: "whee", label: "Whee" },
			{ kind: "oof", label: "Oof" },
			{ kind: "gasp", label: "Gasp" },
		],
	},
	{
		title: "Moving",
		sounds: [
			{ kind: "blip", label: "Hop" },
			{ kind: "whoosh", label: "Whoosh" },
			{ kind: "plip", label: "Land" },
			{ kind: "splash", label: "Splash" },
			{ kind: "swoop", label: "Swoop" },
		],
	},
	{
		title: "Moods and games",
		sounds: [
			{ kind: "yawn", label: "Yawn" },
			{ kind: "sigh", label: "Sigh" },
			{ kind: "ooh", label: "Ooh" },
			{ kind: "chirrup", label: "Chirrup" },
			{ kind: "yay", label: "Yay" },
			{ kind: "dizzy", label: "Dizzy" },
			{ kind: "peekaboo", label: "Peekaboo" },
			{ kind: "wiggle", label: "Wiggle" },
			{ kind: "twirl", label: "Twirl" },
			{ kind: "blep", label: "Blep" },
			{ kind: "hum", label: "Hum" },
			{ kind: "sneeze", label: "Sneeze" },
			{ kind: "hiccup", label: "Hiccup" },
			{ kind: "gulp", label: "Gulp" },
			{ kind: "shake", label: "Shake" },
			{ kind: "doze", label: "Doze" },
		],
	},
	{
		title: "Expressions",
		sounds: [
			{ kind: "brighten", label: "Brighten" },
			{ kind: "wonder", label: "Wonder" },
			{ kind: "droop", label: "Droop" },
			{ kind: "eep", label: "Eep" },
		],
	},
];
