import { Swarm, type SwarmMood } from "./fireflies";
import { Dyn, Spring, blinkLid, clamp, heartbeat, nextBlink, type Random } from "./motion";
import type { Rgb } from "./palette";
import type { WispMood } from "./protocol";

/**
 * Wisp's body: everything that makes it look alive from one frame to the
 * next, with no DOM. `life.ts` decides what it does; this is how it moves.
 *
 * Wisp is a full stop come alive: one drop of living water with a face, and
 * no limbs or tail. Everything it says, it says with that drop.
 *
 * - **A liquid body.** Its surface rings like a drop of water: three
 *   wobble modes (2, 3 and 4 lobes) are damped oscillators, set ringing by a
 *   landing, a tap, a syllable or a sneeze (`splash`, `ripple`). Inside, the
 *   light sloshes: it lags when Wisp speeds up and swings past when it stops
 *   (`slosh`).
 * - **Springs** for what a body does all at once: grow and shrink, squash
 *   and stretch (keeping its volume), lean, turn round (`spin`), and every
 *   part of the face.
 * - **Autonomic life:** random blinks (sometimes double), breathing, a lub-dub
 *   heart whose rate follows its excitement, and now and then a tiny shiver
 *   of the surface, the way still water is never quite still.
 * - **The face,** from a small vocabulary: open eyes with two catchlights,
 *   happy arcs (`joy`), lids that tilt (`brow`: worried, focused), squeezed
 *   `> <` eyes (`squint`), sparkles in the eyes (`star`), spirals (`dizzy`),
 *   a wink; a mouth that smiles or frowns, follows the real speech (open,
 *   wide, round, teeth on a hiss, a tongue inside), purses (`hmm`), makes an
 *   "o", a cat's `ω` (`cat`), a yawn, and pokes its tongue out (`tongue`).
 * - **Poses** held by the body itself: a question cocks its head with one
 *   eye raised (`?`), a start stretches it up tall (`!`), listening tilts its
 *   head to the visitor, shyness sinks it a little.
 * - **Acts** (`act`): small timed performances built from all of the above:
 *   a blep, a yawn, a sneeze, hiccups, a giggle, shaking itself off, a twirl,
 *   humming, swallowing a firefly, a wink, a dizzy spell, a bow, a stretch.
 * - **Ears:** while the microphone is open, light gathers just inside the rim
 *   of the glass and swells with the visitor's voice (`lit`, `level`).
 * - **Thinking:** two drops bud beside it, so Wisp and its drops read as an
 *   ellipsis on the line: `…`.
 * - **Company:** fireflies round it (`fireflies.ts`) share its moods.
 * - **Waking:** `wake` runs from 0, an ink full stop that matches the headline,
 *   to 1, living glass. The shader sweeps a gloss across the dot as it goes.
 *
 * `render()` turns it into the shader's uniforms for a canvas centred at a
 * page point. Units are CSS pixels with y down until then.
 */

export type CreatureFace = WispMood | "bored" | "excited";

export type PoseName = "rest" | "happy" | "ask" | "bang" | "hush" | "sleepy" | "listen" | "think";

/** Little performances the body can give on its own (`act`). */
export type CreatureAct =
	| "blep"
	| "yawn"
	| "sneeze"
	| "hiccup"
	| "giggle"
	| "shake"
	| "spin"
	| "hum"
	| "gulp"
	| "wink"
	| "dizzy"
	| "bow"
	| "stretch"
	| "sparkle"
	| "shy"
	| "wiggle";

interface Stance {
	/** Head tilt, radians; `ask` alternates its side. */
	cock: number;
	/** One eye raised and wider, the other narrowed, 0–1. */
	quiz: number;
	/** Height over width at constant volume: 1 round, above 1 tall, below 1 sunk. */
	stand: number;
}

export const POSES: Readonly<Record<PoseName, Stance>> = {
	rest: { cock: 0, quiz: 0, stand: 1 },
	happy: { cock: 0, quiz: 0, stand: 1.05 },
	ask: { cock: 0.2, quiz: 1, stand: 1.03 },
	bang: { cock: 0, quiz: 0, stand: 1.14 },
	hush: { cock: -0.09, quiz: 0, stand: 0.92 },
	sleepy: { cock: 0.07, quiz: 0, stand: 0.95 },
	listen: { cock: 0.13, quiz: 0.2, stand: 1.03 },
	think: { cock: -0.1, quiz: 0.45, stand: 1 },
};

interface FaceTraits {
	/** The mouth's curve: 1 a smile, below 0 a frown. */
	smile: number;
	/** Eyes closed into happy arcs, 0–1. */
	joy: number;
	wide: number;
	blush: number;
	glow: number;
	/** Lids lowered, 0 open – 1 shut. */
	lid: number;
	/** Lid tilt: below 0 worried (outer corners droop), above 0 focused (inner corners low). */
	brow: number;
	/** Sparkles in the eyes. */
	star: number;
	/** A cat's `ω` mouth: pleased with itself. */
	cat: number;
	/** A round "o" of a mouth. */
	oh: number;
	pose: PoseName;
	/** Heart rate. */
	bpm: number;
}

const FACE = (traits: Partial<FaceTraits> & Pick<FaceTraits, "glow" | "pose" | "bpm">) => ({
	smile: 0.25,
	joy: 0,
	wide: 0,
	blush: 0,
	lid: 0,
	brow: 0,
	star: 0,
	cat: 0,
	oh: 0,
	...traits,
});

