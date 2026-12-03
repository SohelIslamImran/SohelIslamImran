// Wisp microphone capture: downsamples the input to 16 kHz mono and posts
// 20 ms frames (320 samples) to the main thread. Served as a static file so
// the site's Content-Security-Policy (script-src 'self') allows it.
class WispCapture extends AudioWorkletProcessor {
	constructor() {
		super();
		this.ratio = sampleRate / 16000;
		this.frame = new Float32Array(320);
		this.filled = 0;
		this.position = 0;
		this.previous = 0;
		// One-pole low-pass ahead of decimation, cut around 7 kHz.
		this.alpha = Math.exp((-2 * Math.PI * 7000) / sampleRate);
		this.smoothed = 0;
	}

	process(inputs) {
		const channels = inputs[0];
		if (!channels || channels.length === 0) return true;
		const input = channels[0];
		for (let i = 0; i < input.length; i++) {
			let sample = input[i];
			for (let c = 1; c < channels.length; c++) sample += channels[c][i];
			sample /= channels.length;
			this.smoothed = sample + this.alpha * (this.smoothed - sample);
			this.position += 1;
			while (this.position >= this.ratio) {
				this.position -= this.ratio;
				// Linear interpolation between the last two filtered samples.
				const t = 1 - this.position;
				this.frame[this.filled++] = this.previous + (this.smoothed - this.previous) * t;
				if (this.filled === this.frame.length) {
					this.port.postMessage(this.frame, [this.frame.buffer]);
					this.frame = new Float32Array(320);
					this.filled = 0;
				}
			}
			this.previous = this.smoothed;
		}
		return true;
	}
}

registerProcessor("wisp-capture", WispCapture);
