import { afterEach, beforeEach, describe, expect, it, vi } from "bun:test";
import { WISP_MOODS } from "../../lib/wisp/protocol";
import { SOUND_FAMILY, SOUND_KINDS, type SoundKind } from "../../lib/wisp/sound-gate";
import { CEILING_HZ, layerEnd, recipe, VOWELS, WispSounds, type Recipe } from "./sounds";

/** A seeded generator, so a failing scatter can be replayed. */
function seeded(seed: number) {
	let state = seed >>> 0 || 1;
	return () => {
		state ^= state << 13;
		state ^= state >>> 17;
		state ^= state << 5;
		return (state >>> 0) / 2 ** 32;
	};
}

const length = (r: Recipe) => Math.max(...r.layers.map(layerEnd));

/**
 * The longest each family may last. Loudness is set per sound (`level`) from
 * measurements of real renders (the listening page): droplets need more level
 * than coos to sound as loud, so the test only bounds it.
 */
const LIMITS = {
	cue: { seconds: 1.3 },
	touch: { seconds: 1.3 },
	mood: { seconds: 2.3 },
	movement: { seconds: 0.55 },
	expression: { seconds: 0.4 },
} as const;

/** Every take of every sound: many scatters at three strengths. */
function* takes(): Generator<[SoundKind, number, Recipe]> {
	for (const kind of SOUND_KINDS) {
		for (const strength of [0, 0.5, 1]) {
			for (let seed = 1; seed <= 12; seed++) {
				yield [kind, strength, recipe(kind, strength, seeded(seed * 7919))];
			}
		}
	}
}

describe("the palette", () => {
	it("keeps every sound short, soft and under the ceiling", () => {
		for (const [kind, strength, r] of takes()) {
			const where = `${kind} @ ${strength}`;
			const limit = LIMITS[SOUND_FAMILY[kind]];
			expect(r.layers.length, where).toBeGreaterThan(0);
			expect(r.level, where).toBeGreaterThan(0);
			expect(r.level, where).toBeLessThanOrEqual(1);
			expect(r.tone, where).toBeLessThanOrEqual(CEILING_HZ);
			expect(r.tone, where).toBeGreaterThanOrEqual(800);
			expect(length(r), where).toBeLessThanOrEqual(limit.seconds);
			for (const layer of r.layers) {
				expect(layer.at, where).toBeGreaterThanOrEqual(0);
				expect(layer.dur, where).toBeGreaterThan(0.02);
				expect(layer.gain ?? 1, where).toBeGreaterThan(0);
				expect(layer.gain ?? 1, where).toBeLessThanOrEqual(1);
				expect(Math.abs(layer.pan ?? 0), where).toBeLessThanOrEqual(1);
				const pitches =
					layer.type === "drop"
						? [layer.freq, layer.freq * layer.rise]
						: layer.type === "bell" || layer.type === "purr"
							? [layer.freq]
							: [layer.from, layer.to, ...(layer.peak ? [layer.peak] : [])];
				for (const hz of pitches) {
					expect(hz, where).toBeGreaterThanOrEqual(layer.type === "purr" ? 100 : 250);
					expect(hz, where).toBeLessThanOrEqual(CEILING_HZ);
				}
				if (layer.type === "drop") {
					// A droplet is a blink: it rises (or falls, a bloop) and is gone.
					expect(layer.dur, where).toBeLessThanOrEqual(0.16);
					expect(layer.rise, where).toBeGreaterThan(0.5);
					expect(layer.rise, where).toBeLessThan(2.5);
				}
				if (layer.type === "air") expect(layer.gain ?? 1, where).toBeLessThanOrEqual(1);
			}
		}
	});

	it("never babbles: at most one vowel glide per sound, and the hum keeps its mouth closed", () => {
		for (const [kind, , r] of takes()) {
			const vowels = r.layers.flatMap((l) =>
				l.type === "coo" ? [l.vowel, l.toVowel ?? l.vowel] : [],
			);
			let changes = 0;
			for (let i = 1; i < vowels.length; i++) if (vowels[i] !== vowels[i - 1]) changes++;
			expect(changes, kind).toBeLessThanOrEqual(1);
			for (const vowel of vowels) expect(VOWELS[vowel]).toBeDefined();
		}
		for (let seed = 1; seed < 40; seed++) {
			const hum = recipe("hum", 1, seeded(seed));
			expect(hum.layers.length).toBeGreaterThanOrEqual(3);
			expect(hum.layers.length).toBeLessThanOrEqual(4);
			for (const layer of hum.layers) expect(layer.type === "coo" && layer.vowel).toBe("mm");
		}
	});

	it("makes each sound out of what it describes", () => {
		const types = (kind: SoundKind) =>
			new Set(recipe(kind, 1, seeded(3)).layers.map((l) => l.type));
		expect(types("plip")).toEqual(new Set(["drop"]));
		expect(types("blip")).toEqual(new Set(["drop"]));
		expect(types("whoosh")).toEqual(new Set(["air"]));
		expect(types("splash")).toEqual(new Set(["drop", "air"]));
		expect(types("yawn").has("coo")).toBe(true);
		expect(types("sneeze").has("air")).toBe(true);
		expect(types("happy").has("bell")).toBe(true);
		expect(types("twirl").has("bell")).toBe(true);
		expect(types("purr")).toEqual(new Set(["purr"]));
		// The wiggle steps side to side; the twirl sweeps across.
		const wiggle = recipe("wiggle", 1, seeded(5)).layers.map((l) => Math.sign(l.pan ?? 0));
		expect(wiggle).toEqual([-1, 1, -1]);
		const twirl = recipe("twirl", 1, seeded(5)).layers.flatMap((l) =>
			l.type === "bell" ? [l.pan ?? 0] : [],
		);
		expect(twirl).toEqual([...twirl].sort((a, b) => a - b));
		// A yawn opens wide and closes; a sneeze breathes in before it bursts.
		const yawn = recipe("yawn").layers.find((l) => l.type === "coo");
		expect(yawn?.type === "coo" && [yawn.vowel, yawn.toVowel]).toEqual(["ah", "oo"]);
		const [inhale] = recipe("sneeze").layers;
		expect(inhale?.type === "air" && inhale.to > inhale.from).toBe(true);
	});

	it("scales movement by how hard Wisp moved", () => {
		const whoosh = (s: number) => {
			const [air] = recipe("whoosh", s).layers;
			if (air?.type !== "air") throw new Error("whoosh is air");
			return air;
		};
		expect(whoosh(1).peak!).toBeGreaterThan(whoosh(0).peak!);
		expect(whoosh(1).dur).toBeLessThan(whoosh(0).dur);
		const plip = (s: number) => {
			const [drop] = recipe("plip", s).layers;
			if (drop?.type !== "drop") throw new Error("plip is a drop");
			return drop.freq;
		};
		expect(plip(1)).toBeLessThan(plip(0));
	});
});

