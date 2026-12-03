import type { WispMood } from "../../lib/wisp/protocol";
import { pitchForMood, SoundGate, type SoundKind } from "../../lib/wisp/sound-gate";

export type { SoundKind } from "../../lib/wisp/sound-gate";

/**
 * Wisp's non-verbal voice: tiny synthesised sounds, never recordings, so every
 * one is slightly different (pitch and timing are jittered) and the whole
 * palette weighs nothing. The rules for when a sound may play live in
 * `SoundGate` (pure and tested); this class only makes the sound.
 *
 * Character: small, soft, rounded. Sine and triangle voices with a touch of
 * vibrato, a low-pass to take the edge off, and breath (filtered noise) only
 * where a real creature would breathe: gasps, purrs, landings.
 */

interface Note {
	/** Start, seconds from now. */
	at: number;
	from: number;
	to: number;
	/** Arc through this pitch at the midpoint (coos, whees). */
	peak?: number;
	dur: number;
	shape?: OscillatorType;
	/** Vibrato depth as a fraction of pitch. */
	vibrato?: number;
	gain?: number;
}

interface Breath {
	at: number;
	dur: number;
	/** Band-pass centre. */
	freq: number;
	gain: number;
}

interface Recipe {
	notes: Note[];
	breath?: Breath[];
	/** Low-pass cutoff; lower is softer. */
	tone?: number;
}

const random = Math.random;
const jitter = (amount: number) => 1 + (random() * 2 - 1) * amount;

