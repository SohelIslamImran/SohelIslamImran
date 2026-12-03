import type { WispMood } from "./protocol";
import { pitchForMood } from "./sound-gate";

/**
 * Wisp's creature voice, as a plan: a sentence becomes a run of tiny sung
 * syllables that follow the words without saying them. The caption carries
 * the meaning; the voice carries the feeling.
 *
 * - One to three syllables a word, from its vowel groups, so long words take
 *   longer and the rhythm tracks the caption a reader is following.
 * - Each syllable is coloured by its vowel (two formants, raised for a tiny
 *   vocal tract), so "hello" and "show me" sound different.
 * - The same word always gets the same pitch offset, which reads as a language
 *   rather than noise; everything else is jittered so no sentence repeats.
 * - Prosody follows punctuation: statements drift down, questions rise at the
 *   end, exclamations sit higher and bounce; commas take a breath.
 *
 * Pure and deterministic for a given `random`, so it is unit-tested; the
 * synthesiser lives in `src/components/wisp/creature-voice.ts`.
 */

export type Onset = "none" | "hiss" | "click" | "breath" | "hum";

export interface Syllable {
	/** Seconds from the start of the sentence. */
	at: number;
	duration: number;
	/** Fundamental in Hz. */
	pitch: number;
	/** Pitch at the end of the syllable, for a glide. */
	pitchEnd: number;
	formants: [number, number];
	onset: Onset;
	/** 0–1 loudness (stressed and final syllables are a little louder). */
	level: number;
}

export interface BabblePlan {
	syllables: Syllable[];
	duration: number;
}

export interface BabbleVoice {
	/** Base fundamental in Hz; a small creature sits around 520–620. */
	base: number;
	/** Seconds per syllable before stress and punctuation. */
	syllable: number;
}

export const CREATURE_VOICE: BabbleVoice = { base: 560, syllable: 0.082 };

/** Vowel formants of an adult voice, scaled up below for a thumb-sized one. */
const FORMANTS: Record<string, [number, number]> = {
	a: [800, 1250],
	e: [520, 1900],
	i: [330, 2300],
	o: [520, 900],
	u: [380, 850],
	y: [330, 2300],
};
const TRACT = 1.45;

/** Most syllables a sentence gets; longer sentences talk faster instead of longer. */
const MAX_SYLLABLES = 34;

function hash(text: string): number {
	let h = 2166136261;
	for (let i = 0; i < text.length; i++) {
		h ^= text.charCodeAt(i);
		h = Math.imul(h, 16777619);
	}
	return (h >>> 0) / 4294967295;
}

function onsetFor(consonant: string | undefined): Onset {
	if (!consonant) return "none";
	if (/[szxfcj]/.test(consonant)) return "hiss";
	if (/[tkpbdgq]/.test(consonant)) return "click";
	if (consonant === "h") return "breath";
	return "hum"; // m, n, l, r, w, v
}

interface Word {
	text: string;
	/** Punctuation that follows it. */
	pause: "" | "comma" | "end";
}

function wordsOf(text: string): Word[] {
	const words: Word[] = [];
	for (const token of text.toLowerCase().match(/[a-z0-9'’]+|[,;:—–…]|[.!?]+/g) ?? []) {
		if (/^[a-z0-9]/.test(token)) words.push({ text: token, pause: "" });
		else if (words.length) words.at(-1)!.pause = /[.!?]/.test(token) ? "end" : "comma";
	}
	return words;
}

/** The vowel groups of a word, each with the consonant just before it (1–3 per word). */
function syllablesOf(word: string): { vowel: string; onset: Onset }[] {
	if (/^\d+$/.test(word)) {
		// Numbers: a quick "dee-dee" per digit, up to three.
		return [...word.slice(0, 3)].map(() => ({ vowel: "i", onset: "click" as const }));
	}
	const out: { vowel: string; onset: Onset }[] = [];
	const pattern = /([^aeiouy]*)([aeiouy]+)/g;
	let match: RegExpExecArray | null;
	while ((match = pattern.exec(word)) && out.length < 3) {
		out.push({ vowel: match[2]![0]!, onset: onsetFor(match[1]?.at(-1)) });
	}
	return out.length ? out : [{ vowel: "u", onset: onsetFor(word[0]) }];
}

export function planBabble(
	text: string,
	mood: WispMood | undefined,
	random: () => number = Math.random,
	voice: BabbleVoice = CREATURE_VOICE,
): BabblePlan {
	const words = wordsOf(text);
	const trimmed = text.trim();
	const question = /\?\W*$/.test(trimmed);
	const exclaim = /!\W*$/.test(trimmed);
	const flat = words.flatMap((word, w) =>
		syllablesOf(word.text).map((s, i, all) => ({
			...s,
			word,
			w,
			first: i === 0,
			last: i === all.length - 1,
		})),
	);
	if (!flat.length) return { syllables: [], duration: 0 };

	const pace = Math.min(1, MAX_SYLLABLES / flat.length);
	const moodPitch = pitchForMood(mood);
	const base = voice.base * moodPitch * (exclaim ? 1.1 : 1);
	const syllables: Syllable[] = [];
	let at = 0;
	flat.forEach((s, index) => {
		const progress = flat.length > 1 ? index / (flat.length - 1) : 0;
		const fromEnd = flat.length - 1 - index;
		// Statements drift down; questions lift on the last two syllables.
		let contour = 1.06 - progress * 0.12;
		if (question && fromEnd < 2) contour = 1.12 + (1 - fromEnd) * 0.14;
		if (exclaim) contour += Math.sin(index * 1.7) * 0.06;
		const wordTone = 0.9 + hash(s.word.text) * 0.2; // the same word, the same note
		const stress = s.first ? 1.04 : 0.98;
		const pitch = base * contour * wordTone * stress * (0.97 + random() * 0.06);
		const final = fromEnd === 0;
		const duration =
			voice.syllable * pace * (s.first ? 1.15 : 1) * (final ? 1.7 : 1) * (0.88 + random() * 0.24);
		const [f1, f2] = FORMANTS[s.vowel] ?? FORMANTS.a!;
		syllables.push({
			at,
			duration,
			pitch,
			pitchEnd:
				final && question ? pitch * 1.18 : final ? pitch * 0.9 : pitch * (0.97 + random() * 0.05),
			formants: [f1 * TRACT, f2 * TRACT],
			onset: s.onset,
			level: (s.first ? 1 : 0.85) * (final ? 0.95 : 1),
		});
		at += duration;
		if (!s.last) at += 0.018 * pace;
		else if (s.word.pause === "comma") at += 0.2;
		else if (s.word.pause === "end" && !final) at += 0.26;
		else if (!final) at += (0.05 + random() * 0.03) * pace;
	});
	return { syllables, duration: at };
}
