import type { WispVisitor } from "../../lib/wisp/protocol";
import {
	arrive,
	drowsinessAt,
	learnName,
	nameWords,
	readSoul,
	returningHello,
	visitorNote,
	type Soul,
} from "../../lib/wisp/soul";

/**
 * Keeps Wisp's memory of this visitor in localStorage (`lib/wisp/soul.ts` has
 * the rules). Private modes that refuse storage just get a Wisp that forgets.
 */

const KEY = "wisp:soul";

/**
 * The site owner's names, from the page's own content: every public page
 * carries `<meta name="author">`, written from the CMS identity (`lib/seo.ts`).
 */
function ownerNames(): string[] {
	const author = document.querySelector<HTMLMetaElement>('meta[name="author"]');
	return nameWords(author?.content ?? "");
}

export class SoulStore {
	#soul: Soul;
	readonly awayMs: number;

	constructor(now = Date.now()) {
		let raw: string | null = null;
		try {
			raw = localStorage.getItem(KEY);
		} catch {
			// No storage: a fresh soul each visit.
		}
		const arrived = arrive(readSoul(raw, now), now);
		this.#soul = arrived.soul;
		this.awayMs = raw ? arrived.awayMs : 0;
		this.#save();
	}

	get soul(): Readonly<Soul> {
		return this.#soul;
	}

	#save() {
		try {
			localStorage.setItem(KEY, JSON.stringify(this.#soul));
		} catch {
			// Forgetful in private mode; that's fine.
		}
	}

	#hour(): number {
		return new Date().getHours();
	}

	get drowsiness(): number {
		return drowsinessAt(this.#hour());
	}

	/** The tiny summary each turn carries. */
	note(): WispVisitor {
		return visitorNote(this.#soul, this.#hour());
	}

	/** A conversation opened. */
	chatted() {
		this.#soul = { ...this.#soul, chats: this.#soul.chats + 1, lastAt: Date.now() };
		this.#save();
	}

	/** Listens for a name in what the visitor said; returns it when it's new. */
	hear(text: string): string | undefined {
		const name = learnName(text, ownerNames());
		if (!name || name === this.#soul.name) return undefined;
		this.#soul = { ...this.#soul, name };
		this.#save();
		return name;
	}

	/** A personal hello for a returning visitor, or null. */
	hello(): string | null {
		return returningHello(this.#soul, this.awayMs, this.#hour());
	}
}
