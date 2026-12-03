import { planBabble, type Onset, type Syllable } from "../../lib/wisp/babble";
import type { WispMood } from "../../lib/wisp/protocol";
import type { FreeVoice } from "./device-voice";

/**
 * Wisp's creature voice: tiny sung syllables synthesised in the page, so it
 * costs nothing, starts instantly, sounds the same in every browser, and
 * keeps going when the day's AI allowance is spent. The caption carries the
 * words. See `src/lib/wisp/babble.ts` for how a sentence becomes syllables.
 *
 * Per syllable: a sawtooth (rich in harmonics) with a gentle glide and a
 * faint FM shimmer for a small-robot sparkle → two vowel formants plus a
 * little body → a soft envelope. Consonants are short filtered noise (a hiss,
 * a click, a breath) or a hum. Everything runs through one analyser, so the
 * mouth and aurora follow the real output and the echo gate knows its level.
 */

const PEAK = 0.2;

/**
 * `robot`: bright sawtooth with an FM shimmer, a little companion robot.
 * `soft`: rounder triangle with a touch of vibrato, a cooing creature.
 */
export type CreatureTimbre = "robot" | "soft";

export class CreatureVoice implements FreeVoice {
	#ctx: BaseAudioContext;
	#out: GainNode;
	#analyser: AnalyserNode;
	#samples: Float32Array<ArrayBuffer>;
	#noise: AudioBuffer;
	#nodes: AudioScheduledSourceNode[] = [];
	#timers: ReturnType<typeof setTimeout>[] = [];
	#settle: ((ok: boolean) => void) | undefined;
	#speaking = false;
	#timbre: CreatureTimbre;

	constructor(ctx: BaseAudioContext, destination: AudioNode, timbre: CreatureTimbre = "robot") {
		this.#ctx = ctx;
		this.#timbre = timbre;
		this.#out = ctx.createGain();
		const tone = new BiquadFilterNode(ctx, { type: "lowpass", frequency: 5200, Q: 0.5 });
		this.#analyser = ctx.createAnalyser();
		this.#analyser.fftSize = 512;
		this.#samples = new Float32Array(this.#analyser.fftSize);
		this.#out.connect(tone).connect(this.#analyser).connect(destination);
		const length = Math.floor(ctx.sampleRate * 0.25);
		this.#noise = ctx.createBuffer(1, length, ctx.sampleRate);
		const data = this.#noise.getChannelData(0);
		for (let i = 0; i < length; i++) data[i] = Math.random() * 2 - 1;
	}

	get speaking(): boolean {
		return this.#speaking;
	}

	get timbre(): CreatureTimbre {
		return this.#timbre;
	}

