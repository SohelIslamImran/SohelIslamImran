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

const KEY = "wisp:soul";
const WELCOME_KEY = "wisp:welcome";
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
		void 0;
	}
}

function ownerNames(): string[] {
	const author = document.querySelector<HTMLMetaElement>('meta[name="author"]');
	return nameWords(author?.content ?? "");
}

let notePage: (() => void) | undefined;
let watching = false;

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

	note(): WispVisitor {
		return visitorNote(this.#soul, this.#hour());
	}

	chatted() {
		this.#soul = { ...this.#soul, chats: this.#soul.chats + 1, lastAt: Date.now() };
		this.#save();
	}

	hear(text: string): string | undefined {
		const name = learnName(text, ownerNames());
		if (!name || name === this.#soul.name) return undefined;
		this.#soul = { ...this.#soul, name };
		this.#save();
		return name;
	}

	notePage() {
		const title = projectOnPage();
		if (!title || title === this.#soul.lastProject) return;
		this.#soul = { ...this.#soul, lastProject: title };
		this.#save();
	}

	get welcomeMemory(): WelcomeMemory {
		return readWelcomeMemory(read(WELCOME_KEY));
	}

	usedWelcome(kind: keyof WelcomeMemory, keys: readonly string[]) {
		if (!keys.length) return;
		write(WELCOME_KEY, JSON.stringify(remember(this.welcomeMemory, kind, keys)));
	}
}
