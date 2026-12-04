/**
 * The browser's own speech recognition (Web Speech API): Wisp's last-resort
 * ears, for a day when the server can't listen and this device has no ears of
 * its own. Chrome and Edge send the audio to their maker's speech service, so
 * Wisp says so before listening (`WispBubble`). Nothing here is logged.
 *
 * One utterance per `start()`: the session restarts it after each reply, never
 * while Wisp talks, so Wisp never hears itself.
 */

interface Recognition {
	lang: string;
	continuous: boolean;
	interimResults: boolean;
	maxAlternatives: number;
	onresult: ((event: RecognitionEvent) => void) | null;
	onerror: ((event: { error: string }) => void) | null;
	onend: (() => void) | null;
	onspeechstart: (() => void) | null;
	start(): void;
	stop(): void;
	abort(): void;
}

interface RecognitionEvent {
	resultIndex: number;
	results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }>;
}

type RecognitionConstructor = new () => Recognition;

function recognitionClass(): RecognitionConstructor | undefined {
	const scope = window as unknown as Record<string, RecognitionConstructor | undefined>;
	return scope.SpeechRecognition ?? scope.webkitSpeechRecognition;
}

export interface BrowserEarsHooks {
	/** The visitor started talking. */
	onSpeech(): void;
	/** Words so far, while the visitor talks. */
	onInterim(text: string): void;
	/** The utterance is over. */
	onHeard(text: string): void;
	/** Ended without words (silence, or stopped). The session decides whether to listen again. */
	onQuiet(): void;
	/** The browser won't listen (permission refused, no service). */
	onRefused(): void;
}

export class BrowserEars {
	#hooks: BrowserEarsHooks;
	#recognition: Recognition | undefined;
	#heard = false;
	#refused = false;

	constructor(hooks: BrowserEarsHooks) {
		this.#hooks = hooks;
	}

	start(): boolean {
		const Recognition = recognitionClass();
		if (!Recognition || this.#recognition) return !!this.#recognition;
		const recognition = new Recognition();
		recognition.lang = document.documentElement.lang || "en-US";
		recognition.continuous = false;
		recognition.interimResults = true;
		recognition.maxAlternatives = 1;
		this.#heard = false;
		this.#refused = false;
		recognition.onspeechstart = () => this.#hooks.onSpeech();
		recognition.onresult = (event) => {
			let interim = "";
			let final = "";
			for (let i = event.resultIndex; i < event.results.length; i++) {
				const result = event.results[i]!;
				const text = result[0]?.transcript ?? "";
				if (result.isFinal) final += text;
				else interim += text;
			}
			if (final.trim()) {
				this.#heard = true;
				recognition.stop();
				this.#hooks.onHeard(final.replace(/\s+/g, " ").trim());
			} else if (interim.trim()) {
				this.#hooks.onInterim(interim.trim());
			}
		};
		recognition.onerror = ({ error }) => {
			if (
				error === "not-allowed" ||
				error === "service-not-allowed" ||
				error === "network" ||
				error === "language-not-supported"
			) {
				this.#refused = true;
			}
		};
		recognition.onend = () => {
			if (this.#recognition !== recognition) return;
			this.#recognition = undefined;
			if (this.#refused) this.#hooks.onRefused();
			else if (!this.#heard) this.#hooks.onQuiet();
		};
		this.#recognition = recognition;
		try {
			recognition.start();
			return true;
		} catch {
			this.#recognition = undefined;
			return false;
		}
	}

	stop() {
		const recognition = this.#recognition;
		this.#recognition = undefined;
		recognition?.abort();
	}
}
