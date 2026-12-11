import { vi } from "bun:test";

/**
 * Just enough of Web Audio, the microphone and the Audio Session API for Wisp
 * to build its graph in a test, and for the test to watch what it does: the
 * audio clock's state, resume requests, and the microphone's tracks.
 */

class FakeParam {
	value = 1;
	setTargetAtTime() {}
	setValueAtTime() {}
	linearRampToValueAtTime() {}
	exponentialRampToValueAtTime() {}
	cancelScheduledValues() {}
}

export class FakeNode {
	gain = new FakeParam();
	frequency = new FakeParam();
	Q = new FakeParam();
	delayTime = new FakeParam();
	playbackRate = new FakeParam();
	buffer: unknown = null;
	fftSize = 512;
	frequencyBinCount = 256;
	smoothingTimeConstant = 0;
	port: { onmessage: unknown } = { onmessage: null };
	onended: (() => void) | null = null;
	#targets = new Set<unknown>();

	connect(target: unknown) {
		this.#targets.add(target);
		return target;
	}

	disconnect(target?: unknown) {
		if (target === undefined) this.#targets.clear();
		else if (!this.#targets.delete(target)) {
			throw new DOMException("not connected", "InvalidAccessError");
		}
	}

	/** When a source was started on the audio clock (s), if it was. */
	startAt: number | undefined;
	stopped = false;
	start(when = 0) {
		this.startAt = when;
	}
	stop() {
		this.stopped = true;
	}
	getFloatTimeDomainData() {}
	getFloatFrequencyData() {}
}

/** An audio context whose clock moves only when the test advances it, and whose state changes only when the test says so. */
export class FakeContext extends EventTarget {
	state = "suspended";
	currentTime = 0;
	sampleRate = 48_000;
	destination = new FakeNode();
	resumes = 0;
	/** What `audioWorklet.addModule` does: the test can make it fail. */
	worklet: () => Promise<void> = async () => {};
	audioWorklet = { addModule: () => this.worklet() };

	createGain() {
		return new FakeNode();
	}

	createAnalyser() {
		return new FakeNode();
	}

	sources: FakeNode[] = [];

	createBufferSource() {
		const source = new FakeNode();
		this.sources.push(source);
		return source;
	}

	/** Moves the clock on, ending the sounds that have played out by then. */
	advance(seconds: number) {
		this.currentTime += seconds;
		for (const source of this.sources) {
			const length = (source.buffer as { duration?: number } | null)?.duration ?? 0;
			if (source.startAt === undefined || source.stopped) continue;
			if (Math.max(source.startAt, 0) + length > this.currentTime) continue;
			source.stopped = true;
			source.onended?.();
		}
		this.sources = this.sources.filter((source) => !source.stopped);
	}

	createMediaStreamSource() {
		return new FakeNode();
	}

	createBuffer(_channels: number, length: number, sampleRate: number) {
		const data = new Float32Array(length);
		return { duration: length / sampleRate, getChannelData: () => data };
	}

	/** Runs, unless something outside the page holds the audio (an interruption). */
	async resume() {
		this.resumes++;
		if (this.state !== "interrupted") this.become("running");
	}

	async close() {
		this.become("closed");
	}

	become(state: string) {
		if (state === this.state) return;
		this.state = state;
		this.dispatchEvent(new Event("statechange"));
	}
}

export class FakeTrack extends EventTarget {
	stopped = false;

	stop() {
		this.stopped = true;
	}
}

export interface FakeWebAudio {
	/** The last audio context the page made. */
	readonly context: FakeContext;
	/** The last microphone track the page was given. */
	readonly track: FakeTrack;
	/** How many times the page asked for the microphone. */
	readonly requests: number;
	/** `navigator.audioSession`. */
	readonly session: { type: string };
	/** What `getUserMedia` does next: the test can make it refuse. */
	open: () => Promise<unknown>;
}

/**
 * Stubs `window` (with `extra` on it), `document`, `navigator`, `Audio` and
 * the audio node constructors. `vi.unstubAllGlobals()` takes them away again.
 */
export function installWebAudio(extra: Record<string, unknown> = {}): FakeWebAudio {
	let context: FakeContext | undefined;
	let track: FakeTrack | undefined;
	let requests = 0;
	const session = { type: "auto" };
	const fake: FakeWebAudio = {
		get context() {
			if (!context) throw new Error("no audio context yet");
			return context;
		},
		get track() {
			if (!track) throw new Error("no microphone yet");
			return track;
		},
		get requests() {
			return requests;
		},
		session,
		open: async () => {
			// Each request opens its own stream, as the browser's does.
			const opened = new FakeTrack();
			track = opened;
			return { getTracks: () => [opened], getAudioTracks: () => [opened] };
		},
	};
	vi.stubGlobal(
		"window",
		Object.assign(new EventTarget(), {
			...extra,
			AudioContext: class extends FakeContext {
				constructor() {
					super();
					context = this as FakeContext;
				}
			},
		}),
	);
	vi.stubGlobal("document", Object.assign(new EventTarget(), { visibilityState: "visible" }));
	vi.stubGlobal("navigator", {
		audioSession: session,
		mediaDevices: {
			getUserMedia: () => {
				requests++;
				return fake.open();
			},
		},
	});
	vi.stubGlobal(
		"Audio",
		class {
			play() {
				return Promise.resolve();
			}
		},
	);
	for (const name of [
		"AudioWorkletNode",
		"BiquadFilterNode",
		"DelayNode",
		"DynamicsCompressorNode",
		"GainNode",
		"OscillatorNode",
	]) {
		vi.stubGlobal(name, FakeNode);
	}
	return fake;
}
