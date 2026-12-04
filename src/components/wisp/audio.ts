import { SPEECH_SAMPLE_RATE, type WispMood } from "../../lib/wisp/protocol";
import type { WispVoiceCharacter } from "../../lib/wisp/settings";
import type * as Sounds from "./sounds";
import type { SoundKind } from "./sounds";
import { VoiceChain } from "./voice-chain";

/**
 * Wisp's sound: one AudioContext, created inside the visitor's gesture, that
 * plays streamed speech, synthesises chirps, and captures the microphone.
 *
 * Speech arrives as raw 24 kHz PCM chunks while it is still being generated.
 * Each chunk is scheduled back to back on the audio clock, so playback starts
 * on the first chunk with no decoding wait. Voice: playbackRate (pitch and
 * formants rise together, like a smaller vocal tract) → the character's
 * shaping (`voice-chain.ts`: natural or tiny creature) → analyser (mouth and
 * aurora react to the real output level).
 */

/** Default studio-voice playback rate; the CMS can set 1–1.25 (`voice.pitch`). */
export const VOICE_RATE = 1.12;
/** Audio buffered before a sentence starts, so network jitter doesn't cause gaps. */
const START_BUFFER_S = 0.12;
const REFILL_BUFFER_S = 0.06;
/** Wisp's voice while the visitor may be starting to talk over it: lower, not stopped. */
const DUCKED_GAIN = 0.3;

