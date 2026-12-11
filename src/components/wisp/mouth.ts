export interface MouthShape {
	open: number;
	width: number;
	hiss: number;
}

export const CLOSED_MOUTH: MouthShape = { open: 0, width: 0.5, hiss: 0 };

const clamp01 = (value: number) => Math.min(1, Math.max(0, value));

function band(freq: Float32Array, binHz: number, from: number, to: number): number {
	const start = Math.max(1, Math.floor(from / binHz));
	const end = Math.min(freq.length - 1, Math.ceil(to / binHz));
	let sum = 0;
	for (let i = start; i <= end; i++) sum += 10 ** ((freq[i] ?? -140) / 10);
	return sum / Math.max(1, end - start + 1);
}

export function speechMouth(
	time: Float32Array,
	freq: Float32Array,
	sampleRate: number,
): MouthShape {
	let sum = 0;
	for (let i = 0; i < time.length; i++) sum += time[i]! * time[i]!;
	const rms = Math.sqrt(sum / Math.max(1, time.length));
	const db = 20 * Math.log10(rms + 1e-9);
	const loud = clamp01((db + 52) / 32);
	if (loud <= 0) return CLOSED_MOUTH;
	const binHz = sampleRate / 2 / freq.length;
	const low = band(freq, binHz, 180, 900);
	const mid = band(freq, binHz, 900, 2600);
	const high = band(freq, binHz, 3200, 7500);
	const voiced = low + mid + 1e-12;
	const brightness = mid / voiced;
	const hiss = clamp01((high / (voiced + high) - 0.35) * 2.4) * clamp01(loud * 2);
	return {
		open: clamp01(loud ** 0.8 * (1 - hiss * 0.6)),
		width: clamp01(0.15 + brightness * 1.5),
		hiss,
	};
}

const VOWEL_WIDTH: Record<string, number> = { a: 0.55, e: 0.85, i: 0.95, y: 0.8, o: 0.15, u: 0.1 };

export function syllables(word: string): string[] {
	const groups = word.toLowerCase().match(/[aeiouy]+/g) ?? [];
	if (groups.length > 1 && /[^aeiouy]e$/i.test(word)) groups.pop();
	return groups.length ? groups : ["a"];
}

export function wordMouth(word: string, elapsed: number, seconds: number): MouthShape {
	if (elapsed < 0 || elapsed > seconds || seconds <= 0) return CLOSED_MOUTH;
	const groups = syllables(word);
	const position = (elapsed / seconds) * groups.length;
	const index = Math.min(groups.length - 1, Math.floor(position));
	const within = position - index;
	const vowel = groups[index]!;
	const shape = within < 0.35 ? within / 0.35 : 1 - (within - 0.35) / 0.65;
	const sound = vowel.length > 1 && vowel[0] === "y" ? vowel[1]! : vowel[0]!;
	const width = VOWEL_WIDTH[sound] ?? 0.5;
	const sibilant = /s|sh|ch|f|z/i.test(word) && index === groups.length - 1 ? 0.3 : 0;
	return {
		open: clamp01((0.35 + 0.55 * (1 - Math.abs(width - 0.5))) * shape ** 0.7),
		width,
		hiss: sibilant * (1 - shape),
	};
}

export function wordSeconds(word: string, rate: number): number {
	return (0.09 + syllables(word).length * 0.17) / Math.max(0.5, rate);
}