/** The palette. Values are starting points; `play` jitters every one. */
function recipe(kind: Exclude<SoundKind, "purr">): Recipe {
	switch (kind) {
		case "chirp": {
			const notes: Note[] = [{ at: 0, from: 1500, to: 2250, dur: 0.07 }];
			if (random() < 0.5) notes.push({ at: 0.095, from: 1900, to: 2500, dur: 0.05, gain: 0.7 });
			return { notes, tone: 5200 };
		}
		case "coo":
			return {
				notes: [{ at: 0, from: 720, peak: 1010, to: 820, dur: 0.34, vibrato: 0.025 }],
				tone: 2200,
			};
		case "boop":
			return { notes: [{ at: 0, from: 940, to: 470, dur: 0.09 }], tone: 3000 };
		case "squeak":
			return {
				notes: [
					{ at: 0, from: 1700, to: 2900, dur: 0.075 },
					{ at: 0.085, from: 2500, to: 3100, dur: 0.05, gain: 0.6 },
				],
				tone: 6000,
			};
		case "giggle": {
			const count = 3 + Math.floor(random() * 3);
			const notes: Note[] = [];
			let pitch = 1380;
			for (let i = 0; i < count; i++) {
				notes.push({
					at: i * 0.078 * jitter(0.12),
					from: pitch,
					to: pitch * 0.9,
					dur: 0.05,
					vibrato: 0.03,
					gain: 1 - i * 0.12,
				});
				pitch *= 0.93;
			}
			return { notes, tone: 4200 };
		}
		case "whee":
			return {
				notes: [{ at: 0, from: 620, peak: 1750, to: 900, dur: 0.7, vibrato: 0.03 }],
				breath: [{ at: 0, dur: 0.25, freq: 3200, gain: 0.25 }],
				tone: 4200,
			};
		case "oof":
			return {
				notes: [{ at: 0, from: 430, to: 250, dur: 0.12, shape: "triangle" }],
				breath: [{ at: 0, dur: 0.07, freq: 700, gain: 0.5 }],
				tone: 1600,
			};
		case "gasp":
			return {
				notes: [{ at: 0.04, from: 880, to: 1500, dur: 0.1 }],
				breath: [{ at: 0, dur: 0.13, freq: 2600, gain: 0.55 }],
				tone: 4500,
			};
		case "sad":
			return {
				notes: [{ at: 0, from: 620, to: 410, dur: 0.38, vibrato: 0.02 }],
				tone: 1500,
			};
		case "hello":
			return {
				notes: [
					{ at: 0, from: 660, to: 990, dur: 0.08 },
					{ at: 0.12, from: 880, to: 1320, dur: 0.11 },
				],
				tone: 4200,
			};
		case "hmm":
			return { notes: [{ at: 0, from: 520, to: 690, dur: 0.32, vibrato: 0.015 }], tone: 1400 };
		case "yawn":
			return {
				notes: [{ at: 0, from: 640, peak: 700, to: 300, dur: 0.85, vibrato: 0.02 }],
				breath: [{ at: 0.1, dur: 0.6, freq: 900, gain: 0.18 }],
				tone: 1400,
			};
		case "listen":
			return { notes: [{ at: 0, from: 620, to: 940, dur: 0.07 }], tone: 4200 };
		case "heard":
			return {
				notes: [
					{ at: 0, from: 760, to: 980, dur: 0.05 },
					{ at: 0.07, from: 980, to: 880, dur: 0.06 },
				],
				tone: 4200,
			};
		case "pop":
			return { notes: [{ at: 0, from: 420, to: 1180, dur: 0.03 }], tone: 4200 };
		case "oops":
			return { notes: [{ at: 0, from: 520, to: 340, dur: 0.22 }], tone: 2400 };
		case "happy":
			return {
				notes: [
					{ at: 0, from: 800, to: 1000, dur: 0.05 },
					{ at: 0.07, from: 1000, to: 1250, dur: 0.05 },
					{ at: 0.14, from: 1200, to: 1550, dur: 0.08 },
				],
				tone: 4500,
			};
		case "sigh":
			// A breath in, then a long, soft fall: bored, and a little theatrical.
			return {
				notes: [{ at: 0.18, from: 560, peak: 600, to: 360, dur: 0.75, vibrato: 0.012, gain: 0.55 }],
				breath: [
					{ at: 0, dur: 0.22, freq: 1400, gain: 0.12 },
					{ at: 0.2, dur: 0.8, freq: 800, gain: 0.22 },
				],
				tone: 1200,
			};
		case "ooh":
			// Curious: rises and leans on the top, like a raised eyebrow.
			return {
				notes: [{ at: 0, from: 540, peak: 820, to: 860, dur: 0.42, vibrato: 0.02, gain: 0.8 }],
				tone: 1900,
			};
		case "chirrup":
			// Glad you're back: a warm coo that turns up into a chirp.
			return {
				notes: [
					{ at: 0, from: 700, peak: 940, to: 900, dur: 0.2, vibrato: 0.02 },
					{ at: 0.22, from: 1350, to: 2000, dur: 0.06, gain: 0.75 },
				],
				tone: 4200,
			};
		case "yay": {
			// Excited: a quick climbing trill.
			const notes: Note[] = [];
			const count = 3 + Math.floor(random() * 2);
			for (let i = 0; i < count; i++) {
				const pitch = 1050 * 1.12 ** i;
				notes.push({
					at: i * 0.06,
					from: pitch,
					to: pitch * 1.14,
					dur: 0.045,
					gain: 0.7 + i * 0.1,
				});
			}
			return { notes, tone: 5000 };
		}
		case "dizzy":
			// Round and round: a wobbly glide down.
			return {
				notes: [{ at: 0, from: 1150, peak: 900, to: 560, dur: 0.62, vibrato: 0.07, gain: 0.8 }],
				tone: 2800,
			};
		case "peekaboo":
			// Popping out from the edge: a little "pa!" and a giggle note.
			return {
				notes: [
					{ at: 0, from: 520, to: 1300, dur: 0.05 },
					{ at: 0.11, from: 1500, to: 1350, dur: 0.06, vibrato: 0.03, gain: 0.6 },
				],
				breath: [{ at: 0, dur: 0.05, freq: 2200, gain: 0.3 }],
				tone: 4600,
			};
		// Expression blips: barely there, one short glide shaped like the new face.
		case "brighten":
			return { notes: [{ at: 0, from: 900, to: 1500, dur: 0.09, gain: 0.45 }], tone: 3600 };
		case "wonder":
			return {
				notes: [{ at: 0, from: 820, peak: 1180, to: 1020, dur: 0.16, vibrato: 0.02, gain: 0.4 }],
				tone: 3000,
			};
		case "droop":
			return { notes: [{ at: 0, from: 760, to: 520, dur: 0.16, gain: 0.38 }], tone: 2200 };
		case "eep":
			return { notes: [{ at: 0, from: 1600, to: 2300, dur: 0.05, gain: 0.4 }], tone: 5000 };
	}
}