export const FACES: Readonly<Record<CreatureFace, FaceTraits>> = {
	neutral: FACE({ glow: 0.35, pose: "rest", bpm: 64 }),
	happy: FACE({ smile: 1, joy: 0.85, blush: 0.35, glow: 0.6, pose: "happy", bpm: 78 }),
	laugh: FACE({
		smile: 1,
		joy: 1,
		wide: 0.1,
		blush: 0.55,
		glow: 0.8,
		star: 0.2,
		pose: "happy",
		bpm: 92,
	}),
	curious: FACE({ smile: 0.08, wide: 0.35, glow: 0.45, star: 0.15, pose: "ask", bpm: 70 }),
	thinking: FACE({ smile: 0, glow: 0.55, lid: 0.12, brow: 0.35, pose: "think", bpm: 66 }),
	surprised: FACE({ smile: 0, wide: 1, glow: 0.7, star: 0.3, oh: 0.75, pose: "bang", bpm: 96 }),
	shy: FACE({
		smile: 0.6,
		joy: 0.3,
		blush: 0.95,
		glow: 0.4,
		lid: 0.18,
		brow: -0.3,
		pose: "hush",
		bpm: 76,
	}),
	proud: FACE({
		smile: 0.7,
		joy: 0.45,
		blush: 0.2,
		glow: 0.7,
		lid: 0.1,
		brow: 0.15,
		star: 0.4,
		cat: 0.6,
		pose: "happy",
		bpm: 72,
	}),
	sleepy: FACE({ smile: 0, glow: 0.14, lid: 0.6, brow: -0.2, pose: "sleepy", bpm: 52 }),
	sad: FACE({ smile: -0.6, glow: 0.2, lid: 0.3, brow: -0.75, pose: "hush", bpm: 58 }),
	bored: FACE({ smile: -0.1, glow: 0.22, lid: 0.32, pose: "sleepy", bpm: 56 }),
	excited: FACE({
		smile: 0.7,
		wide: 0.55,
		blush: 0.3,
		glow: 0.9,
		star: 1,
		pose: "bang",
		bpm: 100,
	}),
};

/** Moments in an act worth a sound, collected for `life.ts` (`drainCues`). */
export type CreatureCue = "sneeze" | "hiccup" | "gulp";

/** How long each act lasts, seconds. */
export const ACT_SECONDS: Readonly<Record<CreatureAct, number>> = {
	blep: 1.6,
	yawn: 2.4,
	sneeze: 1.5,
	hiccup: 0.45,
	giggle: 1.3,
	shake: 1,
	spin: 1.1,
	hum: 3.2,
	gulp: 1.4,
	wink: 0.55,
	dizzy: 1.8,
	bow: 1,
	stretch: 1.6,
	sparkle: 1.2,
	shy: 1.8,
	wiggle: 1,
};

/** Each phase's glow (`uPhase`): listening, hearing, thinking, speaking, 0–1 each. */
export type PhaseWeights = [number, number, number, number];

/** Everything the shader needs for one frame (`renderer.ts`). View units: y up, half-height 1. */
export interface WispUniforms {
	time: number;
	/** Site accent and the ink of the full stop it sleeps as, sRGB 0–1. */
	accent: Rgb;
	ink: Rgb;
	/** The mood or phase's two glow colours (`palette.ts`), sRGB 0–1. */
	glowA: Rgb;
	glowB: Rgb;
	/** 0 dark page – 1 light page. */
	theme: number;
	/** Body centre xy and radii xy. */
	body: [number, number, number, number];
	tilt: number;
	/** The face turned round the body (radians): a twirl, or a look over its shoulder. */
	spin: number;
	look: [number, number];
	blink: number;
	/** Lids lowered by mood (sleepy, bored), 0 open – 1 shut: they cut the eye from the top. */
	lid: number;
	/** Each eye's own extra closing (a wink): left, right. */
	wink: [number, number];
	smile: number;
	frown: number;
	joy: number;
	wide: number;
	blush: number;
	/** One eye raised, the other narrowed (a `?` face), 0–1. */
	quiz: number;
	brow: number;
	squint: number;
	dizzy: number;
	star: number;
	/** Open, wide, round, hiss (teeth). */
	mouth: [number, number, number, number];
	oh: number;
	cat: number;
	tongue: number;
	yawn: number;
	hmm: number;
	glow: number;
	beat: number;
	wake: number;
	/** 0 awake – 1 asleep: the light inside dims. */
	sleep: number;
	/** Ears open (0–1) and the visitor's voice (0–1). */
	ears: [number, number];
	/** Wisp's own voice, 0–1, while it speaks. */
	voice: number;
	/** The surface's wobble modes (2, 3 and 4 lobes): cosine and sine parts, in radii. */
	waveC: [number, number, number];
	waveS: [number, number, number];
	/** The light inside, lagging the body's motion, in radii (y up). */
	slosh: [number, number];
	/** Bubbles rising inside (excitement, a swallowed firefly), 0–1. */
	fizz: number;
	/** Little sleep bubbles drifting up as it dozes, 0–1. */
	zzz: number;
	phase: PhaseWeights;
	/** Thinking drops: xy, radius, alpha. */
	dotA: [number, number, number, number];
	dotB: [number, number, number, number];
	/** Fireflies: xy, radius, light (4 per fly); and each one's depth (above 0 in front). */
	flies: Float32Array;
	flyZ: Float32Array;
	/** Contact shadow, while standing on something. */
	perch: number;
	/** A spark running along the rim (0 none, rising through 1). */
	glint: number;
}

