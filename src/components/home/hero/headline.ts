export interface HeadlineParts {
	lead: string[];
	accent: string[];
}

export function splitHeadline(title: string): HeadlineParts {
	const text = title.replace(/\s+/gu, " ").trim();
	if (!text) return { lead: [], accent: [] };

	const comma = text.lastIndexOf(",");
	if (comma > 0) {
		const head = text.slice(0, comma + 1).trim();
		const tail = text.slice(comma + 1).trim();
		if (head && /[\p{L}\p{N}]/u.test(tail)) {
			return { lead: head.split(" "), accent: tail.split(" ") };
		}
	}

	const words = text.split(" ");
	if (words.length < 4) return { lead: words, accent: [] };
	return { lead: words.slice(0, -1), accent: words.slice(-1) };
}

export interface WordGroup {
	start: number;
	words: string[];
}

const MAX_GROUP_WORDS = 3;

function isShortWord(word: string): boolean {
	return word.replace(/[^\p{L}\p{N}]/gu, "").length <= 2;
}

export function groupShortWords(words: string[]): WordGroup[] {
	const groups: WordGroup[] = [];
	let current: WordGroup | undefined;
	words.forEach((word, index) => {
		current ??= { start: index, words: [] };
		current.words.push(word);
		if (
			!isShortWord(word) ||
			current.words.length === MAX_GROUP_WORDS ||
			index === words.length - 1
		) {
			groups.push(current);
			current = undefined;
		}
	});
	return groups;
}

export function groupLastPair(words: string[]): WordGroup[] {
	const pair = Math.max(0, words.length - 2);
	return [
		...words.slice(0, pair).map((word, index) => ({ start: index, words: [word] })),
		...(words.length > 0 ? [{ start: pair, words: words.slice(pair) }] : []),
	];
}

export function splitStop(word: string): [string, string] {
	return /[^.]\.$/u.test(word) ? [word.slice(0, -1), "."] : [word, ""];
}