// ── A Web Audio that records the graph each sound builds ─────────────────

type Event = { method: string; value: number; time: number; constant?: number };

class Param {
	events: Event[] = [];
	constructor(public value: number) {}
	setValueAtTime(value: number, time: number) {
		this.events.push({ method: "set", value, time });
	}
	linearRampToValueAtTime(value: number, time: number) {
		this.events.push({ method: "linear", value, time });
	}
	exponentialRampToValueAtTime(value: number, time: number) {
		this.events.push({ method: "exponential", value, time });
	}
	setTargetAtTime(value: number, time: number, constant: number) {
		this.events.push({ method: "target", value, time, constant });
	}
}

let nodes: Node[] = [];

class Node {
	kind: string;
	type: unknown;
	outputs = new Set<unknown>();
	inputs = 0;
	started?: number;
	stopped?: number;
	onended: (() => void) | null = null;
	params = new Map<string, Param>();
	constructor(kind: string, options: Record<string, unknown> = {}) {
		this.kind = kind;
		this.type = options.type ?? "sine";
		for (const name of ["gain", "frequency", "Q", "pan"]) {
			const initial = options[name];
			this.params.set(name, new Param(typeof initial === "number" ? initial : 1));
		}
		nodes.push(this);
	}
	get gain() {
		return this.params.get("gain")!;
	}
	get frequency() {
		return this.params.get("frequency")!;
	}
	connect(target: unknown) {
		this.outputs.add(target);
		if (target instanceof Node) target.inputs++;
		return target;
	}
	disconnect() {
		this.outputs.clear();
	}
	start(time = 0) {
		this.started = time;
	}
	stop(time = 0) {
		this.stopped = time;
	}
}

const named = (kind: string) =>
	class extends Node {
		constructor(_ctx: unknown, options?: Record<string, unknown>) {
			super(kind, options);
		}
	};

const context = {
	state: "running",
	currentTime: 3,
	sampleRate: 48_000,
	createGain: () => new Node("out"),
	createBuffer: (_channels: number, length: number) => {
		const data = new Float32Array(length);
		return { getChannelData: () => data };
	},
};

