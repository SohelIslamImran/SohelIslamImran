interface Recognition extends EventTarget {
	lang: string;
	interimResults: boolean;
	continuous: boolean;
	start(): void;
	stop(): void;
	abort(): void;
	onresult:
		| ((event: {
				results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }>;
		  }) => void)
		| null;
	onend: (() => void) | null;
	onerror: ((event: { error: string }) => void) | null;
}

type RecognitionCtor = new () => Recognition;

function recognitionCtor(): RecognitionCtor | undefined {
	const w = window as unknown as {
		SpeechRecognition?: RecognitionCtor;
		webkitSpeechRecognition?: RecognitionCtor;
	};
	return w.SpeechRecognition ?? w.webkitSpeechRecognition;
}

export class Ears {
	#rec: Recognition | undefined;
	#heard = "";
	listening = false;

	static get supported() {
		return !!recognitionCtor();
	}

	start(
		onPartial: (text: string) => void,
		onDone: (text: string) => void,
		onFail: (why: string) => void,
	) {
		const Ctor = recognitionCtor();
		if (!Ctor) {
			onFail("unsupported");
			return;
		}
		this.#heard = "";
		const rec = new Ctor();
		rec.lang = navigator.language || "en-US";
		rec.interimResults = true;
		rec.continuous = false;
		rec.onresult = (event) => {
			let text = "";
			for (let i = 0; i < event.results.length; i++) text += event.results[i]![0]!.transcript;
			this.#heard = text;
			onPartial(text);
		};
		rec.onerror = (event) => {
			if (event.error !== "aborted" && event.error !== "no-speech") onFail(event.error);
		};
		rec.onend = () => {
			this.listening = false;
			this.#rec = undefined;
			onDone(this.#heard);
		};
		this.#rec = rec;
		this.listening = true;
		try {
			rec.start();
		} catch {
			this.listening = false;
			onFail("busy");
		}
	}

	stop() {
		this.#rec?.stop();
	}
}

export class Mouth {
	on = false;
	#voice: SpeechSynthesisVoice | undefined;

	static get supported() {
		return "speechSynthesis" in window;
	}

	#pickVoice() {
		if (this.#voice || !Mouth.supported) return;
		const voices = speechSynthesis.getVoices().filter((v) => v.lang.startsWith("en"));
		const preferred = [
			"Samantha",
			"Google UK English Female",
			"Karen",
			"Moira",
			"Tessa",
			"Microsoft Aria",
			"Google US English",
		];
		this.#voice =
			preferred.map((n) => voices.find((v) => v.name.includes(n))).find(Boolean) ?? voices[0];
	}

	say(text: string): number {
		const estimate = Math.max(1.6, text.length * 0.062);
		if (!this.on || !Mouth.supported) return estimate;
		this.#pickVoice();
		speechSynthesis.cancel();
		const u = new SpeechSynthesisUtterance(text.replaceAll(/[“”]/gu, ""));
		if (this.#voice) u.voice = this.#voice;
		u.pitch = 1.25;
		u.rate = 1.04;
		speechSynthesis.speak(u);
		return estimate * 1.1;
	}

	stop() {
		if (Mouth.supported) speechSynthesis.cancel();
	}
}
