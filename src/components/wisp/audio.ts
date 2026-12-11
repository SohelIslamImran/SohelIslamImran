import { SPEECH_SAMPLE_RATE } from "../../lib/wisp/protocol";
import type { WispVoiceCharacter } from "../../lib/wisp/settings";
import type * as Sounds from "./sounds";
import type { PlayOptions, SoundKind } from "./sounds";
import { SpeechPlayer, type SpeechTrack } from "./speech-player";
import { VoiceChain } from "./voice-chain";
import { speechMouth, type MouthShape } from "./mouth";

/**
 * Wisp's sound: one AudioContext, created inside the visitor's gesture, that
 * plays streamed speech, synthesises chirps, and captures the microphone.
 *
 * Speech arrives in chunks while it is still being made (24 kHz PCM16 from
 * the server, or float samples from the on-device voice). `SpeechPlayer`
 * (`speech-player.ts`) turns each sentence into a track that starts once it
 * can play through and never ends early. Voice: playbackRate (pitch and
 * formants rise together, like a smaller vocal tract) → the character's
 * shaping (`voice-chain.ts`: natural or tiny creature) → duck (someone may be
 * talking over Wisp) → speech analyser (the mouth reads the voice alone) →
 * hush (Wisp mirrors a whisper) → master → analyser (the glow and the echo
 * gate read everything Wisp plays) → mute (after both analysers, so a muted
 * Wisp still mouths its words in time with its captions).
 *
 * Interruptions (a phone call, Siri, a page Safari suspended) stop the audio
 * clock: the context is asked to run again at the visitor's next touch or key,
 * and when the page is shown again; the session decides what a reply does
 * meanwhile (`onRunningChange`). Where the Audio Session API exists, the page
 * says it plays and records while the microphone is open, and plays otherwise.
 */

/** Default studio-voice playback rate; the CMS can set 1–1.25 (`voice.pitch`). */
export const VOICE_RATE = 1.12;
/** Wisp's voice while the visitor may be starting to talk over it: lower, not stopped. */
const DUCKED_GAIN = 0.3;
/** Input that counts as a user gesture, so a stopped audio clock may start again inside it. */
const WAKE_EVENTS = ["pointerdown", "pointerup", "touchend", "keydown", "click"] as const;

export type ChirpKind = SoundKind;

/**
 * The microphone opened, but Wisp's capture couldn't start (its worklet didn't
 * load, or the browser refused the graph): unlike a refusal, worth another tap.
 */
export class CaptureError extends Error {
	constructor(cause: unknown) {
		super("Wisp's microphone capture could not start", { cause });
		this.name = "CaptureError";
	}
}

/**
 * Tells the platform what kind of audio this is (Safari's Audio Session API):
 * `playback` is heard even with the ring switch off, `play-and-record` keeps
 * playing while the microphone is open, `auto` hands the choice back.
 */
function setAudioSession(type: "auto" | "playback" | "play-and-record") {
	if (typeof navigator === "undefined") return;
	const session = (navigator as Navigator & { audioSession?: { type: string } }).audioSession;
	if (!session) return;
	try {
		if (session.type !== type) session.type = type;
	} catch {
		// Not allowed here: the browser keeps choosing.
	}
}

let soundsModule: Promise<typeof Sounds | null> | undefined;

/**
 * The sound palette is its own chunk: only a visitor who taps Wisp hears it.
 * Fetched when the pointer reaches Wisp, so it is usually here by the tap.
 */
export function prefetchSounds(): Promise<typeof Sounds | null> {
	soundsModule ??= import("./sounds").catch(() => {
		soundsModule = undefined;
		return null;
	});
	return soundsModule;
}

type AudioContextConstructor = typeof AudioContext;

export function audioSupported(): boolean {
	return (
		typeof window !== "undefined" && ("AudioContext" in window || "webkitAudioContext" in window)
	);
}

