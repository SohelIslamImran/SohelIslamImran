const scale = [0, 2, 4, 7, 9, 12, 14, 16];

export class Sound {
	private ctx: AudioContext | null = null;
	private master: GainNode | null = null;
	private wind: BiquadFilterNode | null = null;
	private padGain: GainNode | null = null;
	private reverb: ConvolverNode | null = null;
	on = false;

	start() {
		if (this.ctx) return;
		const ctx = new AudioContext();
		this.ctx = ctx;
		const master = ctx.createGain();
		master.gain.value = 0;
		master.connect(ctx.destination);
		this.master = master;
		const reverb = ctx.createConvolver();
		const len = ctx.sampleRate * 3;
		const impulse = ctx.createBuffer(2, len, ctx.sampleRate);
		for (let c = 0; c < 2; c++) {
			const d = impulse.getChannelData(c);
			for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 3;
		}
		reverb.buffer = impulse;
		const wet = ctx.createGain();
		wet.gain.value = 0.5;
		reverb.connect(wet).connect(master);
		const pad = ctx.createGain();
		pad.gain.value = 0.05;
		this.padGain = pad;
		const lowpass = ctx.createBiquadFilter();
		lowpass.type = "lowpass";
		lowpass.frequency.value = 520;
		pad.connect(lowpass).connect(master);
		lowpass.connect(reverb);
		for (const [f, detune] of [
			[110, -6],
			[164.8, 5],
			[220, 3],
		] as const) {
			const o = ctx.createOscillator();
			o.type = "sine";
			o.frequency.value = f;
			o.detune.value = detune;
			const g = ctx.createGain();
			g.gain.value = 0.5;
			const lfo = ctx.createOscillator();
			lfo.frequency.value = 0.05 + Math.random() * 0.08;
			const depth = ctx.createGain();
			depth.gain.value = 0.35;
			lfo.connect(depth).connect(g.gain);
			o.connect(g).connect(pad);
			o.start();
			lfo.start();
		}
		const noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
		const nd = noise.getChannelData(0);
		for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
		const src = ctx.createBufferSource();
		src.buffer = noise;
		src.loop = true;
		const band = ctx.createBiquadFilter();
		band.type = "bandpass";
		band.frequency.value = 400;
		band.Q.value = 0.6;
		this.wind = band;
		const windGain = ctx.createGain();
		windGain.gain.value = 0.018;
		src.connect(band).connect(windGain).connect(master);
		src.start();
		this.reverb = reverb;
	}

	set(on: boolean) {
		this.on = on;
		if (on) this.start();
		if (!this.ctx || !this.master) return;
		if (on) void this.ctx.resume();
		this.master.gain.setTargetAtTime(on ? 0.9 : 0, this.ctx.currentTime, 0.6);
	}

	frame(speed: number, dawn: number) {
		if (!this.ctx || !this.wind || !this.padGain || !this.on) return;
		const t = this.ctx.currentTime;
		this.wind.frequency.setTargetAtTime(300 + speed * 40, t, 0.4);
		this.padGain.gain.setTargetAtTime(0.04 + dawn * 0.04, t, 1);
	}

	chime(index: number) {
		if (!this.ctx || !this.master || !this.on) return;
		const ctx = this.ctx;
		const reverb = this.reverb!;
		const t = ctx.currentTime;
		[0, 2, 4].forEach((step, i) => {
			const semis = scale[(index + step) % scale.length]! + 12;
			const f = 220 * 2 ** (semis / 12);
			for (const [mul, amp] of [
				[1, 0.12],
				[2.76, 0.03],
			] as const) {
				const o = ctx.createOscillator();
				o.frequency.value = f * mul;
				const g = ctx.createGain();
				const start = t + i * 0.16;
				g.gain.setValueAtTime(0, start);
				g.gain.linearRampToValueAtTime(amp, start + 0.01);
				g.gain.exponentialRampToValueAtTime(0.0001, start + 2.6);
				o.connect(g);
				g.connect(this.master!);
				g.connect(reverb);
				o.start(start);
				o.stop(start + 2.7);
			}
		});
	}
}
