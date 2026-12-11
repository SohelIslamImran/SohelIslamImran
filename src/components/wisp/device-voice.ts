import { CLOSED_MOUTH, wordMouth, wordSeconds, type MouthShape } from "./mouth";

/**
 * Wisp's free voice: the browser's own speech synthesis. It costs nothing and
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

const RATE = 1.06;
/** Slack past twice a sentence's expected length before a voice that never ends is given up on. */
const SPEECH_DEADLINE_SLACK_MS = 4_000;

export function deviceVoiceSupported(): boolean {
	return typeof window !== "undefined" && "speechSynthesis" in window;
}

export class DeviceVoice {
	#voice: SpeechSynthesisVoice | undefined;
	#current: SpeechSynthesisUtterance | undefined;
	#startedAt = 0;
	#cancel: (() => void) | undefined;
	#muted = false;
	/** The word being said, from the engine's boundary events (the mouth follows it). */
	#word: { text: string; at: number } | undefined;
	/** Where in the current sentence the voice has reached, and how to end it. */
	#spokenTo = 0;
	#finish: ((ok: boolean) => void) | undefined;
	#silentTimer: ReturnType<typeof setTimeout> | undefined;
	#boundaries = false;

	#onVoicesChanged = () => this.#pickVoice();

	constructor() {
		this.#pickVoice();
		speechSynthesis.addEventListener?.("voiceschanged", this.#onVoicesChanged);
	}

	/** Stops talking and stops listening for the browser's voice list. */
	dispose() {
		this.stop();
		speechSynthesis.removeEventListener?.("voiceschanged", this.#onVoicesChanged);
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

	/** A plausible 0–1 level while speaking (the browser exposes no audio). */
	level(now: number): number {
		if (!this.#current || !this.#startedAt) return 0;
		const t = (now - this.#startedAt) / 1000;
		return 0.28 + 0.2 * Math.abs(Math.sin(t * 9.1)) * (0.6 + 0.4 * Math.sin(t * 2.3));
	}

	/**
	 * The mouth, from the word being said: each syllable opens and closes,
	 * shaped by its vowel. Engines without word boundaries get a steady patter.
	 */
	mouth(now: number): MouthShape {
		if (!this.#current || !this.#startedAt) return CLOSED_MOUTH;
		const word = this.#word;
		if (word) {
			const seconds = wordSeconds(word.text, RATE);
			return wordMouth(word.text, (now - word.at) / 1000, seconds);
		}
		if (this.#boundaries) return CLOSED_MOUTH;
		const t = (now - this.#startedAt) / 1000;
		const open = Math.max(0, Math.sin(t * 13)) * (0.55 + 0.35 * Math.sin(t * 2.9));
		return { open, width: 0.5 + 0.3 * Math.sin(t * 4.1), hiss: 0 };
	}

	/**
	 * Muted: the words are still "said" silently, so captions and mouth keep
	 * time. A sentence already playing can't be turned down, so it stops now
	 * and the rest of it is "said" silently, ending when it would have.
	 */
	setMuted(muted: boolean) {
		this.#muted = muted;
		const current = this.#current;
		const finish = this.#finish;
		if (!muted || !current || !finish || !this.#startedAt) return;
		const rest = current.text.slice(this.#spokenTo);
		current.onend = null;
		current.onerror = null;
		current.onboundary = null;
		try {
			speechSynthesis.cancel();
		} catch {
			// Not available.
		}
		this.#word = undefined;
		this.#boundaries = false;
		const seconds = rest
			.split(/\s+/)
			.filter(Boolean)
			.reduce((sum, word) => sum + wordSeconds(word, RATE), 0);
		this.#silentTimer = setTimeout(() => finish(true), seconds * 1000);
	}

	/** Speaks one sentence. `onStart` fires when sound begins; resolves when it ends or fails. */
	speak(text: string, onStart: () => void): Promise<boolean> {
		this.stop();
		return new Promise<boolean>((resolve) => {
			const utterance = new SpeechSynthesisUtterance(text);
			if (this.#voice) utterance.voice = this.#voice;
			utterance.lang = this.#voice?.lang ?? "en-US";
			utterance.pitch = 1.35;
			utterance.rate = RATE;
			utterance.volume = this.#muted ? 0 : 1;
			this.#word = undefined;
			this.#boundaries = false;
			this.#spokenTo = 0;
			utterance.onboundary = (event) => {
				if (event.name && event.name !== "word") return;
				this.#boundaries = true;
				this.#spokenTo = event.charIndex;
				const rest = text.slice(event.charIndex);
				const length = event.charLength || rest.search(/[^\p{L}\p{N}'’]/u);
				this.#word = {
					text: rest.slice(0, length > 0 ? length : rest.length),
					at: performance.now(),
				};
			};
			let started = false;
			// Some engines never fire `start` (or anything) when they can't speak.
			const watchdog = setTimeout(() => finish(false), 2500);
			/** Some engines start and never end: give up well after the words should be over. */
			let deadline: ReturnType<typeof setTimeout> | undefined;
			const finish = (ok: boolean) => {
				clearTimeout(watchdog);
				clearTimeout(deadline);
				if (this.#current !== utterance) return;
				clearTimeout(this.#silentTimer);
				this.#finish = undefined;
				this.#current = undefined;
				this.#startedAt = 0;
				this.#word = undefined;
				resolve(ok);
			};
			utterance.onstart = () => {
				clearTimeout(watchdog);
				started = true;
				this.#startedAt = performance.now();
				const seconds = text
					.split(/\s+/)
					.filter(Boolean)
					.reduce((sum, word) => sum + wordSeconds(word, RATE), 0);
				deadline = setTimeout(
					() => {
						if (this.#current !== utterance) return;
						utterance.onend = null;
						utterance.onerror = null;
						try {
							speechSynthesis.cancel();
						} catch {
							// Not available.
						}
						// Its words are on screen: carry on as if it had finished.
						finish(true);
					},
					seconds * 2000 + SPEECH_DEADLINE_SLACK_MS,
				);
				onStart();
			};
			utterance.onend = () => finish(started);
			utterance.onerror = () => finish(false);
			this.#current = utterance;
			this.#finish = finish;
			this.#cancel = () => {
				clearTimeout(watchdog);
				clearTimeout(deadline);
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
		this.#finish = undefined;
		clearTimeout(this.#silentTimer);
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
