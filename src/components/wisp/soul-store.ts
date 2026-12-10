import type { WispVisitor } from "../../lib/wisp/protocol";
import {
	arrive,
	drowsinessAt,
	learnName,
	nameWords,
	readSoul,
	visitorNote,
	type Soul,
} from "../../lib/wisp/soul";
import { readWelcomeMemory, remember, type WelcomeMemory } from "../../lib/wisp/welcome-context";
import { projectOnPage } from "./visit";

/**
 * Keeps Wisp's memory of this visitor in localStorage (`lib/wisp/soul.ts` has
 * the rules), and the keys of the welcome lines it used lately
 * (`lib/wisp/welcome.ts`), so the next visit opens differently. Private
 * modes that refuse storage just get a Wisp that forgets. None of it leaves
 * the device.
 */

const KEY = "wisp:soul";
const WELCOME_KEY = "wisp:welcome";
/** After the head changes (a new page's title), the page settles this long before Wisp reads it. */
const PAGE_SETTLE_MS = 400;

function read(key: string): string | null {
	try {
		return localStorage.getItem(key);
	} catch {
		return null;
	}
}

function write(key: string, value: string) {
	try {
		localStorage.setItem(key, value);
	} catch {
		// Forgetful in private mode; that's fine.
	}
}

/**
 * The site owner's names, from the page's own content: every public page
 * carries `<meta name="author">`, written from the CMS identity (`lib/seo.ts`).
 */
function ownerNames(): string[] {
	const author = document.querySelector<HTMLMetaElement>('meta[name="author"]');
	return nameWords(author?.content ?? "");
}

/** Notes the page in the newest store (a remounted Wisp makes a new one). */
let notePage: (() => void) | undefined;
let watching = false;

/**
 * Each new page changes the document's title: a moment later, the store
 * notes the case study on screen, if any. One watcher for the page's life,
 * however often Wisp is put away and brought back.
 */
function watchPages() {
	if (watching || typeof MutationObserver === "undefined") return;
	watching = true;
	let timer = 0;
	new MutationObserver(() => {
		window.clearTimeout(timer);
		timer = window.setTimeout(() => notePage?.(), PAGE_SETTLE_MS);
	}).observe(document.head, { childList: true, subtree: true, characterData: true });
}

export class SoulStore {
	#soul: Soul;
	/** The visitor as this visit found them, before this page counts: what the welcome greets. */
	readonly arrived: Readonly<Soul>;
	readonly awayMs: number;

	constructor(now = Date.now()) {
		const raw = read(KEY);
		const arrived = arrive(readSoul(raw, now), now);
		this.#soul = arrived.soul;
		this.arrived = arrived.soul;
		this.awayMs = raw ? arrived.awayMs : 0;
		this.#save();
		notePage = () => this.notePage();
		this.notePage();
		watchPages();
	}

	get soul(): Readonly<Soul> {
		return this.#soul;
	}

	#save() {
		write(KEY, JSON.stringify(this.#soul));
	}

	#hour(): number {
		return new Date().getHours();
	}

	get drowsiness(): number {
		return drowsinessAt(this.#hour());
	}

	/** The tiny summary each turn carries (never the pages read). */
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

	/** The case study on screen, if any, becomes the one the next welcome may mention. */
	notePage() {
		const title = projectOnPage();
		if (!title || title === this.#soul.lastProject) return;
		this.#soul = { ...this.#soul, lastProject: title };
		this.#save();
	}

	/** The welcome lines used lately (`welcome.ts`), read afresh: another tab may have used one. */
	get welcomeMemory(): WelcomeMemory {
		return readWelcomeMemory(read(WELCOME_KEY));
	}

	/** A welcome line was used: the next visit opens differently. */
	usedWelcome(kind: keyof WelcomeMemory, keys: readonly string[]) {
		if (!keys.length) return;
		write(WELCOME_KEY, JSON.stringify(remember(this.welcomeMemory, kind, keys)));
	}
}