/**
 * Whether this page may start sound now, before any gesture. Browsers decide
 * (Chrome lets sites a visitor uses often play on arrival; Safari and Firefox
 * usually wait for a tap). Asked the honest way where the browser can say
 * (`getAutoplayPolicy`, Firefox); a page the visitor already touched may
 * always; elsewhere a silent audio context gets `timeoutMs` to start.
 */
export async function probeAutoplay(timeoutMs = 400): Promise<boolean> {
	if (!audioSupported()) return false;
	const nav = navigator as Navigator & {
		getAutoplayPolicy?: (type: "audiocontext") => "allowed" | "allowed-muted" | "disallowed";
		userActivation?: { hasBeenActive: boolean };
	};
	if (nav.userActivation?.hasBeenActive) return true;
	if (nav.getAutoplayPolicy) {
		try {
			return nav.getAutoplayPolicy("audiocontext") === "allowed";
		} catch {
			// An older shape of the API: try the context.
		}
	}
	const Context = (window.AudioContext ??
		(window as unknown as { webkitAudioContext: AudioContextConstructor })
			.webkitAudioContext) as AudioContextConstructor;
	let ctx: AudioContext | undefined;
	try {
		ctx = new Context();
		if (ctx.state !== "running") {
			await Promise.race([
				ctx.resume().catch(() => {}),
				new Promise((resolve) => setTimeout(resolve, timeoutMs)),
			]);
		}
		return ctx.state === "running";
	} catch {
		return false;
	} finally {
		void ctx?.close().catch(() => {});
	}
}

export function micSupported(): boolean {
	return (
		typeof navigator !== "undefined" &&
		!!navigator.mediaDevices?.getUserMedia &&
		typeof AudioWorkletNode !== "undefined" &&
		window.isSecureContext
	);
}

export class WispAudio {
	readonly ctx: AudioContext;
	#voiceIn: GainNode;
	/** Lowers Wisp's voice (only its voice) while someone may be talking over it. */
	#duck: GainNode;
	/** Wisp's speaking volume: softer when the visitor whispers. */
	#hush: GainNode;
	/** Plays every sentence of speech. */
	readonly player: SpeechPlayer;
	sounds: Sounds.WispSounds | undefined;
	/** Resolves once the sound palette is loaded (or failed to load). */
	readonly soundsReady: Promise<unknown>;
	#volume = 50;
	#voice: VoiceChain;
	#analyser: AnalyserNode;
	#samples: Float32Array<ArrayBuffer>;
	/** Wisp's voice alone, before hush: what the mouth reads. */
	#speech: AnalyserNode;
	#speechTime: Float32Array<ArrayBuffer>;
	#speechFreq: Float32Array<ArrayBuffer>;
	#mute: GainNode;
	/** A studio chunk can end halfway through a sample: its odd byte waits for the next chunk. */
	#carry = new WeakMap<SpeechTrack, number>();
	#stream: MediaStream | undefined;
	#source: MediaStreamAudioSourceNode | undefined;
	#capture: AudioWorkletNode | undefined;
	#sink: GainNode | undefined;
	/** The microphone being opened: a second tap while the browser asks shares the request. */
	#starting: Promise<void> | undefined;
	#workletLoaded = false;
	#disposed = false;
	#running = false;
	/** Listening for the next gesture (or the page being shown) to start the audio clock again. */
	#waking = false;

	/**
	 * 20 ms of microphone audio at 16 kHz, with what Wisp played in the same
	 * 20 ms on the same clock (missing from a worklet cached before it sent both).
	 */
	onFrame?: (mic: Float32Array, output: Float32Array | undefined) => void;
	/** The audio clock stopped (an interruption, a suspended page) or runs again. */
	onRunningChange?: (running: boolean) => void;
	/** The microphone went away by itself (unplugged, or its permission revoked). */
	onMicEnded?: () => void;

