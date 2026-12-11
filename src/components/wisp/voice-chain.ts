import type { WispVoiceCharacter } from "../../lib/wisp/settings";

export const CREATURE_RATE_LIFT = 0.12;
export const MAX_VOICE_RATE = 1.3;

export function voiceRateFor(character: WispVoiceCharacter, pitch: number): number {
	const rate = character === "creature" ? pitch + CREATURE_RATE_LIFT : pitch;
	return Math.min(MAX_VOICE_RATE, Math.max(1, rate));
}

const SHAPES = {
	natural: { lowFreq: 260, lowGain: -4, presenceFreq: 3400, presenceGain: 2.5, chorus: 0 },
	creature: { lowFreq: 300, lowGain: -7, presenceFreq: 2900, presenceGain: 3.5, chorus: 0.35 },
} as const satisfies Record<WispVoiceCharacter, unknown>;

export class VoiceChain {
	readonly input: GainNode;
	#ctx: BaseAudioContext;
	#low: BiquadFilterNode;
	#presence: BiquadFilterNode;
	#dry: GainNode;
	#wet: GainNode;
	#lfo: OscillatorNode;

	constructor(ctx: BaseAudioContext, destination: AudioNode, character: WispVoiceCharacter) {
		this.#ctx = ctx;
		this.input = ctx.createGain();
		this.#low = new BiquadFilterNode(ctx, { type: "lowshelf" });
		this.#presence = new BiquadFilterNode(ctx, { type: "peaking", Q: 0.9 });
		const air = new BiquadFilterNode(ctx, { type: "highshelf", frequency: 7500, gain: 2 });
		this.#dry = ctx.createGain();
		this.#wet = ctx.createGain();
		const chorus = new DelayNode(ctx, { delayTime: 0.012, maxDelayTime: 0.05 });
		this.#lfo = new OscillatorNode(ctx, { type: "sine", frequency: 1.6 });
		const depth = new GainNode(ctx, { gain: 0.0022 });
		this.#lfo.connect(depth).connect(chorus.delayTime);
		const glue = new DynamicsCompressorNode(ctx, {
			threshold: -20,
			knee: 12,
			ratio: 2.5,
			attack: 0.004,
			release: 0.18,
		});
		this.input.connect(this.#low).connect(this.#presence).connect(air);
		air.connect(this.#dry).connect(glue);
		air.connect(chorus).connect(this.#wet).connect(glue);
		glue.connect(destination);
		this.#lfo.start();
		this.setCharacter(character, true);
	}

	setCharacter(character: WispVoiceCharacter, immediate = false) {
		const shape = SHAPES[character];
		const now = this.#ctx.currentTime;
		const set = (param: AudioParam, value: number) => {
			if (immediate) param.value = value;
			else param.setTargetAtTime(value, now, 0.015);
		};
		set(this.#low.frequency, shape.lowFreq);
		set(this.#low.gain, shape.lowGain);
		set(this.#presence.frequency, shape.presenceFreq);
		set(this.#presence.gain, shape.presenceGain);
		set(this.#wet.gain, shape.chorus);
		set(this.#dry.gain, 1 - shape.chorus * 0.4);
	}

	dispose() {
		try {
			this.#lfo.stop();
		} catch {
			void 0;
		}
		this.input.disconnect();
	}
}
