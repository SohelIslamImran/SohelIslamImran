export interface TrickThought {
	line: string;
	question: string;
}

const SELECTION = { min: 12, max: 400, quote: 180 } as const;

const SELECTION_LINES = [
	"Want me to explain this bit?",
	"Curious about that part? Tap me.",
	"Ooh, good find. Shall I tell you more?",
];

const pick = <T>(items: readonly T[], random: () => number) =>
	items[Math.floor(random() * items.length)]!;

export function quote(text: string, max: number): string {
	const clean = text.replace(/\s+/g, " ").trim();
	if (clean.length <= max) return clean;
	const cut = clean.slice(0, max);
	const space = cut.lastIndexOf(" ");
	return `${(space > max * 0.6 ? cut.slice(0, space) : cut).replace(/[\s,.;:]+$/, "")}…`;
}

export function selectionThought(
	text: string,
	random: () => number = Math.random,
): TrickThought | null {
	const clean = text.replace(/\s+/g, " ").trim();
	if (clean.length < SELECTION.min || clean.length > SELECTION.max) return null;
	if (!/\p{L}{3}/u.test(clean)) return null;
	return {
		line: pick(SELECTION_LINES, random),
		question: `Explain this part of the page: “${quote(clean, SELECTION.quote)}”`,
	};
}

export function dropQuestion(label: string): string | null {
	const clean = quote(label, 80);
	if (clean.length < 2 || !/\p{L}/u.test(clean)) return null;
	return `Tell me about “${clean}”.`;
}

export class SecretWord {
	#typed = "";

	constructor(readonly word = "wisp") {}

	feed(key: string): boolean {
		if (key.length !== 1 || !/\p{L}/u.test(key)) {
			this.#typed = "";
			return false;
		}
		this.#typed = (this.#typed + key.toLowerCase()).slice(-this.word.length);
		if (this.#typed !== this.word) return false;
		this.#typed = "";
		return true;
	}
}

export function reachedEnd(scrollY: number, viewport: number, page: number): boolean {
	return page > viewport * 2 && scrollY + viewport >= page - 4;
}
