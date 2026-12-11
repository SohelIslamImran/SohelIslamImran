import { listenLocale } from "../../lib/wisp/listen-locale";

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

const AUDIO_START_MS = 4000;

type RecognitionConstructor = new () => Recognition;

function recognitionClass(): RecognitionConstructor | undefined {
	const scope = window as unknown as Record<string, RecognitionConstructor | undefined>;
	return scope.SpeechRecognition ?? scope.webkitSpeechRecognition;
}

export interface BrowserEarsHooks {
	onSpeech(): void;
	onInterim(text: string): void;
	onHeard(text: string): void;
	onQuiet(): void;
	onRefused(reason: "denied" | "unavailable"): void;
}

export class BrowserEars {
	#hooks: BrowserEarsHooks;
	#recognition: Recognition | undefined;
	#heard = false;
	#refused: "denied" | "unavailable" | undefined;
	#watchdog: ReturnType<typeof setTimeout> | undefined;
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
