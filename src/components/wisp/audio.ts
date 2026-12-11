import { SPEECH_SAMPLE_RATE } from "../../lib/wisp/protocol";
import type { WispVoiceCharacter } from "../../lib/wisp/settings";
import type * as Sounds from "./sounds";
import type { PlayOptions, SoundKind } from "./sounds";
import { SpeechPlayer, type SpeechTrack } from "./speech-player";
import { VoiceChain } from "./voice-chain";
import { speechMouth, type MouthShape } from "./mouth";

export const VOICE_RATE = 1.12;
const DUCKED_GAIN = 0.3;
const WAKE_EVENTS = ["pointerdown", "pointerup", "touchend", "keydown", "click"] as const;

export type ChirpKind = SoundKind;

export class CaptureError extends Error {
	constructor(cause: unknown) {
		super("Wisp's microphone capture could not start", { cause });
		this.name = "CaptureError";
	}
}

function setAudioSession(type: "auto" | "playback" | "play-and-record") {
	if (typeof navigator === "undefined") return;
	const session = (navigator as Navigator & { audioSession?: { type: string } }).audioSession;
	if (!session) return;
	try {
		if (session.type !== type) session.type = type;
	} catch {
		void 0;
	}
}

let soundsModule: Promise<typeof Sounds | null> | undefined;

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
			void 0;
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
	#duck: GainNode;
	#hush: GainNode;
	readonly player: SpeechPlayer;
	sounds: Sounds.WispSounds | undefined;
	readonly soundsReady: Promise<unknown>;
	#volume = 50;
	#voice: VoiceChain;
	#analyser: AnalyserNode;
	#samples: Float32Array<ArrayBuffer>;
	#speech: AnalyserNode;
	#speechTime: Float32Array<ArrayBuffer>;
	#speechFreq: Float32Array<ArrayBuffer>;
	#mute: GainNode;
	#carry = new WeakMap<SpeechTrack, number>();
	#stream: MediaStream | undefined;
	#source: MediaStreamAudioSourceNode | undefined;
	#capture: AudioWorkletNode | undefined;
	#sink: GainNode | undefined;
	#starting: Promise<void> | undefined;
	#workletLoaded = false;
	#disposed = false;
	#running = false;
	#waking = false;

	onFrame?: (mic: Float32Array, output: Float32Array | undefined) => void;
	onRunningChange?: (running: boolean) => void;
	onMicEnded?: () => void;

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

		setAudioSession("playback");
		const unlock = new Audio("/wisp-silence.mp3");
		void unlock.play().catch(() => {});
	}

	get running(): boolean {
		return this.#running;
	}

	#onState = () => {
		const state: string = this.ctx.state;
		const running = state === "running";
		if (running || state === "closed" || this.#disposed) this.#stopWaking();
		else this.#wakeLater();
		if (running === this.#running) return;
		this.#running = running;
		this.onRunningChange?.(running);
	};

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

	setVolume(percent: number) {
		this.#volume = percent;
		this.sounds?.setVolume(percent);
	}

	setVoice(character: WispVoiceCharacter, rate: number) {
		this.#voice.setCharacter(character);
		this.player.rate = rate;
	}

	setHush(level: number) {
		const gain = this.#hush.gain;
		const now = this.ctx.currentTime;
		gain.cancelScheduledValues(now);
		gain.setTargetAtTime(Math.min(1, Math.max(0.35, level)), now, 0.25);
	}

	resume(): Promise<void> {
		return this.ctx.state === "running" ? Promise.resolve() : this.ctx.resume();
	}

	level(): number {
		this.#analyser.getFloatTimeDomainData(this.#samples);
		let sum = 0;
		for (const s of this.#samples) sum += s * s;
		return Math.sqrt(sum / this.#samples.length);
	}

	mouth(): MouthShape {
		this.#speech.getFloatTimeDomainData(this.#speechTime);
		this.#speech.getFloatFrequencyData(this.#speechFreq);
		return speechMouth(this.#speechTime, this.#speechFreq, this.ctx.sampleRate);
	}

	setMuted(muted: boolean) {
		const gain = this.#mute.gain;
		const now = this.ctx.currentTime;
		gain.cancelScheduledValues(now);
		gain.setTargetAtTime(muted ? 0 : 1, now, 0.03);
	}

	levelDb(): number {
		const rms = this.level();
		return rms > 1e-6 ? 20 * Math.log10(rms) : -120;
	}

	get speaking(): boolean {
		return this.player.speaking;
	}

	pushPcm(track: SpeechTrack, pcm: Uint8Array) {
		if (this.#disposed) return;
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

	pushSamples(track: SpeechTrack, samples: Float32Array, sampleRate: number) {
		if (this.#disposed || !samples.length) return;
		const buffer = this.ctx.createBuffer(1, samples.length, sampleRate);
		buffer.getChannelData(0).set(samples);
		track.push(buffer);
	}

	duck(on: boolean) {
		const gain = this.#duck.gain;
		const now = this.ctx.currentTime;
		gain.cancelScheduledValues(now);
		gain.setTargetAtTime(on ? DUCKED_GAIN : 1, now, on ? 0.04 : 0.12);
	}

	stop() {
		this.player.stop();
		this.#duck.gain.cancelScheduledValues(this.ctx.currentTime);
		this.#duck.gain.setValueAtTime(1, this.ctx.currentTime);
	}

	get micActive(): boolean {
		return !!this.#stream;
	}

	startMic(): Promise<void> {
		if (this.#stream) return Promise.resolve();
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
			this.stopMic();
			release();
			throw new CaptureError(error);
		}
	}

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
		this.#sink = this.ctx.createGain();
		this.#sink.gain.value = 0;
		this.#source.connect(this.#capture, 0, 0).connect(this.#sink).connect(this.ctx.destination);
		this.#mute.connect(this.#capture, 0, 1);
		for (const track of stream.getAudioTracks()) {
			track.addEventListener("ended", () => {
				if (this.#stream !== stream) return;
				this.stopMic();
				this.onMicEnded?.();
			});
		}
	}

	stopMic() {
		for (const track of this.#stream?.getTracks() ?? []) track.stop();
		const capture = this.#capture;
		if (capture) {
			capture.port.onmessage = null;
			try {
				this.#mute.disconnect(capture);
			} catch {
				void 0;
			}
			capture.disconnect();
		}
		this.#source?.disconnect();
		this.#sink?.disconnect();
		this.#stream = undefined;
		this.#source = undefined;
		this.#capture = undefined;
		this.#sink = undefined;
		if (!this.#starting) setAudioSession("playback");
	}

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