export const FIREFLIES = 5;

/** The surface's wobble modes: 2, 3 and 4 lobes. Frequencies (Hz) and damping ratios. */
const WAVE_HZ = [2.6, 4.4, 6.5] as const;
const WAVE_DAMPING = [0.11, 0.13, 0.16] as const;
/** How much of a splash each mode takes. */
const WAVE_SHARE = [1, 0.62, 0.38] as const;
/** The surface never wobbles further than this, in radii. */
const WAVE_MAX = 0.17;
/** Slosh: the light inside swings at this rate (Hz) and settles with this damping ratio. */
const SLOSH_HZ = 1.4;
const SLOSH_DAMPING = 0.38;
const SLOSH_GAIN = 0.075;
const SLOSH_MAX = 0.3;

const TAU = Math.PI * 2;

/** A smooth 0→1→0 envelope over [a, d]: rises over [a, b], holds, falls over [c, d]. */
function envelope(t: number, a: number, b: number, c: number, d: number): number {
	if (t <= a || t >= d) return 0;
	if (t < b) return smooth((t - a) / (b - a));
	if (t <= c) return 1;
	return 1 - smooth((t - c) / (d - c));
}

function smooth(x: number): number {
	const t = clamp(x, 0, 1);
	return t * t * (3 - 2 * t);
}

export class Creature {
	/** Body radius at rest, px. */
	radius: number;
	/** Feet (the bottom of the body), page px, y down; and velocity, px/s. */
	x = 0;
	y = 0;
	vx = 0;
	vy = 0;
	time = 0;

