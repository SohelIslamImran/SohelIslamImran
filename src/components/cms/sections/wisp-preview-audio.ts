import { WISP_SETTING_RANGES, type WispVoiceCharacter } from "../../../lib/wisp/settings";
import type { SoundKind } from "../../../lib/wisp/sound-gate";
import type { VoiceChain, voiceRateFor } from "../../wisp/voice-chain";
import type { WispSounds } from "../../wisp/sounds";

export type PreviewState = "idle" | "loading" | "playing" | "failed";

const R = WISP_SETTING_RANGES;
const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

export class VoiceSamplePlayer {
	#url: string;
	#onState: (state: PreviewState) => void;
	#live:
		| { ctx: AudioContext; sample: AudioBuffer; chain: VoiceChain; rateFor: typeof voiceRateFor }
		| undefined;
	#source: AudioBufferSourceNode | undefined;
	#disposed = false;

	constructor(url: string, onState: (state: PreviewState) => void) {
		this.#url = url;
		this.#onState = onState;
	}

	async toggle(character: WispVoiceCharacter, pitch: number) {
		if (this.#source) {
			this.#source.stop();
			return;
		}
		try {
			const live = this.#live ?? (await this.#load(character));
			if (this.#disposed) return;
			await live.ctx.resume().catch(() => {});
			live.chain.setCharacter(character, true);
			const source = new AudioBufferSourceNode(live.ctx, {
				buffer: live.sample,
				playbackRate: live.rateFor(character, clamp(pitch, R.pitch.min, R.pitch.max)),
			});
			source.connect(live.chain.input);
			source.onended = () => {
				if (this.#source === source) this.#source = undefined;
				this.#onState("idle");
			};
			this.#source = source;
			this.#onState("playing");
			source.start();
		} catch {
			this.#onState("failed");
		}
	}

	async #load(character: WispVoiceCharacter) {
		this.#onState("loading");
		const ctx = new AudioContext({ latencyHint: "interactive" });
		const [{ VoiceChain, voiceRateFor }, bytes] = await Promise.all([
			import("../../wisp/voice-chain"),
			fetch(this.#url).then((response) => {
				if (!response.ok) throw new Error("sample unavailable");
				return response.arrayBuffer();
			}),
		]);
		const sample = await ctx.decodeAudioData(bytes);
		this.#live = {
			ctx,
			sample,
			chain: new VoiceChain(ctx, ctx.destination, character),
			rateFor: voiceRateFor,
		};
		return this.#live;
	}

	dispose() {
		this.#disposed = true;
		this.#source?.stop();
		void this.#live?.ctx.close().catch(() => {});
	}
}

export class SoundBoardPlayer {
	#onBusy: (busy: boolean) => void;
	#audio: Promise<{ ctx: AudioContext; sounds: WispSounds }> | undefined;

	constructor(onBusy: (busy: boolean) => void) {
		this.#onBusy = onBusy;
	}

	async play(kind: SoundKind, volume: number) {
		const { ctx, sounds } = await this.#load();
		await ctx.resume().catch(() => {});
		sounds.setVolume(clamp(volume, R.volume.min, R.volume.max));
		sounds.play(kind, { preview: true });
	}

	#load() {
		if (!this.#audio) {
			this.#onBusy(true);
			const ctx = new AudioContext({ latencyHint: "interactive" });
			this.#audio = import("../../wisp/sounds").then(({ WispSounds }) => ({
				ctx,
				sounds: new WispSounds(ctx, ctx.destination),
			}));
			this.#audio.then(
				() => this.#onBusy(false),
				() => {
					this.#audio = undefined;
					this.#onBusy(false);
				},
			);
		}
		return this.#audio;
	}

	dispose() {
		void this.#audio?.then(({ ctx }) => ctx.close()).catch(() => {});
	}
}
