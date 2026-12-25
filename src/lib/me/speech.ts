export interface SpokenWord {
	text: string;
	at: number;
	seconds: number;
}

export function speechWords(
	text: string,
	wordSeconds: (word: string, rate: number) => number,
	total?: number,
): SpokenWord[] {
	let at = 0.08;
	const words = text
		.split(/\s+/)
		.filter(Boolean)
		.map((word) => {
			const seconds = wordSeconds(word, 1.12);
			const spoken = { text: word, at, seconds };
			at += seconds + (/[.!?…][”"']?$/.test(word) ? 0.32 : /[,:;]$/.test(word) ? 0.18 : 0.035);
			return spoken;
		});
	const stretch = total && at > 0 ? total / at : 1;
	return words.map((word) => ({
		...word,
		at: word.at * stretch,
		seconds: word.seconds * stretch,
	}));
}

export function wordAt(words: readonly SpokenWord[], seconds: number): number {
	let index = -1;
	while (index + 1 < words.length && words[index + 1]!.at <= seconds) index++;
	return index;
}
