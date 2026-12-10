import { Dyn, Spring, blinkLid, clamp, heartbeat, nextBlink, type Random } from "./motion";
import type { Rgb } from "./palette";
import type { WispMood } from "./protocol";

/**
 * Wisp's body: everything that makes it look alive from one frame to the
 * next, with no DOM. `life.ts` decides what it does; this is how it moves.
 *
 * Wisp is a full stop come alive: one drop of glass with a face, and nothing
 * else (no limbs, no tail). Everything it says, it says with that drop.
 *
 * - Springs for the things a body does all at once: grow and shrink, squash
 *   and stretch (keeping its volume), lean, smile, widen its eyes, blush.
 * - Autonomic life: random blinks (sometimes double), breathing, and a
 *   lub-dub heart whose rate follows its excitement.
 * - The face: where it looks (second-order dynamics, so the eyes dart and
 *   settle), its mouth (driven by the real speech), lids that droop when
 *   it is sleepy.
 * - Poses held by the body itself: a question cocks its head with one eye
 *   raised (`?`), a start stretches it up tall (`!`), listening tilts its
 *   head to the visitor, shyness sinks it a little.
 * - Ears: while the microphone is open, light gathers just inside the rim of
 *   the glass and swells with the visitor's voice (`lit`, `level`).
 * - Thinking: two drops bud beside it, so Wisp and its drops read as an
 *   ellipsis on the line: `…`.
 * - Waking: `wake` runs from 0, an ink full stop that matches the headline,
 *   to 1, living glass. The shader sweeps a gloss across the dot as it goes.
 *
 * `render()` turns it into the shader's uniforms for a canvas centred at a
 * page point. Units are CSS pixels with y down until then.
 */

export type CreatureFace = WispMood | "bored" | "excited";

export type PoseName = "rest" | "happy" | "ask" | "bang" | "hush" | "sleepy" | "listen" | "think";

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
	smile: number;
	wide: number;
	blush: number;
	glow: number;
	/** Lids lowered, 0 open – 1 shut. */
	lid: number;
	pose: PoseName;
	/** Heart rate. */
	bpm: number;
}

