import type { WispMood } from "../../lib/wisp/protocol";

/**
 * A voice that costs nothing: the creature voice (`creature-voice.ts`, the
 * default) or the browser's own speech synthesis (this file). Either reads a
 * sentence when the studio voice is off, spent, or failed for that sentence.
 */
export interface FreeVoice {
	readonly speaking: boolean;
	/** 0–1 mouth level. */
	level(now: number): number;
	/** Real output level in dBFS, when the voice can measure it (for the echo gate). */
	levelDb?(): number;
	/** Reads one sentence. `onStart` fires when sound begins; resolves when it ends or fails. */
	speak(text: string, onStart: () => void, mood?: WispMood): Promise<boolean>;
	stop(): void;
}

/**
 * Wisp's browser voice: the browser's own speech synthesis. It costs nothing and
 * starts instantly, so it takes over whenever the studio voice's daily share
 * is used up. A raised pitch and a slightly quicker rate keep it Wisp-like.
 */

const PREFERRED = [
	/samantha/i,
	/google us english/i,
	/microsoft (aria|jenny|ava).*online/i,
	/karen|moira|tessa/i,
	/female/i,
];

export function deviceVoiceSupported(): boolean {
	return typeof window !== "undefined" && "speechSynthesis" in window;
}

export class DeviceVoice implements FreeVoice {
	#voice: SpeechSynthesisVoice | undefined;
	#current: SpeechSynthesisUtterance | undefined;
	#startedAt = 0;
	#cancel: (() => void) | undefined;

	constructor() {
		this.#pickVoice();
		speechSynthesis.addEventListener?.("voiceschanged", () => this.#pickVoice());
	}

	#pickVoice() {
		const english = speechSynthesis.getVoices().filter((v) => /^en(-|_|$)/i.test(v.lang));
		for (const pattern of PREFERRED) {
			const match = english.find((v) => pattern.test(v.name));
			if (match) {
				this.#voice = match;
				return;
			}
		}
		this.#voice = english.find((v) => v.localService) ?? english[0];
	}

	/** Call inside the visitor's gesture: some browsers only speak after a gesture-initiated utterance. */
	prime() {
		try {
			const silent = new SpeechSynthesisUtterance(" ");
			silent.volume = 0;
			speechSynthesis.speak(silent);
		} catch {
			// Not available.
		}
	}

	get speaking(): boolean {
		return !!this.#current;
	}

	/** A plausible 0–1 mouth level while speaking (the browser exposes no audio). */
	level(now: number): number {
		if (!this.#current || !this.#startedAt) return 0;
		const t = (now - this.#startedAt) / 1000;
		return 0.28 + 0.2 * Math.abs(Math.sin(t * 9.1)) * (0.6 + 0.4 * Math.sin(t * 2.3));
	}

	/** Speaks one sentence. `onStart` fires when sound begins; resolves when it ends or fails. */
	speak(text: string, onStart: () => void): Promise<boolean> {
		this.stop();
		return new Promise<boolean>((resolve) => {
			const utterance = new SpeechSynthesisUtterance(text);
			if (this.#voice) utterance.voice = this.#voice;
			utterance.lang = this.#voice?.lang ?? "en-US";
			utterance.pitch = 1.35;
			utterance.rate = 1.06;
			let started = false;
			// Some engines never fire `start` (or anything) when they can't speak.
			const watchdog = setTimeout(() => finish(false), 2500);
			const finish = (ok: boolean) => {
				clearTimeout(watchdog);
				if (this.#current !== utterance) return;
				this.#current = undefined;
				this.#startedAt = 0;
				resolve(ok);
			};
			utterance.onstart = () => {
				clearTimeout(watchdog);
				started = true;
				this.#startedAt = performance.now();
				onStart();
			};
			utterance.onend = () => finish(started);
			utterance.onerror = () => finish(false);
			this.#current = utterance;
			this.#cancel = () => {
				clearTimeout(watchdog);
				resolve(false);
			};
			speechSynthesis.speak(utterance);
		});
	}

	stop() {
		const current = this.#current;
		const cancel = this.#cancel;
		this.#cancel = undefined;
		this.#current = undefined;
		this.#startedAt = 0;
		if (current) {
			current.onend = null;
			current.onerror = null;
			current.onstart = null;
		}
		try {
			speechSynthesis.cancel();
		} catch {
			// Not available.
		}
		cancel?.();
	}
}
