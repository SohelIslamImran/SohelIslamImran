export interface SpokenWord {
	text: string;
	at: number;
	seconds: number;
}

export function wordAt(words: readonly SpokenWord[], seconds: number): number {
	let index = -1;
	while (index + 1 < words.length && words[index + 1]!.at <= seconds) index++;
	return index;
}
