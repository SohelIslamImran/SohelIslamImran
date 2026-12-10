import type { WispMood } from "../../lib/wisp/protocol";
import {
	colourForMood,
	SOUND_FAMILY,
	SoundGate,
	type SoundDetail,
	type SoundKind,
} from "../../lib/wisp/sound-gate";

export type { SoundKind } from "../../lib/wisp/sound-gate";

/**
 * Wisp's non-verbal voice: tiny synthesised sounds, never recordings, so every
 * one is slightly different (pitch, timing and scatter are jittered) and the
 * whole palette weighs nothing. The rules for when a sound may play live in
 * `SoundGate` (pure and tested); this module only makes the sound.
 *
 * Character: a drop of liquid glass. Small, soft, rounded, watery. The
 * palette is built from six voices, each something water or glass does:
 *   - `drop`: a bubble or droplet, a sine whose pitch rises fast as it closes
 *     (plips, bloops, giggles, the hop);
 *   - `bell`: glass, inharmonic partials ringing down, the high ones first,
 *     with a slow shimmer (ideas, sparkles, happiness);
 *   - `tone`: a sung note with a pitch arc and vibrato (squeaks, whees);
 *   - `coo`: a soft voice through two vowel formants, one vowel gliding into
 *     the next (coos, sighs, the yawn, the hum). Always a single sustained
 *     sound or a tune, never syllables: Wisp does not babble;
 *   - `air`: band-passed noise with a sweeping centre (breath, flight, the
 *     sneeze, a splash);
 *   - `purr`: a warm low voice and breath, pulsing.
 *
 * Moods colour everything (`colourForMood`): pitch, brightness (the low-pass)
 * and pace. A `SoundDetail` places the sound in a narrow stereo field by
 * Wisp's place on screen and scales it by how hard it moved. A low-pass on
 * every sound keeps it under 6 kHz: nothing sharp.
 */

/** Seconds, Hz, and 0–1 gains throughout. `at` is from the sound's start. */
interface Layer {
	at: number;
	dur: number;
	gain?: number;
	/** Stereo offset from Wisp's place, -1 to 1 (a wiggle, droplets flying off). */
	pan?: number;
}

/** A droplet or bubble: rises by `rise` (below 1: a bloop that falls). */
export interface Drop extends Layer {
	type: "drop";
	freq: number;
	rise: number;
}

/** Glass: partials at 1, 2.76 and 5.4 times `freq`, plus a slow beating twin. */
export interface Bell extends Layer {
	type: "bell";
	freq: number;
}

/** A sung note: `from` → (`peak` at 45%) → `to`. */
export interface Tone extends Layer {
	type: "tone";
	from: number;
	to: number;
	peak?: number;
	shape?: "sine" | "triangle";
	/** Vibrato depth as a fraction of pitch. */
	vibrato?: number;
}

export type Vowel = "oo" | "oh" | "ah" | "mm";

/** A coo: a tone shaped by vowel formants, gliding from `vowel` to `toVowel`. */
export interface Coo extends Omit<Tone, "type" | "shape"> {
	type: "coo";
	vowel: Vowel;
	toVowel?: Vowel;
}

/** Breath and wind: noise through a band-pass sweeping `from` → (`peak`) → `to`. */
export interface Air extends Layer {
	type: "air";
	from: number;
	to: number;
	peak?: number;
	/** Band-pass Q: higher is more whistly. */
	q?: number;
	/** Fraction of `dur` spent swelling in (the rest fades). */
	swell?: number;
	/** Amplitude flutter in Hz (droplets shaken off). */
	flutter?: number;
}

/** A purr: a voice at `freq` and breath, pulsing `rate` times a second. */
export interface Purr extends Layer {
	type: "purr";
	freq: number;
	rate: number;
}

export type Voice = Drop | Bell | Tone | Coo | Air | Purr;

export interface Recipe {
	layers: Voice[];
	/** Low-pass cutoff; lower is softer. Moods move it. */
	tone: number;
	/** The sound's loudness, 0–1, before strength and volume. */
	level: number;
}

/**
 * Formants for a creature a few centimetres tall: higher than a person's.
 * [F1, F2] in Hz.
 */
export const VOWELS: Record<Vowel, readonly [number, number]> = {
	oo: [420, 980],
	oh: [560, 1150],
	ah: [880, 1500],
	mm: [320, 1250],
};

/** Glass partials: [ratio, gain, ring as a fraction of the note]. */
export const BELL_PARTIALS = [
	[1, 1, 1],
	[1.004, 0.35, 0.9],
	[2.76, 0.28, 0.5],
	[5.4, 0.09, 0.28],
] as const;