	/** Must run inside a user gesture so the context starts unlocked. */
	constructor() {
		const Context = (window.AudioContext ??
			(window as unknown as { webkitAudioContext: AudioContextConstructor })
				.webkitAudioContext) as AudioContextConstructor;
		this.ctx = new Context({ latencyHint: "interactive" });
		const ctx = this.ctx;

		const master = ctx.createGain();
		this.#analyser = ctx.createAnalyser();
		this.#analyser.fftSize = 512;
		this.#samples = new Float32Array(this.#analyser.fftSize);
		this.#mute = ctx.createGain();
		master.connect(this.#analyser).connect(this.#mute).connect(ctx.destination);

		this.#hush = ctx.createGain();
		this.#hush.connect(master);
		this.#speech = ctx.createAnalyser();
		this.#speech.fftSize = 1024;
		this.#speech.smoothingTimeConstant = 0.35;
		this.#speechTime = new Float32Array(this.#speech.fftSize);
		this.#speechFreq = new Float32Array(this.#speech.frequencyBinCount);
		this.#speech.connect(this.#hush);
		this.#duck = ctx.createGain();
		this.#duck.connect(this.#speech);
		this.#voice = new VoiceChain(ctx, this.#duck, "natural");
		this.#voiceIn = this.#voice.input;
		this.player = new SpeechPlayer(ctx, this.#voiceIn);
		this.player.rate = VOICE_RATE;

		this.soundsReady = prefetchSounds().then((sounds) => {
			if (!sounds || this.#disposed) return;
			this.sounds = new sounds.WispSounds(ctx, master);
			this.sounds.setVolume(this.#volume);
		});
		this.#running = ctx.state === "running";
		ctx.addEventListener("statechange", this.#onState);
		void ctx.resume().catch(() => {});

		// iOS: a "playback" audio session is heard even with the ring switch off. Where the
		// Audio Session API is missing, playing a media element inside the gesture does it.
		setAudioSession("playback");
		const unlock = new Audio("/wisp-silence.mp3");
		void unlock.play().catch(() => {});
	}

	/** Whether the audio clock is running (scheduled speech is being heard). */
	get running(): boolean {
		return this.#running;
	}

	#onState = () => {
		const state: string = this.ctx.state;
		const running = state === "running";
		// Interrupted (a call, Siri) or suspended (a page Safari put away): ask again at the next chance.
		if (running || state === "closed" || this.#disposed) this.#stopWaking();
		else this.#wakeLater();
		if (running === this.#running) return;
		this.#running = running;
		this.onRunningChange?.(running);
	};

	/** Starts the audio clock again, if it stopped. Safe to call from any gesture. */
	#wake = () => {
		const state: string = this.ctx.state;
		if (this.#disposed || state === "running" || state === "closed") return;
		void this.ctx.resume().catch(() => {});
	};

	#onVisible = () => {
		if (document.visibilityState === "visible") this.#wake();
	};

	#wakeLater() {
		if (this.#waking || typeof document === "undefined") return;
		this.#waking = true;
		for (const type of WAKE_EVENTS) {
			document.addEventListener(type, this.#wake, { capture: true, passive: true });
		}
		document.addEventListener("visibilitychange", this.#onVisible);
	}

	#stopWaking() {
		if (!this.#waking) return;
		this.#waking = false;
		for (const type of WAKE_EVENTS) document.removeEventListener(type, this.#wake, true);
		document.removeEventListener("visibilitychange", this.#onVisible);
	}

	/** Sound effects volume, 0–100 (from the CMS). */
	setVolume(percent: number) {
		this.#volume = percent;
		this.sounds?.setVolume(percent);
	}

	/** The studio voice's character and playback rate (from the CMS). */
	setVoice(character: WispVoiceCharacter, rate: number) {
		this.#voice.setCharacter(character);
		this.player.rate = rate;
	}

	/**
	 * How loud Wisp speaks, 0–1: a visitor who whispers is answered softly,
	 * one who calls out gets Wisp's full voice. Glides, never jumps.
	 */
	setHush(level: number) {
		const gain = this.#hush.gain;
		const now = this.ctx.currentTime;
		gain.cancelScheduledValues(now);
		gain.setTargetAtTime(Math.min(1, Math.max(0.35, level)), now, 0.25);
	}

	resume(): Promise<void> {
		return this.ctx.state === "running" ? Promise.resolve() : this.ctx.resume();
	}

	/** Output RMS, 0–1, for animation. */
	level(): number {
		this.#analyser.getFloatTimeDomainData(this.#samples);
		let sum = 0;
		for (const s of this.#samples) sum += s * s;
		return Math.sqrt(sum / this.#samples.length);
	}

	/** The mouth for what Wisp is saying right now (`mouth.ts`). */
	mouth(): MouthShape {
		this.#speech.getFloatTimeDomainData(this.#speechTime);
		this.#speech.getFloatFrequencyData(this.#speechFreq);
		return speechMouth(this.#speechTime, this.#speechFreq, this.ctx.sampleRate);
	}

	/** Silences everything Wisp plays without stopping it, so speech keeps its timing. */
	setMuted(muted: boolean) {
		const gain = this.#mute.gain;
		const now = this.ctx.currentTime;
		gain.cancelScheduledValues(now);
		gain.setTargetAtTime(muted ? 0 : 1, now, 0.03);
	}

	/** Output level in dBFS, for the echo gate. */
	levelDb(): number {
		const rms = this.level();
		return rms > 1e-6 ? 20 * Math.log10(rms) : -120;
	}

	/** True while a sentence is playing or waiting for its audio. */
	get speaking(): boolean {
		return this.player.speaking;
	}

	/** Adds one streamed chunk of 24 kHz PCM16 studio speech to a sentence's track. */
	pushPcm(track: SpeechTrack, pcm: Uint8Array) {
		if (this.#disposed) return;
		// Chunks can split a sample in two; carry the odd byte over.
		let bytes = pcm;
		const carried = this.#carry.get(track);
		if (carried !== undefined) {
			bytes = new Uint8Array(pcm.length + 1);
			bytes[0] = carried;
			bytes.set(pcm, 1);
			this.#carry.delete(track);
		}
		if (bytes.length % 2) {
			this.#carry.set(track, bytes[bytes.length - 1]!);
			bytes = bytes.subarray(0, bytes.length - 1);
		}
		const count = bytes.length / 2;
		if (!count) return;
		const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
		const buffer = this.ctx.createBuffer(1, count, SPEECH_SAMPLE_RATE);
		const channel = buffer.getChannelData(0);
		for (let i = 0; i < count; i++) channel[i] = view.getInt16(i * 2, true) / 32768;
		track.push(buffer);
	}

	/** Adds one chunk of float speech (the on-device voice) to a sentence's track. */
	pushSamples(track: SpeechTrack, samples: Float32Array, sampleRate: number) {
		if (this.#disposed || !samples.length) return;
		const buffer = this.ctx.createBuffer(1, samples.length, sampleRate);
		buffer.getChannelData(0).set(samples);
		track.push(buffer);
	}

	/**
	 * Someone may be starting to talk over Wisp: its voice drops quickly, as a
	 * person pauses when someone speaks, and comes back gently if it was nothing.
	 */
	duck(on: boolean) {
		const gain = this.#duck.gain;
		const now = this.ctx.currentTime;
		gain.cancelScheduledValues(now);
		gain.setTargetAtTime(on ? DUCKED_GAIN : 1, now, on ? 0.04 : 0.12);
	}

	/** Stops speech now and drops every sentence (a real interruption, close, new turn). */
	stop() {
		this.player.stop();
		this.#duck.gain.cancelScheduledValues(this.ctx.currentTime);
		this.#duck.gain.setValueAtTime(1, this.ctx.currentTime);
	}

	get micActive(): boolean {
		return !!this.#stream;
	}

	/**
	 * Opens the microphone. Rejects when permission is denied or no device
	 * exists, or with `CaptureError` when Wisp's own capture can't start. On
	 * every failure the microphone is released, so its indicator goes off.
	 */
	startMic(): Promise<void> {
		if (this.#stream) return Promise.resolve();
		// A second stream opened meanwhile would never be released.
		this.#starting ??= this.#openMic().finally(() => {
			this.#starting = undefined;
		});
		return this.#starting;
	}

	async #openMic(): Promise<void> {
		setAudioSession("play-and-record");
		let stream: MediaStream;
		try {
			stream = await navigator.mediaDevices.getUserMedia({
				audio: {
					echoCancellation: true,
					noiseSuppression: true,
					// A steady gain, so the visitor's voice and Wisp's echo keep the levels the
					// detector learned (automatic gain lifts the room and the echo in every pause).
					autoGainControl: false,
					channelCount: 1,
				},
			});
		} catch (error) {
			setAudioSession("playback");
			throw error;
		}
		const release = () => {
			for (const track of stream.getTracks()) track.stop();
			if (!this.#stream) setAudioSession("playback");
		};
		if (this.#disposed) {
			release();
			return;
		}
		try {
			await this.resume().catch(() => {});
			if (!this.#workletLoaded) {
				await this.ctx.audioWorklet.addModule("/wisp-capture.worklet.js");
				this.#workletLoaded = true;
			}
			if (this.#disposed) {
				release();
				return;
			}
			this.#connectMic(stream);
		} catch (error) {
			// Whatever was built comes down again, and the microphone is let go.
			this.stopMic();
			release();
			throw new CaptureError(error);
		}
	}

	/** Wires an open microphone into the capture worklet, beside everything Wisp plays. */
	#connectMic(stream: MediaStream) {
		this.#stream = stream;
		this.#source = this.ctx.createMediaStreamSource(stream);
		this.#capture = new AudioWorkletNode(this.ctx, "wisp-capture", {
			numberOfInputs: 2,
			numberOfOutputs: 1,
			channelCount: 1,
			channelCountMode: "explicit",
		});
		this.#capture.port.onmessage = ({ data }: MessageEvent<Float32Array>) =>
			this.onFrame?.(data.subarray(0, 320), data.length > 320 ? data.subarray(320) : undefined);
		// Some engines only process nodes that reach the destination; this one is silent.
		this.#sink = this.ctx.createGain();
		this.#sink.gain.value = 0;
		this.#source.connect(this.#capture, 0, 0).connect(this.#sink).connect(this.ctx.destination);
		// Everything Wisp plays (voice and chirps) as heard, so it can recognise its own echo.
		this.#mute.connect(this.#capture, 0, 1);
		for (const track of stream.getAudioTracks()) {
			// Unplugged or revoked (stopping it ourselves fires nothing): the session rests its ears.
			track.addEventListener("ended", () => {
				if (this.#stream !== stream) return;
				this.stopMic();
				this.onMicEnded?.();
			});
		}
	}

	/** Releases the microphone so the browser's recording indicator turns off. */
	stopMic() {
		// The microphone first: whatever the graph does, the recording indicator goes off.
		for (const track of this.#stream?.getTracks() ?? []) track.stop();
		const capture = this.#capture;
		if (capture) {
			capture.port.onmessage = null;
			try {
				this.#mute.disconnect(capture);
			} catch {
				// Never connected: the capture failed halfway.
			}
			capture.disconnect();
		}
		this.#source?.disconnect();
		this.#sink?.disconnect();
		this.#stream = undefined;
		this.#source = undefined;
		this.#capture = undefined;
		this.#sink = undefined;
		// Still asking for the microphone: the session stays play-and-record until that settles.
		if (!this.#starting) setAudioSession("playback");
	}

	/**
	 * Wisp's non-verbal voice (see sounds.ts): `mood` colours it, `speaking`
	 * holds back all but cues, `pan` and `strength` place and size it.
	 * Returns whether it played.
	 */
	chirp(kind: ChirpKind, options?: Omit<PlayOptions, "preview">): boolean {
		return this.sounds?.play(kind, options) ?? false;
	}

	dispose() {
		this.#disposed = true;
		this.stop();
		this.stopMic();
		this.#stopWaking();
		this.ctx.removeEventListener("statechange", this.#onState);
		setAudioSession("auto");
		void this.ctx.close().catch(() => {});
	}
}
