/**
 * Wisp's mouth, read from its speech. Pure, so the shapes are tested.
 *
 * Speech the page can hear (Pocket on the device, the studio voice) is
 * measured on the voice's own path every frame (`audio.ts`): loudness opens
 * the jaw, and where the sound's energy sits shapes the lips. Energy high in
 * the second formant's range (~0.9–2.5 kHz) with little in the first is an
 * "ee" (wide, flat); energy low in the spectrum is an "oo"/"oh" (round); hiss
 * above 3 kHz with little voicing is an "s"/"f" (teeth together, narrow). A
 * fresh syllable (a jump in loudness) gives a little jaw bounce, which the
 * body echoes.
 *
 * The browser's own voice can't be heard by the page, only its word
 * boundaries, so its mouth is read from the words instead: each word opens
 * and closes once per syllable, shaped by its vowels.
 */

export interface MouthShape {
	/** 0 closed – 1 wide open. */
	open: number;
	/** 0 round ("oo") – 0.5 relaxed – 1 wide ("ee"). */
	width: number;
	/** 0–1 a hiss ("s", "f", "sh"): teeth show, lips narrow. */
	hiss: number;
}

export const CLOSED_MOUTH: MouthShape = { open: 0, width: 0.5, hiss: 0 };

const clamp01 = (value: number) => Math.min(1, Math.max(0, value));

/** Mean power of the bins between `from` and `to` Hz, from dB magnitudes. */
function band(freq: Float32Array, binHz: number, from: number, to: number): number {
	const start = Math.max(1, Math.floor(from / binHz));
	const end = Math.min(freq.length - 1, Math.ceil(to / binHz));
	let sum = 0;
	for (let i = start; i <= end; i++) sum += 10 ** ((freq[i] ?? -140) / 10);
	return sum / Math.max(1, end - start + 1);
}

/**
 * One frame of speech → a mouth. `time` is the waveform (−1…1), `freq` the
 * analyser's dB magnitudes over 0…sampleRate/2.
 */
export function speechMouth(
	time: Float32Array,
	freq: Float32Array,
	sampleRate: number,
): MouthShape {
	let sum = 0;
	for (let i = 0; i < time.length; i++) sum += time[i]! * time[i]!;
	const rms = Math.sqrt(sum / Math.max(1, time.length));
	const db = 20 * Math.log10(rms + 1e-9);
	// −52 dBFS is breath; −20 dBFS is a loud vowel.
	const loud = clamp01((db + 52) / 32);
	if (loud <= 0) return CLOSED_MOUTH;
	const binHz = sampleRate / 2 / freq.length;
	const low = band(freq, binHz, 180, 900);
	const mid = band(freq, binHz, 900, 2600);
	const high = band(freq, binHz, 3200, 7500);
	const voiced = low + mid + 1e-12;
	// Second-formant share: high for "ee", low for "oo" and "oh".
	const brightness = mid / voiced;
	const hiss = clamp01((high / (voiced + high) - 0.35) * 2.4) * clamp01(loud * 2);
	return {
		// A gentle curve: quiet syllables still show, loud ones don't max out at once.
		open: clamp01(loud ** 0.8 * (1 - hiss * 0.6)),
		width: clamp01(0.15 + brightness * 1.5),
		hiss,
	};
}

/** How a vowel letter shapes the lips (0 round – 1 wide). */
const VOWEL_WIDTH: Record<string, number> = { a: 0.55, e: 0.85, i: 0.95, y: 0.8, o: 0.15, u: 0.1 };

/** The vowel groups of a word: one per syllable, roughly. */
export function syllables(word: string): string[] {
	const groups = word.toLowerCase().match(/[aeiouy]+/g) ?? [];
	// A silent final "e" ("make", "time") is not a syllable.
	if (groups.length > 1 && /[^aeiouy]e$/i.test(word)) groups.pop();
	return groups.length ? groups : ["a"];
}

/**
 * The mouth `elapsed` seconds into a spoken word, for a voice the page can't
 * hear: each syllable opens and closes, shaped by its vowel. `seconds` is the
 * word's expected length.
 */
export function wordMouth(word: string, elapsed: number, seconds: number): MouthShape {
	if (elapsed < 0 || elapsed > seconds || seconds <= 0) return CLOSED_MOUTH;
	const groups = syllables(word);
	const position = (elapsed / seconds) * groups.length;
	const index = Math.min(groups.length - 1, Math.floor(position));
	const within = position - index;
	const vowel = groups[index]!;
	// Open fast, close a little slower: a jaw, not a sine.
	const shape = within < 0.35 ? within / 0.35 : 1 - (within - 0.35) / 0.65;
	// A "y" before a vowel ("you", "yes") is a consonant.
	const sound = vowel.length > 1 && vowel[0] === "y" ? vowel[1]! : vowel[0]!;
	const width = VOWEL_WIDTH[sound] ?? 0.5;
	const sibilant = /s|sh|ch|f|z/i.test(word) && index === groups.length - 1 ? 0.3 : 0;
	return {
		open: clamp01((0.35 + 0.55 * (1 - Math.abs(width - 0.5))) * shape ** 0.7),
		width,
		hiss: sibilant * (1 - shape),
	};
}

/** Seconds a word takes the browser voice at `rate`, roughly. */
export function wordSeconds(word: string, rate: number): number {
	return (0.09 + syllables(word).length * 0.17) / Math.max(0.5, rate);
}