/** Nothing sounds above this: the top of Wisp's voice is soft, never sharp. */
export const CEILING_HZ = 5_000;
/** Breath and wind get a second, lower ceiling: noise hisses where a tone would not. */
const AIR_CEILING_HZ = 3_400;
/** Glass partials above this are left out: they would glint rather than ring. */
const BELL_CEILING_HZ = 4_200;

/** A major pentatonic from G5: Wisp's tunes and sparkles stay in key. */
const PENTA = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21];
const note = (step: number) => 784 * 2 ** ((PENTA[step] ?? 0) / 12);

type Random = () => number;

/**
 * The palette. Values are starting points: `recipe` scatters what a real
 * creature would vary (how many droplets, which tune) and `render` jitters
 * pitch and timing on top. `strength` (0–1) is how hard it moved.
 */
export function recipe(kind: SoundKind, strength = 1, random: Random = Math.random): Recipe {
	const between = (lo: number, hi: number) => lo + random() * (hi - lo);
	const s = Math.max(0, Math.min(1, strength));
	switch (kind) {
		// ── Conversation cues ──────────────────────────────────────────────
		case "hello":
			// Hi! A droplet, then a glass note a fifth up that turns up at the end.
			return {
				layers: [
					{ type: "drop", at: 0, dur: 0.09, freq: note(0), rise: 1.3 },
					{ type: "bell", at: 0.1, dur: 0.55, freq: note(3), gain: 0.7 },
					{ type: "tone", at: 0.1, dur: 0.14, from: note(3), to: note(4), gain: 0.35 },
				],
				tone: 5_000,
				level: 0.31,
			};
		case "listen":
			// Ears open: a bubble rising, a faint glass glint.
			return {
				layers: [
					{ type: "drop", at: 0, dur: 0.07, freq: 880, rise: 1.6 },
					{ type: "bell", at: 0.03, dur: 0.28, freq: 1_760, gain: 0.3 },
				],
				tone: 5_000,
				level: 0.54,
			};
		case "heard":
			// Got it: two soft droplets, the second higher.
			return {
				layers: [
					{ type: "drop", at: 0, dur: 0.06, freq: 1_046, rise: 1.3 },
					{ type: "drop", at: 0.08, dur: 0.07, freq: 1_318, rise: 1.25, gain: 0.8 },
				],
				tone: 4_600,
				level: 0.53,
			};
		case "hmm":
			// Thinking: a closed-mouth coo, rising a little.
			return {
				layers: [
					{
						type: "coo",
						at: 0,
						dur: 0.36,
						from: 520,
						peak: 600,
						to: 690,
						vowel: "mm",
						vibrato: 0.015,
					},
				],
				tone: 1_700,
				level: 0.24,
			};
		case "pop":
			// A bubble bursting: a quick upward bloop with a breath of spray.
			return {
				layers: [
					{ type: "drop", at: 0, dur: 0.05, freq: 560, rise: 2.2 },
					{ type: "air", at: 0, dur: 0.035, from: 2_800, to: 2_200, q: 1.4, gain: 0.12 },
				],
				tone: 4_200,
				level: 0.78,
			};
		case "oops":
			// Two bloops that fall: a little stumble.
			return {
				layers: [
					{ type: "drop", at: 0, dur: 0.1, freq: 784, rise: 0.8 },
					{ type: "drop", at: 0.13, dur: 0.16, freq: 587, rise: 0.78 },
				],
				tone: 2_600,
				level: 0.48,
			};
		case "happy":
			// Glad: three glass notes climbing the scale.
			return {
				layers: [
					{ type: "drop", at: 0, dur: 0.05, freq: note(2), rise: 1.25, gain: 0.6 },
					{ type: "bell", at: 0, dur: 0.35, freq: note(2), gain: 0.7 },
					{ type: "bell", at: 0.08, dur: 0.35, freq: note(3), gain: 0.75 },
					{ type: "bell", at: 0.16, dur: 0.65, freq: note(5), gain: 0.85 },
				],
				tone: 5_000,
				level: 0.27,
			};
		case "sad":
			// Disappointed: an "oh" that sinks into "oo".
			return {
				layers: [
					{
						type: "coo",
						at: 0,
						dur: 0.5,
						from: 620,
						to: 410,
						vowel: "oh",
						toVowel: "oo",
						vibrato: 0.02,
					},
				],
				tone: 1_500,
				level: 0.22,
			};

		// ── Touch ──────────────────────────────────────────────────────────
		case "chirp": {
			// Hover: a droplet chirp, sometimes answered by a smaller one.
			const layers: Voice[] = [{ type: "drop", at: 0, dur: 0.07, freq: 1_400, rise: 1.45 }];
			if (random() < 0.5) {
				layers.push({ type: "drop", at: 0.09, dur: 0.05, freq: 1_800, rise: 1.3, gain: 0.6 });
			}
			return { layers, tone: 5_000, level: 0.48 };
		}
		case "coo":
			// Hover: a warm "oo" that opens to "oh" and settles.
			return {
				layers: [
					{
						type: "coo",
						at: 0,
						dur: 0.34,
						from: 720,
						peak: 1_000,
						to: 820,
						vowel: "oo",
						toVowel: "oh",
						vibrato: 0.025,
					},
				],
				tone: 2_400,
				level: 0.2,
			};
		case "boop":
			// Hover or a poke: one round bubble bloop.
			return {
				layers: [{ type: "drop", at: 0, dur: 0.09, freq: 520, rise: 1.8 }],
				tone: 3_000,
				level: 0.56,
			};
		case "squeak":
			// Picked up: a squeezed glassy squeak and a tiny echo.
			return {
				layers: [
					{ type: "tone", at: 0, dur: 0.08, from: 1_500, to: 2_500 },
					{ type: "drop", at: 0.09, dur: 0.05, freq: 2_100, rise: 1.2, gain: 0.45 },
				],
				tone: 4_800,
				level: 0.26,
			};
		case "giggle": {
			// Petted: a quick run of bubbles tumbling down, each a hair quieter.
			const count = 4 + Math.floor(random() * 3);
			const layers: Voice[] = [];
			let pitch = 1_500;
			let at = 0;
			for (let i = 0; i < count; i++) {
				layers.push({
					type: "drop",
					at,
					dur: 0.05,
					freq: pitch,
					rise: 1.28,
					gain: 1 - i * 0.12,
					pan: i % 2 ? 0.15 : -0.15,
				});
				at += between(0.06, 0.08);
				pitch *= between(0.9, 0.95);
			}
			return { layers, tone: 4_400, level: 0.62 };
		}
		case "purr":
			// Petted a while: a warm pulse, about 24 times a second.
			return {
				layers: [{ type: "purr", at: 0, dur: 1.1, freq: 140, rate: 23 }],
				tone: 900,
				level: 0.39,
			};
		case "whee":
			// Tossed: a sung arc up and over, with the wind of it.
			return {
				layers: [
					{
						type: "tone",
						at: 0,
						dur: 0.7,
						from: 620,
						peak: 1_700,
						to: 900,
						vibrato: 0.03,
					},
					{ type: "air", at: 0, dur: 0.45, from: 900, peak: 2_400, to: 1_400, gain: 0.35 },
				],
				tone: 4_200,
				level: 0.18,
			};
		case "oof":
			// Squeezed: a soft, wet squish, one low bloop sliding down into another.
			return {
				layers: [
					{ type: "drop", at: 0, dur: 0.09, freq: 420, rise: 0.75 },
					{ type: "drop", at: 0.06, dur: 0.07, freq: 520, rise: 1.5, gain: 0.5 },
					{ type: "air", at: 0, dur: 0.07, from: 700, to: 450, gain: 0.25 },
				],
				tone: 1_800,
				level: 0.5,
			};
		case "gasp":
			// Startled: a sharp little breath in, and a rising squeak.
			return {
				layers: [
					{ type: "air", at: 0, dur: 0.14, from: 1_600, to: 3_000, swell: 0.7, gain: 0.55 },
					{ type: "tone", at: 0.05, dur: 0.1, from: 880, to: 1_500 },
				],
				tone: 4_500,
				level: 0.29,
			};

		// ── Movement: very quiet, and scaled by how hard it moved ───────────
		case "blip":
			// A hop: the tiniest bubble, higher for a bigger hop.
			return {
				layers: [{ type: "drop", at: 0, dur: 0.05, freq: 1_000 * (1 + 0.2 * s), rise: 1.5 }],
				tone: 4_000,
				level: 0.4,
			};
		case "whoosh":
			// Setting off on a flight: air swept past, brighter and quicker when fast.
			return {
				layers: [
					{
						type: "air",
						at: 0,
						dur: 0.42 - 0.12 * s,
						from: 500 + 300 * s,
						peak: 1_300 + 1_300 * s,
						to: 700,
						q: 1.3,
						swell: 0.45,
					},
				],
				tone: 3_400,
				level: 0.39,
			};
		case "plip":
			// Landing: a single soft droplet into still water, deeper when harder.
			return {
				layers: [
					{ type: "drop", at: 0, dur: 0.06, freq: 1_050 - 250 * s, rise: 1.7 },
					{ type: "drop", at: 0.05, dur: 0.04, freq: 1_700 - 200 * s, rise: 1.3, gain: 0.25 },
				],
				tone: 3_800,
				level: 0.37,
			};
		case "splash": {
			// A wet landing after a long flight: a plop, spray, and droplets falling back.
			const layers: Voice[] = [
				{ type: "drop", at: 0, dur: 0.08, freq: 700 - 120 * s, rise: 1.8 },
				{ type: "air", at: 0, dur: 0.14, from: 2_400, to: 1_300, q: 0.8, swell: 0.12, gain: 0.3 },
			];
			const droplets = 2 + Math.round(between(0, 1 + s));
			for (let i = 0; i < droplets; i++) {
				layers.push({
					type: "drop",
					at: between(0.06, 0.22),
					dur: 0.035,
					freq: between(1_400, 2_300),
					rise: 1.3,
					gain: between(0.25, 0.45),
					pan: between(-0.7, 0.7),
				});
			}
			return { layers, tone: 4_200, level: 0.36 };
		}
		case "swoop":
			// Flying back into view: a rising rush of air that arrives on a little "here".
			return {
				layers: [
					{
						type: "air",
						at: 0,
						dur: 0.38,
						from: 500,
						to: 1_900 + 600 * s,
						q: 1.2,
						swell: 0.75,
						gain: 0.8,
					},
					{ type: "drop", at: 0.3, dur: 0.07, freq: note(1), rise: 1.35, gain: 0.55 },
				],
				tone: 3_800,
				level: 0.41,
			};

		// ── Wisp's own moods, greetings and idle play ───────────────────────
		case "yawn":
			// A big yawn: the mouth opens on "ah", glides down to "oo", breath behind it.
			return {
				layers: [
					{
						type: "coo",
						at: 0,
						dur: 1,
						from: 600,
						peak: 680,
						to: 300,
						vowel: "ah",
						toVowel: "oo",
						vibrato: 0.02,
					},
					{ type: "air", at: 0.1, dur: 0.75, from: 900, to: 600, swell: 0.4, gain: 0.18 },
				],
				tone: 1_500,
				level: 0.16,
			};
		case "sigh":
			// Bored: a breath in, then a long, soft fall. A little theatrical.
			return {
				layers: [
					{ type: "air", at: 0, dur: 0.22, from: 1_100, to: 1_500, swell: 0.8, gain: 0.14 },
					{
						type: "coo",
						at: 0.18,
						dur: 0.75,
						from: 560,
						peak: 600,
						to: 360,
						vowel: "oh",
						toVowel: "oo",
						vibrato: 0.012,
						gain: 0.6,
					},
					{ type: "air", at: 0.2, dur: 0.8, from: 900, to: 600, swell: 0.2, gain: 0.25 },
				],
				tone: 1_300,
				level: 0.28,
			};
		case "ooh":
			// Curious: an "oo" that rises and leans on the top, like a raised eyebrow.
			return {
				layers: [
					{
						type: "coo",
						at: 0,
						dur: 0.42,
						from: 540,
						peak: 820,
						to: 860,
						vowel: "oo",
						vibrato: 0.02,
					},
				],
				tone: 2_000,
				level: 0.18,
			};
		case "chirrup":
			// Glad you're back: a warm coo that turns up into a droplet chirp.
			return {
				layers: [
					{
						type: "coo",
						at: 0,
						dur: 0.2,
						from: 700,
						peak: 940,
						to: 900,
						vowel: "oo",
						vibrato: 0.02,
					},
					{ type: "drop", at: 0.21, dur: 0.07, freq: 1_350, rise: 1.5, gain: 0.8 },
				],
				tone: 4_200,
				level: 0.23,
			};
		case "yay": {
			// Excited: a quick climbing trill of bubbles that ends in a sparkle.
			const count = 3 + Math.floor(random() * 2);
			const layers: Voice[] = [];
			for (let i = 0; i < count; i++) {
				layers.push({
					type: "drop",
					at: i * 0.06,
					dur: 0.05,
					freq: note(2 + i),
					rise: 1.2,
					gain: 0.7 + i * 0.1,
				});
			}
			layers.push({ type: "bell", at: count * 0.06, dur: 0.5, freq: note(2 + count), gain: 0.6 });
			return { layers, tone: 5_000, level: 0.32 };
		}
		case "dizzy":
			// Round and round: a wobbly glide down that wanders between the ears.
			return {
				layers: [
					{
						type: "tone",
						at: 0,
						dur: 0.62,
						from: 1_150,
						peak: 900,
						to: 560,
						vibrato: 0.07,
						gain: 0.8,
					},
					{ type: "drop", at: 0.5, dur: 0.06, freq: 500, rise: 0.8, gain: 0.4, pan: 0.4 },
				],
				tone: 2_800,
				level: 0.21,
			};
		case "peekaboo":
			// Popping out from the edge: a bubble "pa!" and a giggle drop.
			return {
				layers: [
					{ type: "drop", at: 0, dur: 0.05, freq: 520, rise: 2.4 },
					{ type: "air", at: 0, dur: 0.04, from: 2_200, to: 1_800, gain: 0.2 },
					{ type: "drop", at: 0.11, dur: 0.06, freq: 1_500, rise: 1.25, gain: 0.6 },
				],
				tone: 4_600,
				level: 0.62,
			};
		case "wiggle":
			// Waving hello, side to side: three bubbles stepping left, right, left.
			return {
				layers: [note(1), note(2), note(1)].map((freq, i): Drop => ({
					type: "drop",
					at: i * between(0.1, 0.12),
					dur: 0.07,
					freq,
					rise: 1.25,
					gain: i === 1 ? 1 : 0.85,
					pan: i % 2 ? 0.7 : -0.7,
				})),
				tone: 4_600,
				level: 0.7,
			};
		case "twirl": {
			// Turning round: glass notes climbing as the sound circles the ears.
			const layers: Voice[] = [
				{ type: "air", at: 0, dur: 0.4, from: 700, to: 2_000, swell: 0.5, gain: 0.15 },
			];
			for (let i = 0; i < 5; i++) {
				layers.push({
					type: "bell",
					at: i * 0.065,
					dur: i === 4 ? 0.45 : 0.22,
					freq: note(1 + i),
					gain: 0.55 + i * 0.08,
					pan: -0.8 + i * 0.4,
				});
			}
			return { layers, tone: 5_000, level: 0.29 };
		}
		case "blep":
			// Tongue out: a tiny wet "plp", a low drop and a quick high one.
			return {
				layers: [
					{ type: "drop", at: 0, dur: 0.05, freq: 340, rise: 0.8 },
					{ type: "drop", at: 0.055, dur: 0.035, freq: 990, rise: 1.4, gain: 0.6 },
				],
				tone: 3_000,
				level: 0.56,
			};
		case "hum": {
			// Humming to itself: a little four-note tune, mouth closed, gently wavering.
			const tunes = [
				[0, 1, 2, 1],
				[2, 3, 4, 3],
				[0, 2, 3, 2],
				[3, 2, 1, 0],
				[1, 2, 4],
			];
			const tune = tunes[Math.floor(random() * tunes.length)] ?? tunes[0]!;
			let at = 0;
			const layers = tune.map((step, i): Coo => {
				const last = i === tune.length - 1;
				const dur = last ? 0.42 : between(0.18, 0.24);
				const freq = note(step) / 2;
				const layer: Coo = {
					type: "coo",
					at,
					dur,
					from: freq * 0.98,
					to: freq,
					vowel: "mm",
					vibrato: last ? 0.02 : 0.012,
					gain: last ? 0.85 : 0.75,
				};
				at += dur + 0.03;
				return layer;
			});
			return { layers, tone: 1_400, level: 0.21 };
		}
		case "sneeze":
			// A breath in, catching, then a soft burst and a droplet of embarrassment.
			return {
				layers: [
					{ type: "air", at: 0, dur: 0.38, from: 900, to: 2_200, swell: 0.9, gain: 0.35 },
					{ type: "tone", at: 0.18, dur: 0.22, from: 620, to: 880, gain: 0.25 },
					{ type: "air", at: 0.44, dur: 0.1, from: 3_000, to: 1_200, q: 0.7, swell: 0.08 },
					{ type: "drop", at: 0.44, dur: 0.08, freq: 1_300, rise: 0.65, gain: 0.5 },
					{ type: "drop", at: 0.62, dur: 0.04, freq: 1_700, rise: 1.4, gain: 0.25 },
				],
				tone: 4_000,
				level: 0.52,
			};
		case "hiccup":
			// Hic: a quick up-chirp and a tiny bubble after it.
			return {
				layers: [
					{ type: "tone", at: 0, dur: 0.045, from: 700, to: 1_500 },
					{ type: "drop", at: 0.06, dur: 0.035, freq: 1_900, rise: 1.3, gain: 0.4 },
				],
				tone: 4_200,
				level: 0.4,
			};
		case "gulp":
			// Caught a firefly: its glint, then a deep bubble gulp and a pleased little drop.
			return {
				layers: [
					{ type: "bell", at: 0, dur: 0.2, freq: note(7), gain: 0.35 },
					{ type: "drop", at: 0.13, dur: 0.11, freq: 300, rise: 1.9 },
					{ type: "drop", at: 0.3, dur: 0.05, freq: note(2), rise: 1.25, gain: 0.35 },
				],
				tone: 3_600,
				level: 0.45,
			};
		case "shake": {
			// Shaking itself off: a fluttering spray and droplets flung to both sides.
			const layers: Voice[] = [
				{
					type: "air",
					at: 0,
					dur: 0.38,
					from: 1_700,
					to: 2_600,
					q: 1,
					swell: 0.3,
					flutter: 16,
					gain: 0.35,
				},
			];
			const droplets = 4 + Math.floor(random() * 3);
			for (let i = 0; i < droplets; i++) {
				layers.push({
					type: "drop",
					at: between(0.03, 0.36),
					dur: 0.03,
					freq: between(1_500, 2_700),
					rise: 1.3,
					gain: between(0.3, 0.5),
					pan: (i % 2 ? 1 : -1) * between(0.4, 0.9),
				});
			}
			return { layers, tone: 4_200, level: 0.87 };
		}
		case "doze":
			// Dozing: a slow breath in and out, and a tiny bubble at the end.
			return {
				layers: [
					{ type: "air", at: 0, dur: 0.9, from: 450, to: 750, q: 0.9, swell: 0.65, gain: 0.55 },
					{ type: "air", at: 0.95, dur: 1.05, from: 750, to: 380, q: 0.9, swell: 0.2, gain: 0.5 },
					{ type: "drop", at: 1.95, dur: 0.08, freq: 260, rise: 1.5, gain: 0.5 },
				],
				tone: 1_100,
				level: 0.66,
			};

		// ── Expression blips: barely there, shaped like the new face ────────
		case "brighten":
			return {
				layers: [
					{ type: "drop", at: 0, dur: 0.07, freq: 900, rise: 1.6 },
					{ type: "bell", at: 0.02, dur: 0.2, freq: 1_800, gain: 0.3 },
				],
				tone: 4_000,
				level: 0.19,
			};
		case "wonder":
			return {
				layers: [
					{
						type: "tone",
						at: 0,
						dur: 0.16,
						from: 820,
						peak: 1_180,
						to: 1_020,
						vibrato: 0.02,
					},
				],
				tone: 3_000,
				level: 0.09,
			};
		case "droop":
			return {
				layers: [{ type: "tone", at: 0, dur: 0.16, from: 760, to: 520 }],
				tone: 2_200,
				level: 0.1,
			};
		case "eep":
			return {
				layers: [{ type: "tone", at: 0, dur: 0.05, from: 1_600, to: 2_300 }],
				tone: 4_600,
				level: 0.13,
			};
	}
}

