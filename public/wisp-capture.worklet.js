// Wisp microphone capture: downsamples the microphone (input 0) and Wisp's own
// output (input 1) to 16 kHz mono and posts them together, 20 ms (320 samples)
// each, as one 640-sample frame: microphone first, then output. Captured in
// the same render quantum, the output is on the microphone's clock, so the
// voice detector can tell how late and how loud Wisp's echo comes back.
// Served as a static file so the site's Content-Security-Policy
// (script-src 'self') allows it.
const FRAME = 320;

class Downsampler {
	constructor(ratio) {
		this.ratio = ratio;
		this.position = 0;
		this.previous = 0;
		// One-pole low-pass ahead of decimation, cut around 7 kHz.
		this.alpha = Math.exp((-2 * Math.PI * 7000) / sampleRate);
		this.smoothed = 0;
	}

	/** Feeds one input sample; returns a 16 kHz sample when one is due (at most one per call), else undefined. */
	push(sample) {
		this.smoothed = sample + this.alpha * (this.smoothed - sample);
		this.position += 1;
		let out;
		if (this.position >= this.ratio) {
			this.position -= this.ratio;
			// Linear interpolation between the last two filtered samples.
			const t = 1 - this.position;
			out = this.previous + (this.smoothed - this.previous) * t;
		}
		this.previous = this.smoothed;
		return out;
	}
}

function mono(channels, i) {
	if (!channels || channels.length === 0) return 0;
	let sample = 0;
	for (let c = 0; c < channels.length; c++) sample += channels[c][i];
	return sample / channels.length;
}

class WispCapture extends AudioWorkletProcessor {
	constructor() {
		super();
		const ratio = sampleRate / 16000;
		this.mic = new Downsampler(ratio);
		this.out = new Downsampler(ratio);
		this.frame = new Float32Array(FRAME * 2);
		this.filled = 0;
	}

	process(inputs) {
		const mic = inputs[0];
		if (!mic || mic.length === 0) return true;
		const out = inputs[1];
		const length = mic[0].length;
		for (let i = 0; i < length; i++) {
			const a = this.mic.push(mono(mic, i));
			const b = this.out.push(mono(out, i));
			if (a === undefined) continue;
			this.frame[this.filled] = a;
			this.frame[FRAME + this.filled] = b ?? 0;
			if (++this.filled === FRAME) {
				this.port.postMessage(this.frame, [this.frame.buffer]);
				this.frame = new Float32Array(FRAME * 2);
				this.filled = 0;
			}
		}
		return true;
	}
}

registerProcessor("wisp-capture", WispCapture);
