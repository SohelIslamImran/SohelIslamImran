import { listenLocale } from "../../lib/wisp/listen-locale";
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
	onaudiostart: (() => void) | null;
	start(): void;
	stop(): void;
	abort(): void;
}

interface RecognitionEvent {
	resultIndex: number;
	results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }>;
}

/**
 * A working recognizer opens the microphone within moments. Some builds expose
 * the API but never start (headless and de-Googled Chromium): no error, no
 * end, nothing. After this long without audio, the service counts as missing.
 */
const AUDIO_START_MS = 4000;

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
	/**
	 * The browser won't listen: "denied" when the visitor refused the
	 * microphone, "unavailable" when the speech service isn't there (Brave and
	 * other Chromium builds expose the API without the service, or offline).
	 */
	onRefused(reason: "denied" | "unavailable"): void;
}

export class BrowserEars {
	#hooks: BrowserEarsHooks;
	#recognition: Recognition | undefined;
	#heard = false;
	#refused: "denied" | "unavailable" | undefined;
	#watchdog: ReturnType<typeof setTimeout> | undefined;
	/** The visitor's English isn't offered here: plain US English from now on. */
	#plainEnglish = false;
	#retryPlain = false;

	constructor(hooks: BrowserEarsHooks) {
		this.#hooks = hooks;
	}

	start(): boolean {
		const Recognition = recognitionClass();
		if (!Recognition || this.#recognition) return !!this.#recognition;
		const recognition = new Recognition();
		const lang = this.#plainEnglish
			? "en-US"
			: listenLocale(navigator.languages ?? [navigator.language]);
		recognition.lang = lang;
		recognition.continuous = false;
		recognition.interimResults = true;
		recognition.maxAlternatives = 1;
		this.#heard = false;
		this.#refused = undefined;
		this.#retryPlain = false;
		recognition.onspeechstart = () => this.#hooks.onSpeech();
		recognition.onaudiostart = () => clearTimeout(this.#watchdog);
		clearTimeout(this.#watchdog);
		this.#watchdog = setTimeout(() => {
			if (this.#recognition !== recognition) return;
			// Never started, and may never end: give up on it here rather than wait for onend.
			this.#recognition = undefined;
			recognition.onend = null;
			recognition.abort();
			this.#hooks.onRefused("unavailable");
		}, AUDIO_START_MS);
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
			if (error === "language-not-supported" && lang !== "en-US") {
				// An English this service doesn't know (en-IN, say): listen again in plain English.
				this.#plainEnglish = true;
				this.#retryPlain = true;
			} else if (error === "not-allowed") this.#refused = "denied";
			else if (
				error === "service-not-allowed" ||
				error === "network" ||
				error === "language-not-supported"
			) {
				this.#refused = "unavailable";
			}
		};
		recognition.onend = () => {
			clearTimeout(this.#watchdog);
			if (this.#recognition !== recognition) return;
			this.#recognition = undefined;
			if (this.#retryPlain) {
				if (this.start()) return;
				this.#refused = "unavailable";
			}
			if (this.#refused) this.#hooks.onRefused(this.#refused);
			else if (!this.#heard) this.#hooks.onQuiet();
		};
		this.#recognition = recognition;
		try {
			recognition.start();
			return true;
		} catch {
			clearTimeout(this.#watchdog);
			this.#recognition = undefined;
			return false;
		}
	}

	stop() {
		clearTimeout(this.#watchdog);
		const recognition = this.#recognition;
		this.#recognition = undefined;
		recognition?.abort();
	}
}