export const FACES: Readonly<Record<CreatureFace, FaceTraits>> = {
	neutral: { smile: 0, wide: 0, blush: 0, glow: 0.35, lid: 0, pose: "rest", bpm: 64 },
	happy: { smile: 1, wide: 0, blush: 0.35, glow: 0.6, lid: 0, pose: "happy", bpm: 78 },
	laugh: { smile: 1, wide: 0.1, blush: 0.55, glow: 0.8, lid: 0, pose: "happy", bpm: 92 },
	curious: { smile: 0, wide: 0.35, blush: 0, glow: 0.45, lid: 0, pose: "ask", bpm: 70 },
	thinking: { smile: 0, wide: 0, blush: 0, glow: 0.55, lid: 0.12, pose: "think", bpm: 66 },
	surprised: { smile: 0, wide: 1, blush: 0, glow: 0.7, lid: 0, pose: "bang", bpm: 96 },
	shy: { smile: 0.6, wide: 0, blush: 0.95, glow: 0.4, lid: 0.18, pose: "hush", bpm: 76 },
	proud: { smile: 0.7, wide: 0, blush: 0.2, glow: 0.7, lid: 0.1, pose: "happy", bpm: 72 },
	sleepy: { smile: 0, wide: 0, blush: 0, glow: 0.14, lid: 0.6, pose: "sleepy", bpm: 52 },
	sad: { smile: 0, wide: 0, blush: 0, glow: 0.2, lid: 0.3, pose: "hush", bpm: 58 },
	bored: { smile: 0, wide: 0, blush: 0, glow: 0.22, lid: 0.32, pose: "sleepy", bpm: 56 },
	excited: { smile: 0.7, wide: 0.55, blush: 0.3, glow: 0.9, lid: 0, pose: "bang", bpm: 100 },
};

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
	look: [number, number];
	blink: number;
	smile: number;
	wide: number;
	blush: number;
	/** One eye raised, the other narrowed (a `?` face), 0–1. */
	quiz: number;
	/** Open, wide, round. */
	mouth: [number, number, number];
	glow: number;
	beat: number;
	wake: number;
	/** Ears open (0–1) and the visitor's voice (0–1). */
	ears: [number, number];
	/** Thinking drops: xy, radius, alpha. */
	dotA: [number, number, number, number];
	dotB: [number, number, number, number];
	/** Contact shadow, while standing on something. */
	perch: number;
	/** Gloss sweep for a glint (0 none, rising through 1). */
	glint: number;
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
	readonly smile = new Spring(0, 260, 16);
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
	#lookX = new Dyn(7, 1, 0);
	#lookY = new Dyn(7, 1, 0);
	/** Where it looks, -1–1 each way (y up); [0, 0.1] is the visitor, just above the screen. */
	look: [number, number] = [0, 0.1];
	/** Lids lowered by mood (0 open – 1 shut), on top of blinking. */
	lid = 0;
	#lid = 0;
	/** The visitor's voice, 0–1, while listening. */
	level = 0;
	mouthTarget: [number, number, number] = [0, 0.5, 0];
	readonly mouth: [number, number, number] = [0, 0.5, 0];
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
	#poseUntil = 0;
	#afterPose: PoseName = "rest";
	/** The side a `?` cocks its head to; each new question tries the other. */
	#side = 1;
	#blinkStart = Number.NEGATIVE_INFINITY;
	#blinkAt = 1.5;
	#doubleBlink = false;
	#glintAt = Number.NEGATIVE_INFINITY;

	constructor(radius = 24) {
		this.radius = radius;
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

	/** Look at a page point, or at the visitor (null). */
	lookAt(point: { x: number; y: number } | null) {
		if (!point) {
			this.look = [0, 0.1];
			return;
		}
		const cx = this.x;
		const cy = this.y - this.radius;
		const dx = point.x - cx;
		const dy = point.y - cy;
		const d = Math.hypot(dx, dy) || 1;
		const reach = clamp(d / 260, 0, 1);
		this.look = [(dx / d) * reach, (-dy / d) * reach];
	}

	/** A start: a squash, eyes wide, and it shoots up tall, a `!`. */
	startle(strength = 1) {
		this.squash.kick(-6 * strength);
		this.wide.kick(14 * strength);
		this.setPose("bang", 0.7);
	}

	blink(double = false) {
		this.#blinkStart = this.time;
		this.#doubleBlink = double;
	}

	glint() {
		this.#glintAt = this.time;
	}

	step(dt: number, random: Random, calm = false) {
		this.time += dt;
		const t = this.time;
		if (this.#poseUntil && t > this.#poseUntil) {
			this.#poseUntil = 0;
			this.pose = this.#afterPose;
		}
		this.breath = calm ? 0 : Math.sin((t / 3.4) * Math.PI * 2);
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
		for (const spring of [
			this.size,
			this.squash,
			this.tilt,
			this.smile,
			this.wide,
			this.blush,
			this.glow,
			this.wake,
			this.lit,
			this.cock,
			this.quiz,
			this.stand,
		]) {
			spring.step(dt);
		}
		this.#lookX.step(dt, this.look[0]);
		this.#lookY.step(dt, this.look[1]);
		for (let i = 0; i < 3; i++) {
			const target = this.mouthTarget[i]!;
			const tau = target > this.mouth[i]! ? 0.035 : 0.1;
			this.mouth[i]! += (target - this.mouth[i]!) * (1 - Math.exp(-dt / tau));
		}
		this.drops.forEach((drop, i) => {
			drop.target = this.thinking ? 1 : 0;
			drop.step(dt);
			// The second drop buds after the first.
			if (this.thinking && i === 1 && this.drops[0].value < 0.5) {
				drop.value = Math.min(drop.value, 0.02);
			}
		});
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
		const blink = 1 - blinkLid(this.time - this.#blinkStart);
		const glint = (this.time - this.#glintAt) / 0.7;
		return {
			time: this.time % 600,
			accent: colors.accent,
			ink: colors.ink,
			glowA: colors.glowA,
			glowB: colors.glowB,
			theme: colors.theme,
			body: [vx(this.x), vy(this.y - R * sy), (R * sx) / half, (R * sy) / half],
			tilt: this.tilt.value + this.cock.value,
			look: [this.#lookX.y, this.#lookY.y],
			blink: Math.max(blink, this.#lid),
			smile: clamp(this.smile.value, 0, 1),
			wide: clamp(this.wide.value, -0.3, 1.2),
			blush: clamp(this.blush.value, 0, 1),
			quiz: clamp(this.quiz.value, 0, 1),
			mouth: [clamp(this.mouth[0], 0, 1), clamp(this.mouth[1], 0, 1), clamp(this.mouth[2], 0, 1)],
			glow: Math.max(0, this.glow.value),
			beat: this.beat * 0.6,
			wake: clamp(this.wake.value, 0, 1),
			ears: [clamp(this.lit.value, 0, 1), clamp(this.level, 0, 1)],
			dotA: drop(0, 0.45),
			dotB: drop(1, 1.05),
			perch: this.perched,
			glint: glint > 0 && glint < 1 ? glint : 0,
		};
	}
}