export class WispSounds {
	readonly gate = new SoundGate();
	#ctx: AudioContext;
	#out: GainNode;
	#noise: AudioBuffer | undefined;
	#volume = 0.5;

	constructor(ctx: AudioContext, destination: AudioNode) {
		this.#ctx = ctx;
		this.#out = ctx.createGain();
		this.#out.connect(destination);
		this.setVolume(50);
	}

	/** 0–100 from the CMS. A gentle curve: the low end stays usable. */
	setVolume(percent: number) {
		this.#volume = Math.max(0, Math.min(100, percent)) / 100;
		this.#out.gain.value = 0.2 * this.#volume ** 1.3;
	}

	/**
	 * Plays a sound if the gate allows it now. `speaking` ducks ambient sounds
	 * under Wisp's voice. `preview` skips the gate (the CMS sound board, where
	 * the owner asked for exactly this sound). Returns whether it played.
	 */
	play(
		kind: SoundKind,
		options: { mood?: WispMood; speaking?: boolean; preview?: boolean } = {},
	): boolean {
		if (this.#ctx.state !== "running" || this.#volume <= 0) return false;
		if (!options.preview && !this.gate.allow(kind, performance.now(), !!options.speaking)) {
			return false;
		}
		const pitch = pitchForMood(options.mood) * jitter(0.06);
		if (kind === "purr") this.#purr(pitch);
		else this.#render(recipe(kind), pitch);
		return true;
	}

	#render({ notes, breath = [], tone = 4200 }: Recipe, pitch: number) {
		const ctx = this.#ctx;
		const t0 = ctx.currentTime + 0.01;
		const time = jitter(0.1);
		const lowpass = new BiquadFilterNode(ctx, { type: "lowpass", frequency: tone, Q: 0.4 });
		lowpass.connect(this.#out);
		let end = 0;
		for (const note of notes) {
			const at = t0 + note.at * time;
			const dur = note.dur * time;
			end = Math.max(end, note.at * time + dur);
			const shape = note.shape ?? "sine";
			const tone1 = new OscillatorNode(ctx, { type: shape, frequency: note.from * pitch });
			// A quiet octave overtone gives the sine a little body without buzz.
			const tone2 = new OscillatorNode(ctx, { type: "triangle", frequency: note.from * pitch * 2 });
			const overtone = new GainNode(ctx, { gain: 0.16 });
			const env = new GainNode(ctx, { gain: 0 });
			for (const osc of [tone1, tone2]) {
				const mult = osc === tone2 ? 2 : 1;
				const f = osc.frequency;
				f.setValueAtTime(note.from * pitch * mult, at);
				if (note.peak) {
					f.exponentialRampToValueAtTime(note.peak * pitch * mult, at + dur * 0.45);
					f.exponentialRampToValueAtTime(note.to * pitch * mult, at + dur);
				} else {
					f.exponentialRampToValueAtTime(note.to * pitch * mult, at + dur);
				}
			}
			let vibrato: OscillatorNode | undefined;
			if (note.vibrato) {
				vibrato = new OscillatorNode(ctx, { type: "sine", frequency: 5.5 + random() * 2 });
				const depth = new GainNode(ctx, { gain: note.from * pitch * note.vibrato });
				vibrato.connect(depth);
				depth.connect(tone1.frequency);
				vibrato.start(at);
				vibrato.stop(at + dur + 0.3);
			}
			const peakGain = note.gain ?? 1;
			env.gain.setValueAtTime(0, at);
			env.gain.linearRampToValueAtTime(peakGain, at + Math.min(0.015, dur / 3));
			env.gain.setTargetAtTime(0, at + dur * 0.6, dur * 0.3);
			tone1.connect(env);
			tone2.connect(overtone).connect(env);
			env.connect(lowpass);
			tone1.start(at);
			tone2.start(at);
			tone1.stop(at + dur + 0.3);
			tone2.stop(at + dur + 0.3);
			tone1.onended = () => {
				env.disconnect();
				overtone.disconnect();
			};
		}
		for (const puff of breath) end = Math.max(end, this.#breath(puff, t0, time, lowpass));
		setTimeout(() => lowpass.disconnect(), (end + 0.6) * 1000);
	}

	#noiseBuffer(): AudioBuffer {
		if (!this.#noise) {
			const ctx = this.#ctx;
			this.#noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
			const data = this.#noise.getChannelData(0);
			for (let i = 0; i < data.length; i++) data[i] = random() * 2 - 1;
		}
		return this.#noise;
	}

	#breath(puff: Breath, t0: number, time: number, to: AudioNode): number {
		const ctx = this.#ctx;
		const at = t0 + puff.at * time;
		const dur = puff.dur * time;
		const source = new AudioBufferSourceNode(ctx, { buffer: this.#noiseBuffer() });
		const band = new BiquadFilterNode(ctx, { type: "bandpass", frequency: puff.freq, Q: 0.9 });
		const env = new GainNode(ctx, { gain: 0 });
		env.gain.setValueAtTime(0, at);
		env.gain.linearRampToValueAtTime(puff.gain * 0.5, at + dur * 0.25);
		env.gain.linearRampToValueAtTime(0, at + dur);
		source.connect(band).connect(env).connect(to);
		source.start(at, random() * 0.5);
		source.stop(at + dur + 0.05);
		source.onended = () => env.disconnect();
		return puff.at * time + dur;
	}

	/** A contented purr: a low rumble pulsing about 24 times a second, with breath. */
	#purr(pitch: number) {
		const ctx = this.#ctx;
		const at = ctx.currentTime + 0.02;
		const dur = 1.1 * jitter(0.15);
		const out = new GainNode(ctx, { gain: 0 });
		const lowpass = new BiquadFilterNode(ctx, { type: "lowpass", frequency: 420, Q: 0.8 });
		out.connect(lowpass).connect(this.#out);
		out.gain.setValueAtTime(0, at);
		out.gain.linearRampToValueAtTime(1.6, at + 0.18);
		out.gain.setValueAtTime(1.6, at + dur - 0.35);
		out.gain.linearRampToValueAtTime(0, at + dur);

		const pulse = new GainNode(ctx, { gain: 0.5 });
		const lfo = new OscillatorNode(ctx, { type: "sine", frequency: 23 * jitter(0.08) });
		const lfoDepth = new GainNode(ctx, { gain: 0.5 });
		lfo.connect(lfoDepth).connect(pulse.gain);

		const body = new OscillatorNode(ctx, { type: "sawtooth", frequency: 64 * pitch });
		body.frequency.linearRampToValueAtTime(58 * pitch, at + dur);
		body.connect(pulse);
		const noise = new AudioBufferSourceNode(ctx, { buffer: this.#noiseBuffer(), loop: true });
		const air = new GainNode(ctx, { gain: 0.35 });
		noise.connect(air).connect(pulse);
		pulse.connect(out);

		for (const node of [lfo, body]) {
			node.start(at);
			node.stop(at + dur + 0.05);
		}
		noise.start(at, random() * 0.5);
		noise.stop(at + dur + 0.05);
		body.onended = () => {
			pulse.disconnect();
			air.disconnect();
			lfoDepth.disconnect();
			setTimeout(() => {
				out.disconnect();
				lowpass.disconnect();
			}, 100);
		};
	}
}