	level(): number {
		if (!this.#speaking) return 0;
		return Math.min(1, this.#rms() * 5);
	}

	levelDb(): number {
		const rms = this.#rms();
		return rms > 1e-6 ? 20 * Math.log10(rms) : -120;
	}

	#rms(): number {
		this.#analyser.getFloatTimeDomainData(this.#samples);
		let sum = 0;
		for (const s of this.#samples) sum += s * s;
		return Math.sqrt(sum / this.#samples.length);
	}

	speak(text: string, onStart: () => void, mood?: WispMood): Promise<boolean> {
		this.stop();
		const plan = planBabble(text, mood);
		if (!plan.syllables.length || this.#ctx.state === "closed") return Promise.resolve(false);
		return new Promise<boolean>((resolve) => {
			this.#settle = resolve;
			this.#speaking = true;
			const start = this.#ctx.currentTime + 0.04;
			for (const syllable of plan.syllables) this.#sing(start, syllable);
			this.#timers.push(setTimeout(onStart, 40));
			this.#timers.push(setTimeout(() => this.#finish(true), (plan.duration + 0.12) * 1000));
		});
	}

	#finish(ok: boolean) {
		for (const timer of this.#timers) clearTimeout(timer);
		this.#timers = [];
		this.#nodes = [];
		this.#speaking = false;
		const settle = this.#settle;
		this.#settle = undefined;
		settle?.(ok);
	}

	stop() {
		const now = this.#ctx.currentTime;
		for (const node of this.#nodes) {
			try {
				node.stop(now);
			} catch {
				// Already stopped.
			}
		}
		if (this.#speaking) this.#finish(false);
	}

	#sing(start: number, s: Syllable) {
		const ctx = this.#ctx;
		const t = start + s.at;
		const end = t + s.duration;

		const soft = this.#timbre === "soft";
		const voice = new OscillatorNode(ctx, {
			type: soft ? "triangle" : "sawtooth",
			frequency: s.pitch,
		});
		voice.frequency.setValueAtTime(s.pitch * (soft ? 0.9 : 0.94), t);
		voice.frequency.exponentialRampToValueAtTime(s.pitch * 1.03, t + s.duration * 0.35);
		voice.frequency.exponentialRampToValueAtTime(s.pitchEnd, end);
		// Robot: a faint FM shimmer, the small-robot sparkle. Soft: a quick, shallow vibrato.
		const shimmer = new OscillatorNode(ctx, {
			type: "sine",
			frequency: soft ? 9 : s.pitch * 2.01,
		});
		const shimmerDepth = new GainNode(ctx, { gain: s.pitch * (soft ? 0.025 : 0.12) });
		shimmer.connect(shimmerDepth).connect(voice.frequency);

		const [f1, f2] = s.formants;
		const first = new BiquadFilterNode(ctx, { type: "bandpass", frequency: f1, Q: 5 });
		const second = new BiquadFilterNode(ctx, { type: "bandpass", frequency: f2, Q: 7 });
		const body = new BiquadFilterNode(ctx, { type: "lowpass", frequency: s.pitch * 2.2 });
		const secondLevel = new GainNode(ctx, { gain: soft ? 0.45 : 0.6 });
		const bodyLevel = new GainNode(ctx, { gain: soft ? 0.9 : 0.35 });
		const envelope = new GainNode(ctx, { gain: 0 });
		voice.connect(first).connect(envelope);
		voice.connect(second).connect(secondLevel).connect(envelope);
		voice.connect(body).connect(bodyLevel).connect(envelope);
		envelope.connect(this.#out);

		// The soft timbre carries more body, so it sits lower to match the robot's loudness.
		const peak = PEAK * s.level * (soft ? 0.6 : 1);
		const attack = Math.min(0.014, s.duration * 0.25);
		envelope.gain.setValueAtTime(0, t);
		envelope.gain.linearRampToValueAtTime(peak, t + attack);
		envelope.gain.setValueAtTime(peak * 0.85, t + s.duration * 0.6);
		envelope.gain.linearRampToValueAtTime(0, end);

		voice.start(t);
		shimmer.start(t);
		voice.stop(end + 0.02);
		shimmer.stop(end + 0.02);
		this.#nodes.push(voice, shimmer);
		this.#consonant(t, s.onset);
	}

	#consonant(t: number, onset: Onset) {
		if (onset === "none" || onset === "hum") return;
		const ctx = this.#ctx;
		const shape = {
			hiss: { frequency: 6500, Q: 1.2, duration: 0.03, level: 0.05 },
			click: { frequency: 3200, Q: 2, duration: 0.008, level: 0.09 },
			breath: { frequency: 1800, Q: 0.7, duration: 0.025, level: 0.035 },
		}[onset];
		const noise = new AudioBufferSourceNode(ctx, {
			buffer: this.#noise,
			playbackRate: 0.9 + Math.random() * 0.2,
		});
		const filter = new BiquadFilterNode(ctx, {
			type: "bandpass",
			frequency: shape.frequency,
			Q: shape.Q,
		});
		const gain = new GainNode(ctx, { gain: 0 });
		const from = Math.max(0, t - shape.duration * 0.6);
		gain.gain.setValueAtTime(0, from);
		gain.gain.linearRampToValueAtTime(shape.level, from + 0.003);
		gain.gain.linearRampToValueAtTime(0, from + shape.duration);
		noise.connect(filter).connect(gain).connect(this.#out);
		noise.start(from, Math.random() * 0.2);
		noise.stop(from + shape.duration + 0.01);
		this.#nodes.push(noise);
	}
}