/**
 * Seconds from the sound's start until this layer is silent: droplets and
 * glass ring on past their nominal length (an exponential tail, stopped once
 * it is 60 dB down), the rest fade out within a breath.
 */
export function layerEnd(layer: Voice): number {
	if (layer.type === "drop") return layer.at + layer.dur * 2.2;
	if (layer.type === "bell") return layer.at + layer.dur * 1.6;
	return layer.at + layer.dur + 0.12;
}

export interface PlayOptions extends SoundDetail {
	mood?: WispMood;
	/** Wisp's voice is playing: ambient sounds wait. */
	speaking?: boolean;
	/** The CMS sound board: skip the gate (the owner asked for exactly this sound). */
	preview?: boolean;
}

const jitter = (amount: number) => 1 + (Math.random() * 2 - 1) * amount;
/** How much of the stereo field Wisp's place uses, and a layer's own offset. */
const PAN_WIDTH = 0.35;
const PAN_SPREAD = 0.25;

export class WispSounds {
	readonly gate = new SoundGate();
	#ctx: BaseAudioContext;
	#out: GainNode;
	#noise: AudioBuffer | undefined;
	#volume = 0.5;

	constructor(ctx: BaseAudioContext, destination: AudioNode) {
		this.#ctx = ctx;
		this.#out = ctx.createGain();
		this.#out.connect(destination);
		this.setVolume(50);
	}