	readonly size = new Spring(1, 170, 18);
	readonly squash = new Spring(1, 260, 9);
	readonly tilt = new Spring(0, 120, 14);
	readonly smile = new Spring(0.25, 260, 16);
	readonly joy = new Spring(0, 260, 17);
	readonly wide = new Spring(0, 300, 18);
	readonly blush = new Spring(0, 60, 12);
	readonly glow = new Spring(0.35, 40, 11);
	readonly wake = new Spring(1, 30, 10);
	/** Ears open: the rim gathers light while the microphone listens. */
	readonly lit = new Spring(0, 80, 16);
	readonly drops = [new Spring(0, 140, 14), new Spring(0, 140, 14)] as const;
	/** The pose, as the body holds it: head tilt, a raised eye, standing tall or sunk. */
	readonly cock = new Spring(0, 90, 11);
	readonly quiz = new Spring(0, 140, 14);
	readonly stand = new Spring(1, 200, 13);
	readonly brow = new Spring(0, 120, 14);
	readonly star = new Spring(0, 90, 12);
	readonly squint = new Spring(0, 300, 20);
	readonly dizzy = new Spring(0, 60, 12);
	readonly cat = new Spring(0, 160, 16);
	readonly oh = new Spring(0, 220, 17);
	readonly tongue = new Spring(0, 160, 14);
	readonly yawn = new Spring(0, 45, 11);
	readonly hmm = new Spring(0, 120, 15);
	readonly fizz = new Spring(0, 30, 9);
	readonly zzz = new Spring(0, 10, 6);
	/** The face's turn round the body: a whole twirl is 2π. */
	readonly spin = new Spring(0, 40, 11);
	readonly wink = [new Spring(0, 420, 26), new Spring(0, 420, 26)] as const;
	/** Every spring above, stepped together each frame. */
	readonly #springs: readonly Spring[] = [
		this.size,
		this.squash,
		this.tilt,
		this.smile,
		this.joy,
		this.wide,
		this.blush,
		this.glow,
		this.wake,
		this.lit,
		this.cock,
		this.quiz,
		this.stand,
		this.brow,
		this.star,
		this.squint,
		this.dizzy,
		this.cat,
		this.oh,
		this.tongue,
		this.yawn,
		this.hmm,
		this.fizz,
		this.zzz,
		this.spin,
		this.wink[0],
		this.wink[1],
	];
	// A touch under critical damping: the eyes arrive with the faintest settle, like real ones.
	#lookX = new Dyn(5.5, 0.82, 0.25);
	#lookY = new Dyn(5.5, 0.82, 0.25);
	/** Where its attention is pulled (the pointer), and how strongly, 0–1: blended over `look`. */
	#attend: [number, number] = [0, 0];
	#attendW = 0;
	/** Where it looks, -1–1 each way (y up); [0, 0.1] is the visitor, just above the screen. */
	look: [number, number] = [0, 0.1];
	/** Lids lowered by mood (0 open – 1 shut), on top of blinking. */
	lid = 0;
	#lid = 0;
	/** The visitor's voice, 0–1, while listening. */
	level = 0;
	/** Wisp's own voice, 0–1, while speaking. */
	voice = 0;
	/** 0 awake – 1 asleep. */
	sleep = 0;
	/** 1 its fireflies are about, 0 they are not (the CMS switched them off). */
	company = 1;
	/**
	 * Before it first wakes, 0–1: its fireflies gather in to the sleeping dot
	 * (`fireflies.ts`) as its voice loads. Fades out on its own as it wakes.
	 */
	gather = 0;
	#gather = 0;
	/** The body radius the fireflies circle: the dot's, or Wisp's full one while they gather. */
	#swarmR = 1;
	/** Open, wide, round: driven by the speech (`mouth.ts`). */
	mouthTarget: [number, number, number] = [0, 0.5, 0];
	readonly mouth: [number, number, number] = [0, 0.5, 0];
	/** Teeth together on a hiss ("s", "f"), 0–1. */
	hissTarget = 0;
	#hiss = 0;
	bpm = 64;
	beat = 0;
	#beatPhase = 0;
	breath = 0;
	/** 1 standing on something (a contact shadow), 0 in the air. */
	perched = 1;
	thinking = false;
	/** Which side the thinking drops bud on: 1 right, -1 left. */
	dropSide = 1;
	pose: PoseName = "rest";
	/** Each phase's glow, eased towards `phaseTarget`. */
	phaseTarget: PhaseWeights = [0, 0, 0, 0];
	readonly phase: PhaseWeights = [0, 0, 0, 0];
	readonly swarm: Swarm;
	#poseUntil = 0;
	#afterPose: PoseName = "rest";
	/** The side a `?` cocks its head to; each new question tries the other. */
	#side = 1;
	#blinkStart = Number.NEGATIVE_INFINITY;
	#blinkAt = 1.5;
	#doubleBlink = false;
	#glintAt = Number.NEGATIVE_INFINITY;
	readonly #waveC = [0, 0, 0];
	readonly #waveS = [0, 0, 0];
	readonly #waveVC = [0, 0, 0];
	readonly #waveVS = [0, 0, 0];
	readonly #slosh = [0, 0];
	readonly #sloshV = [0, 0];
	#lastV: [number, number] | undefined;
	#shiverAt = 2;
	#act: { name: CreatureAct; at: number; dir: number; was: number } | undefined;
	/** An act's own sway, glow and gaze this frame, on top of whatever life asked for. */
	#actTilt = 0;
	#actGlow = 0;
	#gaze: { x: number; y: number; w: number } | undefined;
	/** Reduced motion (the last step's `calm`): acts keep to the face. */
	#calm = false;
	#cues: CreatureCue[] = [];
	readonly #flies = new Float32Array(FIREFLIES * 4);
	readonly #flyZ = new Float32Array(FIREFLIES);

	constructor(radius = 24, random: Random = Math.random) {
		this.radius = radius;
		this.swarm = new Swarm(FIREFLIES, random);
	}

	/** Hold `pose` for `seconds` (then go back to `then`), or until told otherwise. */
	setPose(name: PoseName, seconds = 0, then?: PoseName) {
		if (name === "ask" && this.pose !== "ask") this.#side = -this.#side;
		this.pose = name;
		this.#poseUntil = seconds ? this.time + seconds : 0;
		if (then) this.#afterPose = then;
	}

	/** The pose to fall back to after a held one. */
	setRestingPose(name: PoseName) {
		this.#afterPose = name;
		if (!this.#poseUntil) this.pose = name;
	}

	get holdingPose() {
		return this.#poseUntil > 0;
	}

	/** The act being performed, if any. */
	get acting(): CreatureAct | undefined {
		return this.#act?.name;
	}

	/** Look at a page point, or at the visitor (null). */
	lookAt(point: { x: number; y: number } | null) {
		this.look = point ? this.#lookToward(point) : [0, 0.1];
	}

	/**
	 * Something that pulls its attention (the pointer), page px, with how much
	 * pull, 0–1, set every frame. Its eyes drift between where they were
	 * looking and this as the pull rises and fades, so attention never snaps.
	 */
	attend(point: { x: number; y: number } | null, pull: number) {
		this.#attendW = point ? clamp(pull, 0, 1) : 0;
		if (point && pull > 0) this.#attend = this.#lookToward(point);
	}

	#lookToward(point: { x: number; y: number }): [number, number] {
		const cx = this.x;
		const cy = this.y - this.radius;
		const dx = point.x - cx;
		const dy = point.y - cy;
		const d = Math.hypot(dx, dy) || 1;
		// Eased with distance: close by, the eyes turn only a little (no cross-eyed flip at the centre).
		const reach = smooth(clamp(d / 260, 0, 1)) * 0.85 + clamp(d / 260, 0, 1) * 0.15;
		return [(dx / d) * reach, (-dy / d) * reach];
	}

	/** A start: a squash, eyes wide, and it shoots up tall, a `!`. Its fireflies scatter. */
	startle(strength = 1) {
		this.squash.kick(-6 * strength);
		this.wide.kick(14 * strength);
		this.setPose("bang", 0.7);
		this.splash(Math.PI / 2, 0.7 * strength);
		this.swarm.scatter(this.x, this.y - this.radius, strength);
	}

	blink(double = false) {
		this.#blinkStart = this.time;
		this.#doubleBlink = double;
	}

	glint() {
		this.#glintAt = this.time;
	}

	/**
	 * Something struck the surface at `angle` (radians, 0 to the right, y up:
	 * landing is -π/2, the bottom): the drop rings with it.
	 */
	splash(angle: number, strength = 1) {
		for (let i = 0; i < 3; i++) {
			const k = i + 2;
			const omega = TAU * WAVE_HZ[i]!;
			const impulse = strength * 0.075 * omega * WAVE_SHARE[i]!;
			this.#waveVC[i]! += impulse * Math.cos(k * angle);
			this.#waveVS[i]! += impulse * Math.sin(k * angle);
		}
	}

	/** A small shiver all over: a syllable, a purr, a tap. */
	ripple(strength = 0.3, random: Random = Math.random) {
		this.splash(random() * TAU, strength);
	}

	/**
	 * Perform a little act (see `CreatureAct`). `dir` picks a side where it
	 * matters. Under reduced motion only the face acts: no twirl, sway or splash.
	 * Returns false when there is nothing to do it with (no firefly to catch).
	 */
	act(name: CreatureAct, dir = 1): boolean {
		if (name === "gulp" && !this.swarm.gulp(this.x, this.y - this.radius * 0.8)) return false;
		this.#act = { name, at: this.time, dir: dir < 0 ? -1 : 1, was: -1 };
		if (name === "hiccup") this.#cues.push("hiccup");
		if (this.#calm) return true;
		if (name === "spin") {
			this.spin.target += TAU * this.#act.dir;
			this.squash.kick(-3);
		} else if (name === "hiccup") {
			this.squash.kick(6);
			this.splash(-Math.PI / 2, 0.5);
		}
		return true;
	}

	/** Sounds the body asked for since the last call (a sneeze's "choo", a swallow). */
	drainCues(): CreatureCue[] {
		if (!this.#cues.length) return [];
		const cues = this.#cues;
		this.#cues = [];
		return cues;
	}

	/** Stops an act early (the visitor started talking, say). */
	endAct() {
		this.#act = undefined;
	}

	step(dt: number, random: Random, calm = false) {
		this.time += dt;
		this.#calm = calm;
		const t = this.time;
		if (this.#poseUntil && t > this.#poseUntil) {
			this.#poseUntil = 0;
			this.pose = this.#afterPose;
		}
		this.breath = calm ? 0 : Math.sin((t / 3.4) * TAU);
		this.#beatPhase = (this.#beatPhase + (dt * this.bpm) / 60) % 1;
		this.beat = calm ? 0 : heartbeat(this.#beatPhase);
		if (t > this.#blinkAt) {
			this.#blinkStart = t;
			const next = nextBlink(random, clamp(this.glow.value, 0, 1));
			this.#blinkAt = t + (this.#doubleBlink ? 0.22 : next.delay);
			this.#doubleBlink = !this.#doubleBlink && next.double;
		}
		this.#lid += (this.lid - this.#lid) * (1 - Math.exp(-dt * 4));
		const stance = POSES[this.pose];
		this.cock.target = stance.cock * this.#side;
		this.quiz.target = stance.quiz;
		this.stand.target = stance.stand;
		// Parts the moods don't set rest unless an act holds them.
		this.squint.target = 0;
		this.dizzy.target = 0;
		this.tongue.target = 0;
		this.yawn.target = 0;
		this.hmm.target = this.thinking ? 0.55 : 0;
		this.fizz.target = clamp((this.glow.value + this.#actGlow - 0.75) * 2, 0, 0.6);
		this.zzz.target = this.sleep > 0.4 && this.wake.value > 0.9 ? 1 : 0;
		this.wink[0].target = 0;
		this.wink[1].target = 0;
		this.#perform(random, calm);
		for (const spring of this.#springs) spring.step(dt);
		// A whole twirl done: the face is home again.
		if (Math.abs(this.spin.target) >= TAU - 1e-6 && this.spin.settled(0.004)) {
			const turns = Math.round(this.spin.target / TAU) * TAU;
			this.spin.value -= turns;
			this.spin.target -= turns;
		}
		const gaze = this.#gaze;
		const w = gaze?.w ?? 0;
		const a = this.#attendW;
		const lx = this.look[0] + (this.#attend[0] - this.look[0]) * a;
		const ly = this.look[1] + (this.#attend[1] - this.look[1]) * a;
		this.#lookX.step(dt, lx + ((gaze?.x ?? 0) - lx) * w);
		this.#lookY.step(dt, ly + ((gaze?.y ?? 0) - ly) * w);
		for (let i = 0; i < 3; i++) {
			const target = this.mouthTarget[i]!;
			const tau = target > this.mouth[i]! ? 0.035 : 0.1;
			this.mouth[i]! += (target - this.mouth[i]!) * (1 - Math.exp(-dt / tau));
		}
		this.#hiss += (this.hissTarget - this.#hiss) * (1 - Math.exp(-dt / 0.04));
		this.drops.forEach((drop, i) => {
			drop.target = this.thinking ? 1 : 0;
			drop.step(dt);
			// The second drop buds after the first.
			if (this.thinking && i === 1 && this.drops[0].value < 0.5) {
				drop.value = Math.min(drop.value, 0.02);
			}
		});
		const k = 1 - Math.exp(-dt * 3.5);
		for (let i = 0; i < 4; i++) this.phase[i]! += (this.phaseTarget[i]! - this.phase[i]!) * k;
		this.#stepWaves(dt, random, calm);
		this.#stepSlosh(dt, calm);
		this.#stepSwarm(dt, calm);
	}

	#stepWaves(dt: number, random: Random, calm: boolean) {
		// Still water is never quite still: now and then the surface shivers.
		if (!calm && this.time > this.#shiverAt) {
			this.ripple(0.06 + 0.12 * clamp(this.glow.value, 0, 1), random);
			this.#shiverAt = this.time + 0.8 + random() * 2.2;
		}
		const steps = Math.max(1, Math.ceil(dt / (1 / 240)));
		const h = dt / steps;
		for (let i = 0; i < 3; i++) {
			const omega = TAU * WAVE_HZ[i]!;
			const damping = 2 * WAVE_DAMPING[i]! * omega * (calm ? 4 : 1);
			for (let s = 0; s < steps; s++) {
				this.#waveVC[i]! += (-omega * omega * this.#waveC[i]! - damping * this.#waveVC[i]!) * h;
				this.#waveVS[i]! += (-omega * omega * this.#waveS[i]! - damping * this.#waveVS[i]!) * h;
				this.#waveC[i]! += this.#waveVC[i]! * h;
				this.#waveS[i]! += this.#waveVS[i]! * h;
			}
			this.#waveC[i] = clamp(this.#waveC[i]!, -WAVE_MAX, WAVE_MAX);
			this.#waveS[i] = clamp(this.#waveS[i]!, -WAVE_MAX, WAVE_MAX);
		}
	}

	#stepSlosh(dt: number, calm: boolean) {
		const last = this.#lastV ?? [this.vx, this.vy];
		this.#lastV = [this.vx, this.vy];
		// Acceleration, px/s² (a hard landing is far more; the light only feels so much).
		const ax = clamp((this.vx - last[0]) / Math.max(dt, 1e-3), -6000, 6000);
		const ay = clamp((this.vy - last[1]) / Math.max(dt, 1e-3), -6000, 6000);
		const omega = TAU * SLOSH_HZ;
		const K = omega * omega;
		const C = 2 * SLOSH_DAMPING * omega;
		const R = Math.max(this.radius, 1);
		// The light lags: it is pushed opposite the acceleration (y up for the shader).
		const fx = calm ? 0 : (-ax / R) * SLOSH_GAIN * K;
		const fy = calm ? 0 : (ay / R) * SLOSH_GAIN * K;
		const steps = Math.max(1, Math.ceil(dt / (1 / 120)));
		const h = dt / steps;
		for (let s = 0; s < steps; s++) {
			this.#sloshV[0]! += (fx / K - this.#slosh[0]!) * K * h - C * this.#sloshV[0]! * h;
			this.#sloshV[1]! += (fy / K - this.#slosh[1]!) * K * h - C * this.#sloshV[1]! * h;
			this.#slosh[0]! += this.#sloshV[0]! * h;
			this.#slosh[1]! += this.#sloshV[1]! * h;
		}
		this.#slosh[0] = clamp(this.#slosh[0]!, -SLOSH_MAX, SLOSH_MAX);
		this.#slosh[1] = clamp(this.#slosh[1]!, -SLOSH_MAX, SLOSH_MAX);
	}

	#stepSwarm(dt: number, calm: boolean) {
		const s = this.swarm;
		const p = this.phase;
		const face = this.pose;
		// Gathering eases in and out, and is over once Wisp is awake.
		const gatherGoal = this.company * this.gather * (1 - smooth((this.wake.value - 0.2) / 0.5));
		this.#gather += (gatherGoal - this.#gather) * (1 - Math.exp(-dt * 1.4));
		const gathering = this.#gather > 0.01 ? this.#gather : 0;
		s.gather = gathering;
		let mood: SwarmMood = "rest";
		if (gathering && this.wake.value < 0.3) mood = "gathering";
		else if (this.sleep > 0.5) mood = "sleepy";
		else if (p[2] > 0.5) mood = "thinking";
		else if (p[0] + p[1] > 0.5) mood = "listening";
		else if (p[3] > 0.5) mood = "speaking";
		else if (face === "happy" || face === "bang" || this.glow.value > 0.75) mood = "happy";
		s.mood = mood;
		s.level = mood === "listening" ? this.level : mood === "speaking" ? this.voice : 0;
		s.presence = this.company * smooth((this.wake.value - 0.6) / 0.4) * (1 - 0.6 * this.sleep);
		const R = this.radius * this.size.value;
		const cy = this.y - R;
		// Gathering round the little dot, they keep the size and reach of Wisp's full body.
		const reach = smooth(gathering / 0.12);
		this.#swarmR = R + (Math.max(this.radius, R) - R) * reach;
		// The mouth, for a firefly on its way in.
		const mouth = this.mouthPoint;
		s.aimGulp(mouth.x, mouth.y);
		s.step(dt, this.x, cy, this.#swarmR, calm);
		if (s.swallowed) {
			this.#cues.push("gulp");
			this.fizz.value = Math.max(this.fizz.value, 1);
			this.glow.kick(2.5);
			if (!calm) {
				this.squash.kick(-4);
				this.splash(Math.PI / 2, 0.35);
			}
		}
	}

	/** Holds an act's parts where the act wants them this frame. */
	#perform(random: Random, calm: boolean) {
		this.#actTilt = 0;
		this.#actGlow = 0;
		this.#gaze = undefined;
		const act = this.#act;
		if (!act) return;
		const tau = this.time - act.at;
		const was = act.was;
		act.was = tau;
		const passed = (at: number) => was < at && tau >= at;
		const duration = ACT_SECONDS[act.name];
		if (tau > duration) {
			this.#act = undefined;
			return;
		}
		const e = (a: number, b: number, c: number, d: number) => envelope(tau, a, b, c, d);
		// Reduced motion: the face acts, the body keeps still.
		const body = calm ? 0 : 1;
		switch (act.name) {
			case "blep": {
				const out = e(0.05, 0.22, 1.2, 1.5);
				this.tongue.target = out;
				this.joy.target = Math.max(this.joy.target, 0.55 * out);
				this.smile.target = Math.max(this.smile.target, 0.35);
				this.cock.target += 0.08 * act.dir * out * body;
				return;
			}
			case "yawn": {
				const open = e(0.35, 0.9, 1.6, 2.15);
				this.yawn.target = open;
				this.wink[0].target = this.wink[1].target = 0.92 * open;
				this.stand.target *= 1 + (0.12 * open - 0.05 * e(0, 0.3, 0.3, 0.6)) * body;
				this.cock.target += -0.1 * act.dir * open * body;
				this.wide.target = Math.min(this.wide.target, -0.1);
				if (passed(2.15)) this.blink(true);
				return;
			}
			case "sneeze": {
				// Ah… ah… (head back, eyes screwing up) … choo.
				const ah = e(0, 0.55, 0.55, 0.62);
				this.squint.target = Math.max(ah, e(0.55, 0.6, 0.9, 1.2));
				this.oh.target = Math.max(this.oh.target, 0.45 * ah);
				this.stand.target *= 1 + 0.1 * ah * body;
				this.cock.target += -0.14 * act.dir * ah * body;
				if (passed(0.57)) {
					this.#cues.push("sneeze");
					this.oh.value = 0.9;
					if (!calm) {
						this.squash.kick(-6);
						this.splash(Math.PI / 2 + 0.4 * act.dir, 0.8);
						this.tilt.kick(3 * act.dir);
					}
				}
				if (passed(1.25)) this.blink(true);
				return;
			}
			case "hiccup": {
				const hic = e(0, 0.06, 0.18, 0.4);
				this.wide.target = Math.max(this.wide.target, 0.6 * hic);
				this.oh.target = Math.max(this.oh.target, 0.4 * hic);
				return;
			}
			case "giggle": {
				const on = e(0, 0.12, 1, 1.25);
				this.squint.target = on;
				this.smile.target = 1;
				this.blush.target = Math.max(this.blush.target, 0.6 * on);
				const shake = Math.sin(tau * TAU * 9);
				this.mouthTarget[0] = Math.max(this.mouthTarget[0], on * (0.2 + 0.15 * shake));
				this.mouthTarget[1] = Math.max(this.mouthTarget[1], 0.8 * on);
				if (!calm && on > 0.2 && Math.floor(tau * 9) !== Math.floor(Math.max(0, was) * 9)) {
					this.splash(-Math.PI / 2, 0.18 * on);
				}
				return;
			}
			case "shake": {
				const on = e(0, 0.08, 0.7, 0.95);
				this.squint.target = 0.7 * on;
				this.#actTilt = calm ? 0 : 0.24 * on * Math.sin(tau * TAU * 6);
				if (!calm && Math.floor(tau * 12) !== Math.floor(Math.max(0, was) * 12)) {
					this.splash(random() * TAU, 0.35 * on);
				}
				if (passed(0.95)) this.blink();
				return;
			}
			case "spin": {
				this.joy.target = Math.max(this.joy.target, e(0.1, 0.3, 0.8, 1));
				if (passed(0.85)) this.star.kick(8);
				return;
			}
			case "hum": {
				const on = e(0, 0.35, 2.7, 3.2);
				this.hmm.target = 0.65 * on;
				this.joy.target = Math.max(this.joy.target, 0.75 * on);
				this.#actTilt = calm ? 0 : 0.09 * on * Math.sin(tau * TAU * 0.7);
				this.#actGlow = 0.15 * on;
				return;
			}
			case "gulp": {
				const wait = e(0, 0.15, 0.55, 0.7);
				this.oh.target = Math.max(this.oh.target, 0.55 * wait);
				this.wide.target = Math.max(this.wide.target, 0.4 * wait);
				const after = e(0.7, 0.85, 1.2, 1.4);
				this.joy.target = Math.max(this.joy.target, after);
				this.blush.target = Math.max(this.blush.target, 0.6 * after);
				return;
			}
			case "wink": {
				const shut = e(0.02, 0.1, 0.32, 0.5);
				this.wink[act.dir < 0 ? 0 : 1].target = shut;
				// The other eye stays open (and bright), or it isn't a wink.
				this.joy.target = Math.min(this.joy.target, 1 - shut);
				this.star.target = Math.max(this.star.target, 0.5 * shut);
				this.smile.target = Math.max(this.smile.target, 0.8);
				this.cock.target += 0.07 * act.dir * shut * body;
				return;
			}
			case "dizzy": {
				const on = e(0, 0.15, 1.4, 1.8);
				this.dizzy.target = on;
				this.#actTilt = calm ? 0 : 0.12 * on * Math.sin(tau * TAU * 1.3);
				this.oh.target = Math.max(this.oh.target, 0.25 * on);
				return;
			}
			case "bow": {
				const down = e(0.05, 0.35, 0.6, 0.95);
				this.stand.target *= 1 - 0.1 * down * body;
				this.#gaze = { x: 0, y: -0.75, w: down };
				this.joy.target = Math.max(this.joy.target, 0.6 * down);
				return;
			}
			case "stretch": {
				const up = e(0.05, 0.6, 0.9, 1.15);
				this.stand.target *= 1 + 0.2 * up * body;
				this.joy.target = Math.max(this.joy.target, up);
				if (!calm && passed(1.15)) {
					this.squash.kick(-5);
					this.splash(-Math.PI / 2, 0.6);
				}
				return;
			}
			case "sparkle": {
				const on = e(0, 0.12, 0.9, 1.2);
				this.star.target = Math.max(this.star.target, on);
				this.#actGlow = 0.25 * on;
				if (passed(0.05)) this.glint();
				return;
			}
			case "shy": {
				const on = e(0, 0.25, 1.4, 1.8);
				this.blush.target = Math.max(this.blush.target, on);
				this.brow.target = Math.min(this.brow.target, -0.35 * on);
				this.stand.target *= 1 - 0.06 * on * body;
				this.#gaze = { x: 0.5 * act.dir, y: -0.4, w: on };
				return;
			}
			case "wiggle": {
				const on = e(0, 0.1, 0.75, 1);
				this.#actTilt = calm ? 0 : 0.2 * on * Math.sin(tau * TAU * 3);
				this.joy.target = Math.max(this.joy.target, on);
				return;
			}
			default:
				return;
		}
	}

	/** Where its mouth is now, page px: a firefly flies in here. */
	get mouthPoint() {
		const R = this.radius * this.size.value;
		return { x: this.x, y: this.y - R * 0.75 };
	}

	/**
	 * Uniforms for a canvas centred on page point (ox, oy), `half` px from
	 * centre to edge.
	 */
	render(
		ox: number,
		oy: number,
		half: number,
		colors: { theme: number; accent: Rgb; ink: Rgb; glowA: Rgb; glowB: Rgb },
	): WispUniforms {
		const scale = this.size.value;
		const sy = clamp(this.squash.value * this.stand.value, 0.55, 1.5) * (1 + 0.022 * this.breath);
		const sx = 1 / Math.sqrt(Math.max(sy, 0.3));
		const R = this.radius * scale;
		const vx = (x: number) => (x - ox) / half;
		const vy = (y: number) => (oy - y) / half;
		const drop = (i: 0 | 1, dx: number): [number, number, number, number] => {
			const s = this.drops[i].value;
			const bob = Math.max(0, Math.sin(this.time * 6 - i * 1.2)) * 0.25 * R;
			const r = R * (i ? 0.17 : 0.22) * s;
			return [
				vx(this.x + this.dropSide * R * sx * (1 + dx)),
				vy(this.y - r - bob * s),
				r / half,
				Math.min(1, s * 1.4),
			];
		};
		const flies = this.#flies;
		const flyZ = this.#flyZ;
		this.swarm.views(this.#swarmR).forEach((fly, i) => {
			flies[i * 4] = vx(fly.x);
			flies[i * 4 + 1] = vy(fly.y);
			flies[i * 4 + 2] = fly.size / half;
			flies[i * 4 + 3] = fly.light;
			flyZ[i] = fly.z;
		});
		const blink = 1 - blinkLid(this.time - this.#blinkStart);
		const glint = (this.time - this.#glintAt) / 0.9;
		const spin = this.spin.value;
		return {
			time: this.time % 600,
			accent: colors.accent,
			ink: colors.ink,
			glowA: colors.glowA,
			glowB: colors.glowB,
			theme: colors.theme,
			body: [vx(this.x), vy(this.y - R * sy), (R * sx) / half, (R * sy) / half],
			tilt: this.tilt.value + this.cock.value + this.#actTilt,
			spin: Math.atan2(Math.sin(spin), Math.cos(spin)),
			look: [this.#lookX.y, this.#lookY.y],
			blink,
			lid: clamp(this.#lid, 0, 1),
			wink: [clamp(this.wink[0].value, 0, 1), clamp(this.wink[1].value, 0, 1)],
			smile: clamp(this.smile.value, 0, 1),
			frown: clamp(-this.smile.value, 0, 1),
			joy: clamp(this.joy.value, 0, 1),
			wide: clamp(this.wide.value, -0.3, 1.2),
			blush: clamp(this.blush.value, 0, 1),
			quiz: clamp(this.quiz.value, 0, 1),
			brow: clamp(this.brow.value, -1, 1),
			squint: clamp(this.squint.value, 0, 1),
			dizzy: clamp(this.dizzy.value, 0, 1),
			star: clamp(this.star.value, 0, 1),
			mouth: [
				clamp(this.mouth[0], 0, 1),
				clamp(this.mouth[1], 0, 1),
				clamp(this.mouth[2], 0, 1),
				clamp(this.#hiss, 0, 1),
			],
			oh: clamp(this.oh.value, 0, 1),
			cat: clamp(this.cat.value, 0, 1),
			tongue: clamp(this.tongue.value, 0, 1),
			yawn: clamp(this.yawn.value, 0, 1),
			hmm: clamp(this.hmm.value, 0, 1),
			glow: Math.max(0, this.glow.value + this.#actGlow),
			beat: this.beat * 0.6,
			wake: clamp(this.wake.value, 0, 1),
			sleep: clamp(this.sleep, 0, 1),
			ears: [clamp(this.lit.value, 0, 1), clamp(this.level, 0, 1)],
			voice: clamp(this.voice, 0, 1),
			waveC: [this.#waveC[0]!, this.#waveC[1]!, this.#waveC[2]!],
			waveS: [this.#waveS[0]!, this.#waveS[1]!, this.#waveS[2]!],
			slosh: [this.#slosh[0]!, this.#slosh[1]!],
			fizz: clamp(this.fizz.value, 0, 1),
			zzz: clamp(this.zzz.value, 0, 1),
			phase: [
				clamp(this.phase[0], 0, 1),
				clamp(this.phase[1], 0, 1),
				clamp(this.phase[2], 0, 1),
				clamp(this.phase[3], 0, 1),
			],
			dotA: drop(0, 0.45),
			dotB: drop(1, 1.05),
			flies,
			flyZ,
			perch: this.perched,
			glint: glint > 0 && glint < 1 ? glint : 0,
		};
	}
}
