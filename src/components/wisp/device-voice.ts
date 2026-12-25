import { CLOSED_MOUTH, wordMouth, wordSeconds, type MouthShape } from "./mouth";

const PREFERRED = [
	/samantha/i,
	/google us english/i,
	/microsoft (aria|jenny|ava).*online/i,
	/karen|moira|tessa/i,
	/female/i,
];

export interface DeviceVoiceManner {
	preferred: readonly RegExp[];
	pitch: number;
}

const WISP_MANNER: DeviceVoiceManner = { preferred: PREFERRED, pitch: 1.35 };

const RATE = 1.06;
const SPEECH_DEADLINE_SLACK_MS = 4_000;

export function deviceVoiceSupported(): boolean {
	return typeof window !== "undefined" && "speechSynthesis" in window;
}

export class DeviceVoice {
	#manner: DeviceVoiceManner;
	#voice: SpeechSynthesisVoice | undefined;
	#current: SpeechSynthesisUtterance | undefined;
	#startedAt = 0;
	#cancel: (() => void) | undefined;
	#muted = false;
	#word: { text: string; at: number } | undefined;
	#spokenTo = 0;
	#finish: ((ok: boolean) => void) | undefined;
	#silentTimer: ReturnType<typeof setTimeout> | undefined;
	#boundaries = false;

	#onVoicesChanged = () => this.#pickVoice();

	constructor(manner: DeviceVoiceManner = WISP_MANNER) {
		this.#manner = manner;
		this.#pickVoice();
		speechSynthesis.addEventListener?.("voiceschanged", this.#onVoicesChanged);
	}

	dispose() {
		this.stop();
		speechSynthesis.removeEventListener?.("voiceschanged", this.#onVoicesChanged);
	}

	#pickVoice() {
		const english = speechSynthesis.getVoices().filter((v) => /^en(-|_|$)/i.test(v.lang));
		for (const pattern of this.#manner.preferred) {
			const match = english.find((v) => pattern.test(v.name));
			if (match) {
				this.#voice = match;
				return;
			}
		}
		this.#voice = english.find((v) => v.localService) ?? english[0];
	}

	prime() {
		try {
			const silent = new SpeechSynthesisUtterance(" ");
			silent.volume = 0;
			speechSynthesis.speak(silent);
		} catch {
			void 0;
		}
	}

	get speaking(): boolean {
		return !!this.#current;
	}

	get ready(): boolean {
		return !!this.#voice;
	}

	level(now: number): number {
		if (!this.#current || !this.#startedAt) return 0;
		const t = (now - this.#startedAt) / 1000;
		return 0.28 + 0.2 * Math.abs(Math.sin(t * 9.1)) * (0.6 + 0.4 * Math.sin(t * 2.3));
	}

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
			void 0;
		}
		this.#word = undefined;
		this.#boundaries = false;
		const seconds = rest
			.split(/\s+/)
			.filter(Boolean)
			.reduce((sum, word) => sum + wordSeconds(word, RATE), 0);
		this.#silentTimer = setTimeout(() => finish(true), seconds * 1000);
	}

	speak(text: string, onStart: () => void): Promise<boolean> {
		this.stop();
		return new Promise<boolean>((resolve) => {
			const utterance = new SpeechSynthesisUtterance(text);
			if (this.#voice) utterance.voice = this.#voice;
			utterance.lang = this.#voice?.lang ?? "en-US";
			utterance.pitch = this.#manner.pitch;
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
			const watchdog = setTimeout(() => finish(false), 2500);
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
							void 0;
						}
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
			void 0;
		}
		cancel?.();
	}
}