	/** 0–100 from the CMS. A gentle curve: the low end stays usable. */
	setVolume(percent: number) {
		this.#volume = Math.max(0, Math.min(100, percent)) / 100;
		this.#out.gain.value = 0.6 * this.#volume ** 1.3;
	}

	/**
	 * Plays a sound if the gate allows it now. `speaking` keeps ambient sounds
	 * off Wisp's voice. Returns whether it played.
	 */
	play(kind: SoundKind, options: PlayOptions = {}): boolean {
		if (this.#ctx.state !== "running" || this.#volume <= 0) return false;
		if (!options.preview && !this.gate.allow(kind, performance.now(), !!options.speaking)) {
			return false;
		}
		this.render(kind, options);
		return true;
	}

	/**
	 * Makes the sound `delay` seconds from now, with no gate and on any context
	 * (an offline one renders the palette for listening). Returns its length.
	 */
	render(kind: SoundKind, options: PlayOptions = {}, delay = 0): number {
		const ctx = this.#ctx;
		const moving = SOUND_FAMILY[kind] === "movement";
		const strength = Math.max(0, Math.min(1, options.strength ?? (moving ? 0.5 : 1)));
		const { layers, tone, level } = recipe(kind, strength);
		const colour = colourForMood(options.mood);
		const pitch = colour.pitch * jitter(0.05);
		const time = colour.pace * jitter(0.08);
		const t0 = ctx.currentTime + 0.01 + delay;
		const gain = level * (options.strength === undefined && !moving ? 1 : 0.4 + 0.6 * strength);

		const lowpass = new BiquadFilterNode(ctx, {
			type: "lowpass",
			frequency: Math.min(CEILING_HZ, tone * colour.bright),
			Q: 0.5,
		});
		const bus = new GainNode(ctx, { gain });
		bus.connect(lowpass).connect(this.#out);

		const made: AudioNode[] = [bus, lowpass];
		let live = 0;
		let end = 0;
		const ended = () => {
			if (--live > 0) return;
			for (const node of made) node.disconnect();
		};
		for (const layer of layers) {
			let to: AudioNode = bus;
			const place = (options.pan ?? 0) * PAN_WIDTH + (layer.pan ?? 0) * PAN_SPREAD;
			if (place && typeof StereoPannerNode === "function") {
				const panner = new StereoPannerNode(ctx, { pan: Math.max(-0.6, Math.min(0.6, place)) });
				panner.connect(bus);
				made.push(panner);
				to = panner;
			}
			const at = t0 + layer.at * time;
			const sources = this.#voice(layer, at, time, pitch, to, made);
			for (const source of sources) {
				live++;
				source.onended = ended;
				made.push(source);
			}
			end = Math.max(end, layerEnd(layer) * time);
		}
		return end;
	}

	/** Builds one layer's nodes into `made`; returns its sources. */
	#voice(
		layer: Voice,
		at: number,
		time: number,
		pitch: number,
		to: AudioNode,
		made: AudioNode[],
	): AudioScheduledSourceNode[] {
		const ctx = this.#ctx;
		const dur = layer.dur * time;
		const peak = layer.gain ?? 1;
		const env = new GainNode(ctx, { gain: 0 });
		env.connect(to);
		made.push(env);
		const stopAt = at + (layerEnd(layer) - layer.at) * time;
		const start = <T extends AudioScheduledSourceNode>(node: T): T => {
			node.start(at);
			node.stop(stopAt);
			return node;
		};
		switch (layer.type) {
			case "drop": {
				// A bubble's pitch rises as it closes, most of the way in the first half.
				const f = Math.min(CEILING_HZ, layer.freq * pitch);
				const osc = new OscillatorNode(ctx, { frequency: f });
				osc.frequency.setValueAtTime(f, at);
				osc.frequency.exponentialRampToValueAtTime(
					Math.min(CEILING_HZ, f * layer.rise),
					at + dur * 0.55,
				);
				env.gain.setValueAtTime(0, at);
				env.gain.linearRampToValueAtTime(peak, at + 0.004);
				env.gain.setTargetAtTime(0, at + 0.004, dur * 0.32);
				osc.connect(env);
				return [start(osc)];
			}
			case "bell": {
				const sources: OscillatorNode[] = [];
				env.gain.value = peak;
				for (const [ratio, level, ring] of BELL_PARTIALS) {
					const f = layer.freq * pitch * ratio;
					if (f > BELL_CEILING_HZ) continue;
					const osc = new OscillatorNode(ctx, { frequency: f });
					const partial = new GainNode(ctx, { gain: 0 });
					partial.gain.setValueAtTime(0, at);
					partial.gain.linearRampToValueAtTime(level, at + 0.003);
					partial.gain.setTargetAtTime(0, at + 0.003, (dur * ring) / 4);
					osc.connect(partial).connect(env);
					made.push(partial);
					sources.push(start(osc));
				}
				return sources;
			}
			case "tone":
			case "coo": {
				const coo = layer.type === "coo";
				const base = layer.from * pitch;
				const glide = (param: AudioParam, mult: number) => {
					param.setValueAtTime(base * mult, at);
					if (layer.peak) {
						param.exponentialRampToValueAtTime(layer.peak * pitch * mult, at + dur * 0.45);
					}
					param.exponentialRampToValueAtTime(layer.to * pitch * mult, at + dur);
				};
				const body = new OscillatorNode(ctx, {
					type: coo ? "sine" : (layer.shape ?? "sine"),
					frequency: base,
				});
				// A quiet octave (a tone) or a reedy voice through formants (a coo).
				const colour = new OscillatorNode(ctx, {
					type: coo ? "sawtooth" : "triangle",
					frequency: coo ? base : base * 2,
				});
				glide(body.frequency, 1);
				glide(colour.frequency, coo ? 1 : 2);
				body.connect(env);
				if (coo) {
					const [from1, from2] = VOWELS[layer.vowel];
					const [to1, to2] = VOWELS[layer.toVowel ?? layer.vowel];
					for (const [from, target, q, level] of [
						[from1, to1, 5, 0.22],
						[from2, to2, 7, 0.1],
					] as const) {
						const formant = new BiquadFilterNode(ctx, { type: "bandpass", frequency: from, Q: q });
						formant.frequency.setValueAtTime(from, at);
						formant.frequency.exponentialRampToValueAtTime(target, at + dur);
						const amount = new GainNode(ctx, { gain: level });
						colour.connect(formant).connect(amount).connect(env);
						made.push(formant, amount);
					}
				} else {
					const octave = new GainNode(ctx, { gain: 0.12 });
					colour.connect(octave).connect(env);
					made.push(octave);
				}
				const sources: AudioScheduledSourceNode[] = [start(body), start(colour)];
				if (layer.vibrato) {
					const lfo = new OscillatorNode(ctx, { frequency: 5.5 + Math.random() * 2 });
					for (const [param, mult] of [
						[body.frequency, 1],
						[colour.frequency, coo ? 1 : 2],
					] as const) {
						const depth = new GainNode(ctx, { gain: base * mult * layer.vibrato });
						lfo.connect(depth).connect(param);
						made.push(depth);
					}
					sources.push(start(lfo));
				}
				// Swell in, hold, then die away to -66 dB just as the oscillators stop.
				const attack = Math.min(coo ? 0.05 : 0.015, dur / 3);
				env.gain.setValueAtTime(0, at);
				env.gain.linearRampToValueAtTime(peak, at + attack);
				env.gain.setValueAtTime(peak, at + Math.max(attack, dur * 0.45));
				env.gain.exponentialRampToValueAtTime(peak * 5e-4, stopAt - 0.01);
				env.gain.linearRampToValueAtTime(0, stopAt);
				return sources;
			}
			case "air": {
				const noise = new AudioBufferSourceNode(ctx, { buffer: this.#noiseBuffer(), loop: true });
				const band = new BiquadFilterNode(ctx, {
					type: "bandpass",
					frequency: layer.from,
					Q: layer.q ?? 1,
				});
				band.frequency.setValueAtTime(layer.from, at);
				if (layer.peak) band.frequency.exponentialRampToValueAtTime(layer.peak, at + dur * 0.45);
				band.frequency.exponentialRampToValueAtTime(layer.to, at + dur);
				const swell = Math.max(0.01, layer.swell ?? 0.3);
				env.gain.setValueAtTime(0, at);
				env.gain.linearRampToValueAtTime(peak, at + dur * swell);
				env.gain.linearRampToValueAtTime(0, at + dur);
				// Two low-passes: a steep ceiling, so breath never hisses.
				const soft = new BiquadFilterNode(ctx, { type: "lowpass", frequency: AIR_CEILING_HZ });
				const softer = new BiquadFilterNode(ctx, { type: "lowpass", frequency: AIR_CEILING_HZ });
				noise.connect(band).connect(soft).connect(softer);
				made.push(band, soft, softer);
				const sources: AudioScheduledSourceNode[] = [];
				if (layer.flutter) {
					const flutter = new GainNode(ctx, { gain: 0.5 });
					const lfo = new OscillatorNode(ctx, { frequency: layer.flutter });
					const depth = new GainNode(ctx, { gain: 0.5 });
					lfo.connect(depth).connect(flutter.gain);
					softer.connect(flutter).connect(env);
					made.push(flutter, depth);
					sources.push(start(lfo));
				} else {
					softer.connect(env);
				}
				noise.start(at, Math.random() * 0.5);
				noise.stop(stopAt);
				sources.push(noise);
				return sources;
			}
			case "purr": {
				// A low voice and breath, both pulsing: amplitude modulation at `rate`.
				const pulse = new GainNode(ctx, { gain: 0.5 });
				const lfo = new OscillatorNode(ctx, { frequency: layer.rate * jitter(0.08) });
				const depth = new GainNode(ctx, { gain: 0.5 });
				lfo.connect(depth).connect(pulse.gain);
				const body = new OscillatorNode(ctx, { type: "triangle", frequency: layer.freq * pitch });
				body.frequency.linearRampToValueAtTime(layer.freq * pitch * 0.92, at + dur);
				const noise = new AudioBufferSourceNode(ctx, { buffer: this.#noiseBuffer(), loop: true });
				const band = new BiquadFilterNode(ctx, { type: "bandpass", frequency: 380, Q: 1.5 });
				const air = new GainNode(ctx, { gain: 0.9 });
				body.connect(pulse);
				noise.connect(band).connect(air).connect(pulse);
				pulse.connect(env);
				made.push(pulse, depth, band, air);
				env.gain.setValueAtTime(0, at);
				env.gain.linearRampToValueAtTime(peak, at + 0.18 * time);
				env.gain.setValueAtTime(peak, at + dur * 0.7);
				env.gain.linearRampToValueAtTime(0, at + dur);
				noise.start(at, Math.random() * 0.5);
				noise.stop(stopAt);
				return [start(lfo), start(body), noise];
			}
		}
	}

	#noiseBuffer(): AudioBuffer {
		if (!this.#noise) {
			const ctx = this.#ctx;
			this.#noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
			const data = this.#noise.getChannelData(0);
			for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
		}
		return this.#noise;
	}
}
