import { DeviceVoice, deviceVoiceSupported } from "../../../src/components/wisp/device-voice";
import { LocalEars } from "../../../src/components/wisp/local-ears";
import { LocalVoice } from "../../../src/components/wisp/local-voice";
import { MIC_SAMPLE_RATE } from "../../../src/lib/wisp/protocol";

export class Ears {
	#local = new LocalEars("moonshine");
	#stream: MediaStream | undefined;
	#ctx: AudioContext | undefined;
	#chunks: Float32Array[] = [];
	#done: ((text: string) => void) | undefined;
	#fail: ((why: string) => void) | undefined;
	listening = false;

	static get supported() {
		return typeof navigator !== "undefined" && !!navigator.mediaDevices?.getUserMedia;
	}

	async start(
		onPartial: (text: string) => void,
		onDone: (text: string) => void,
		onFail: (why: string) => void,
	) {
		this.#done = onDone;
		this.#fail = onFail;
		this.listening = true;
		onPartial("");
		const [ready, stream] = await Promise.all([
			this.#local.settled(),
			navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1 } }).catch(() => undefined),
		]);
		if (!ready || !stream || !this.listening) {
			for (const t of stream?.getTracks() ?? []) t.stop();
			this.listening = false;
			onFail(ready ? "microphone" : "unsupported");
			return;
		}
		this.#stream = stream;
		const ctx = new AudioContext({ sampleRate: MIC_SAMPLE_RATE });
		this.#ctx = ctx;
		const source = ctx.createMediaStreamSource(stream);
		const tap = ctx.createScriptProcessor(4096, 1, 1);
		this.#chunks = [];
		tap.onaudioprocess = (e) => this.#chunks.push(e.inputBuffer.getChannelData(0).slice());
		source.connect(tap);
		tap.connect(ctx.destination);
	}

	async stop() {
		if (!this.listening) return;
		this.listening = false;
		for (const t of this.#stream?.getTracks() ?? []) t.stop();
		this.#stream = undefined;
		await this.#ctx?.close().catch(() => undefined);
		this.#ctx = undefined;
		const length = this.#chunks.reduce((n, c) => n + c.length, 0);
		if (!length) return;
		const samples = new Float32Array(length);
		let at = 0;
		for (const c of this.#chunks) {
			samples.set(c, at);
			at += c.length;
		}
		this.#chunks = [];
		const text = await this.#local.hear(samples);
		if (text === null) this.#fail?.("unheard");
		else this.#done?.(text);
	}
}

export class Mouth {
	#on = false;
	#local = new LocalVoice("alba");
	#device: DeviceVoice | undefined;
	#ctx: AudioContext | undefined;
	#playAt = 0;
	#sources = new Set<AudioBufferSourceNode>();

	static get supported() {
		return deviceVoiceSupported() || typeof AudioContext !== "undefined";
	}

	get on() {
		return this.#on;
	}

	set on(value: boolean) {
		this.#on = value;
		if (value) void this.#local.prepare();
	}

	#play(audio: Float32Array, rate: number) {
		this.#ctx ??= new AudioContext();
		const ctx = this.#ctx;
		const buffer = ctx.createBuffer(1, audio.length, rate);
		buffer.copyToChannel(new Float32Array(audio), 0);
		const node = ctx.createBufferSource();
		node.buffer = buffer;
		node.connect(ctx.destination);
		this.#playAt = Math.max(this.#playAt, ctx.currentTime + 0.05);
		node.start(this.#playAt);
		this.#playAt += buffer.duration;
		this.#sources.add(node);
		node.onended = () => this.#sources.delete(node);
	}

	say(text: string): number {
		const estimate = Math.max(1.6, text.length * 0.062);
		if (!this.#on) return estimate;
		const plain = text.replaceAll(/[“”]/gu, "");
		this.stop();
		if (this.#local.ready) {
			void this.#local.speak(plain, (audio, rate) => this.#play(audio, rate));
			return estimate * 1.1;
		}
		if (!deviceVoiceSupported()) return estimate;
		this.#device ??= new DeviceVoice();
		void this.#device.speak(plain, () => undefined);
		return estimate * 1.1;
	}

	stop() {
		this.#local.stop();
		this.#device?.stop();
		for (const s of this.#sources) s.stop();
		this.#sources.clear();
		this.#playAt = 0;
	}
}