describe("WispSounds", () => {
	beforeEach(() => {
		nodes = [];
		vi.stubGlobal("OscillatorNode", named("oscillator"));
		vi.stubGlobal("GainNode", named("gain"));
		vi.stubGlobal("BiquadFilterNode", named("filter"));
		vi.stubGlobal("StereoPannerNode", named("panner"));
		vi.stubGlobal("AudioBufferSourceNode", named("noise"));
	});
	afterEach(() => vi.unstubAllGlobals());

	const sounds = () => new WispSounds(context as never, new Node("destination") as never);

	it("schedules every sound in every mood with values the browser accepts", () => {
		for (const kind of SOUND_KINDS) {
			for (const mood of [undefined, ...WISP_MOODS]) {
				nodes = [];
				const out = sounds();
				const length = out.render(kind, { mood, pan: 0.8, strength: 0.7 });
				expect(length, kind).toBeGreaterThan(0);
				const sources = nodes.filter((n) => n.started !== undefined);
				expect(sources.length, kind).toBeGreaterThan(0);
				for (const node of nodes) {
					// Sine voices stay under the ceiling (quiet overtones meet the low-pass).
					const voice = node.kind === "oscillator" && node.type === "sine";
					if (voice) expect(node.frequency.value, kind).toBeLessThanOrEqual(CEILING_HZ);
					for (const [name, param] of node.params) {
						for (const e of param.events) {
							const where = `${kind} ${mood} ${node.kind}.${name}.${e.method}`;
							expect(Number.isFinite(e.value) && Number.isFinite(e.time), where).toBe(true);
							expect(e.time, where).toBeGreaterThanOrEqual(context.currentTime);
							// An exponential ramp to zero or below throws in a real browser.
							if (e.method === "exponential") expect(e.value, where).toBeGreaterThan(0);
							if (e.method === "target") expect(e.constant!, where).toBeGreaterThan(0);
							if (voice && name === "frequency") {
								expect(e.value, where).toBeLessThanOrEqual(CEILING_HZ);
							}
						}
					}
					if (node.started !== undefined) {
						expect(node.stopped!, kind).toBeGreaterThan(node.started);
						expect(node.stopped! - context.currentTime, kind).toBeLessThanOrEqual(length + 0.3);
					}
					if (node.kind === "panner") {
						expect(Math.abs(node.params.get("pan")!.value), kind).toBeLessThanOrEqual(0.6);
					}
				}
			}
		}
	});

	it("fades every voice to silence before its sources stop (no clicks)", () => {
		for (const kind of SOUND_KINDS) {
			nodes = [];
			sounds().render(kind);
			// Each envelope belongs to the source made next to it (a tie goes to the later one).
			const sources = nodes.flatMap((n, i) => (n.stopped === undefined ? [] : [[i, n.stopped]]));
			nodes.forEach((node, i) => {
				const last = node.kind === "gain" ? node.gain.events.at(-1) : undefined;
				if (!last) return;
				let stop = 0;
				let nearest = Infinity;
				for (const [j, stopped] of sources) {
					const distance = Math.abs(j! - i) - (j! > i ? 0.5 : 0);
					if (distance < nearest) [nearest, stop] = [distance, stopped!];
				}
				if (last.method === "target") {
					// An exponential tail: 60 dB down by the time the sources stop.
					expect(Math.exp(-(stop - last.time) / last.constant!), kind).toBeLessThan(0.002);
				} else if (last.method !== "set") {
					expect(last.value, kind).toBeLessThanOrEqual(1e-3);
				}
			});
		}
	});

	it("lets go of every node once the sound has ended", () => {
		for (const kind of SOUND_KINDS) {
			nodes = [];
			sounds().render(kind, { pan: -0.5 });
			for (const node of nodes) node.onended?.();
			for (const node of nodes) {
				if (node.kind !== "out" && node.kind !== "destination") {
					expect(node.outputs.size, kind).toBe(0);
				}
			}
		}
	});

	it("places sounds narrowly by Wisp's spot, and sizes movement by strength", () => {
		const bus = (kind: SoundKind, strength?: number) => {
			nodes = [];
			sounds().render(kind, { strength });
			// The sound's bus is the first gain made after the output.
			return nodes.find((n) => n.kind === "gain")!.gain.value;
		};
		expect(bus("plip", 1)).toBeGreaterThan(bus("plip", 0) * 2);
		// Movement defaults to a gentle landing; other sounds play in full.
		expect(bus("plip")).toBeCloseTo(bus("plip", 0.5));
		expect(bus("chirp")).toBeCloseTo(recipe("chirp").level);

		nodes = [];
		sounds().render("boop", { pan: 1 });
		const [panner] = nodes.filter((n) => n.kind === "panner");
		expect(panner!.params.get("pan")!.value).toBeCloseTo(0.35);
		nodes = [];
		sounds().render("boop");
		expect(nodes.some((n) => n.kind === "panner")).toBe(false);
	});

	it("plays only through the gate, and never on a stopped clock", () => {
		const out = sounds();
		expect(out.play("plip", { speaking: true })).toBe(false);
		expect(out.play("listen", { speaking: true })).toBe(true);
		expect(out.play("eep", { preview: true })).toBe(true);
		const stopped = new WispSounds(
			{ ...context, state: "suspended" } as never,
			new Node("destination") as never,
		);
		expect(stopped.play("listen")).toBe(false);
	});
});