export type ChirpKind = SoundKind;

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
	sounds: Sounds.WispSounds | undefined;
	/** Resolves once the sound palette is loaded (or failed to load). */
	readonly soundsReady: Promise<unknown>;
	#volume = 50;
	#voice: VoiceChain;
	/** Studio-voice playback rate: pitch and formants rise together, like a smaller vocal tract. */
	voiceRate = VOICE_RATE;
	#master: GainNode;
	#analyser: AnalyserNode;
	#samples: Float32Array<ArrayBuffer>;
	#sources = new Set<AudioBufferSourceNode>();
	#nextTime = 0;
	#started = new Set<string>();
	#timers = new Set<ReturnType<typeof setTimeout>>();
	#carry = new Map<string, number>();
	#generation = 0;
	#stream: MediaStream | undefined;
	#source: MediaStreamAudioSourceNode | undefined;
	#capture: AudioWorkletNode | undefined;
	#sink: GainNode | undefined;
	#workletLoaded = false;
	#disposed = false;

	/** A sentence's first audio is about to be heard. */
	onSentence?: (turn: number, index: number) => void;
	/** Everything scheduled has finished playing. */
	onIdle?: () => void;
	/**
	 * 20 ms of microphone audio at 16 kHz, with what Wisp played in the same
	 * 20 ms on the same clock (missing from a worklet cached before it sent both).
	 */
	onFrame?: (mic: Float32Array, output: Float32Array | undefined) => void;

	/** Must run inside a user gesture so the context starts unlocked. */
	constructor() {
		const Context = (window.AudioContext ??
			(window as unknown as { webkitAudioContext: AudioContextConstructor })
				.webkitAudioContext) as AudioContextConstructor;
		this.ctx = new Context({ latencyHint: "interactive" });
		const ctx = this.ctx;

		const master = ctx.createGain();
		this.#master = master;
		this.#analyser = ctx.createAnalyser();
		this.#analyser.fftSize = 512;
		this.#samples = new Float32Array(this.#analyser.fftSize);
		master.connect(this.#analyser).connect(ctx.destination);

		this.#duck = ctx.createGain();
		this.#duck.connect(master);
		this.#voice = new VoiceChain(ctx, this.#duck, "natural");
		this.#voiceIn = this.#voice.input;

		this.soundsReady = prefetchSounds().then((sounds) => {
			if (!sounds || this.#disposed) return;
			this.sounds = new sounds.WispSounds(ctx, master);
			this.sounds.setVolume(this.#volume);
		});
		void ctx.resume().catch(() => {});

		// iOS: playing a media element inside the gesture moves the page into the
		// "playback" audio session, so Web Audio is heard even with the ring switch off.
		const unlock = new Audio("/wisp-silence.mp3");
		void unlock.play().catch(() => {});
	}

	/** Sound effects volume, 0–100 (from the CMS). */
	setVolume(percent: number) {
		this.#volume = percent;
		this.sounds?.setVolume(percent);
	}

	/** The studio voice's character and playback rate (from the CMS). */
	setVoice(character: WispVoiceCharacter, rate: number) {
		this.#voice.setCharacter(character);
		this.voiceRate = rate;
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

	/** Output level in dBFS, for the echo gate. */
	levelDb(): number {
		const rms = this.level();
		return rms > 1e-6 ? 20 * Math.log10(rms) : -120;
	}

	/** True while speech is scheduled or playing. */
	get speaking(): boolean {
		return this.#sources.size > 0;
	}

	/** Schedules one streamed chunk of 24 kHz PCM16 speech right after what is already queued. */
	push(turn: number, index: number, pcm: Uint8Array) {
		if (this.#disposed) return;
		const key = `${turn}:${index}`;
		// Chunks can split a sample in two; carry the odd byte over.
		let bytes = pcm;
		const carried = this.#carry.get(key);
		if (carried !== undefined) {
			bytes = new Uint8Array(pcm.length + 1);
			bytes[0] = carried;
			bytes.set(pcm, 1);
			this.#carry.delete(key);
		}
		if (bytes.length % 2) {
			this.#carry.set(key, bytes[bytes.length - 1]!);
			bytes = bytes.subarray(0, bytes.length - 1);
		}
		const count = bytes.length / 2;
		if (!count) return;
		const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
		const buffer = this.ctx.createBuffer(1, count, SPEECH_SAMPLE_RATE);
		const channel = buffer.getChannelData(0);
		for (let i = 0; i < count; i++) channel[i] = view.getInt16(i * 2, true) / 32768;
		this.#schedule(turn, key, index, buffer);
	}

	/**
	 * Schedules one chunk of float speech (the on-device voice) exactly like a
	 * studio chunk: same queue, character, playback rate, and analyser.
	 */
	pushSamples(turn: number, index: number, samples: Float32Array, sampleRate: number) {
		if (this.#disposed || !samples.length) return;
		const buffer = this.ctx.createBuffer(1, samples.length, sampleRate);
		buffer.getChannelData(0).set(samples);
		this.#schedule(turn, `${turn}:${index}`, index, buffer);
	}

	#schedule(turn: number, key: string, index: number, buffer: AudioBuffer) {
		const source = this.ctx.createBufferSource();
		source.buffer = buffer;
		source.playbackRate.value = this.voiceRate;
		source.connect(this.#voiceIn);

		const now = this.ctx.currentTime;
		const first = !this.#started.has(key);
		if (this.#nextTime < now + 0.02) {
			this.#nextTime = now + (first ? START_BUFFER_S : REFILL_BUFFER_S);
		}
		if (first) {
			this.#started.add(key);
			const generation = this.#generation;
			const timer = setTimeout(
				() => {
					this.#timers.delete(timer);
					if (generation === this.#generation) this.onSentence?.(turn, index);
				},
				Math.max(0, (this.#nextTime - now) * 1000),
			);
			this.#timers.add(timer);
		}
		source.start(this.#nextTime);
		this.#nextTime += buffer.duration / this.voiceRate;
		this.#sources.add(source);
		source.onended = () => {
			source.disconnect();
			if (!this.#sources.delete(source)) return;
			if (!this.#sources.size) {
				this.duck(false);
				this.onIdle?.();
			}
		};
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

	/** Seconds of speech still queued to play. */
	get queuedSeconds(): number {
		return Math.max(0, this.#nextTime - this.ctx.currentTime);
	}

	/**
	 * Stops speech now and drops everything queued (barge-in, close, new turn).
	 * Does not call `onIdle`: the caller decides what happens next.
	 */
	stop() {
		this.#generation++;
		for (const timer of this.#timers) clearTimeout(timer);
		this.#timers.clear();
		const sources = [...this.#sources];
		this.#sources.clear();
		for (const source of sources) {
			source.onended = null;
			try {
				source.stop();
			} catch {
				// Not started yet.
			}
			source.disconnect();
		}
		this.#started.clear();
		this.#carry.clear();
		this.#nextTime = 0;
		this.#duck.gain.cancelScheduledValues(this.ctx.currentTime);
		this.#duck.gain.setValueAtTime(1, this.ctx.currentTime);
	}

	get micActive(): boolean {
		return !!this.#stream;
	}

	/** Opens the microphone. Rejects when permission is denied or no device exists. */
	async startMic(): Promise<void> {
		if (this.#stream) return;
		const stream = await navigator.mediaDevices.getUserMedia({
			audio: {
				echoCancellation: true,
				noiseSuppression: true,
				// A steady gain, so the visitor's voice and Wisp's echo keep the levels the
				// detector learned (automatic gain lifts the room and the echo in every pause).
				autoGainControl: false,
				channelCount: 1,
			},
		});
		if (this.#disposed) {
			for (const track of stream.getTracks()) track.stop();
			return;
		}
		await this.resume().catch(() => {});
		if (!this.#workletLoaded) {
			await this.ctx.audioWorklet.addModule("/wisp-capture.worklet.js");
			this.#workletLoaded = true;
		}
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
		// Everything Wisp plays (voice and chirps), so it can recognise its own echo.
		this.#master.connect(this.#capture, 0, 1);
		for (const track of stream.getAudioTracks()) {
			track.addEventListener("ended", () => this.stopMic());
		}
	}

	/** Releases the microphone so the browser's recording indicator turns off. */
	stopMic() {
		if (this.#capture) this.#capture.port.onmessage = null;
		this.#source?.disconnect();
		if (this.#capture) this.#master.disconnect(this.#capture);
		this.#capture?.disconnect();
		this.#sink?.disconnect();
		for (const track of this.#stream?.getTracks() ?? []) track.stop();
		this.#stream = undefined;
		this.#source = undefined;
		this.#capture = undefined;
		this.#sink = undefined;
	}

	/** Wisp's non-verbal voice (see sounds.ts). Returns whether it played. */
	chirp(kind: ChirpKind, options?: { mood?: WispMood; speaking?: boolean }): boolean {
		return this.sounds?.play(kind, options) ?? false;
	}

	dispose() {
		this.#disposed = true;
		this.stop();
		this.stopMic();
		void this.ctx.close().catch(() => {});
	}
}
