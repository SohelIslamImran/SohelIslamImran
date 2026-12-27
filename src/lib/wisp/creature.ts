import { Echo } from "./echo";
import { Swarm, type SwarmMood } from "./fireflies";
import { Dyn, Spring, blinkLid, clamp, heartbeat, nextBlink, type Random } from "./motion";
import type { Rgb } from "./palette";
import type { WispMood } from "./protocol";

export type CreatureFace = WispMood | "bored" | "excited";

export type PoseName = "rest" | "happy" | "ask" | "bang" | "hush" | "sleepy" | "listen" | "think";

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
	cock: number;
	quiz: number;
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
	joy: number;
	wide: number;
	blush: number;
	glow: number;
	lid: number;
	brow: number;
	star: number;
	cat: number;
	oh: number;
	pose: PoseName;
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

export type CreatureCue = "sneeze" | "hiccup" | "gulp";

export const ACT_SECONDS: Readonly<Record<CreatureAct, number>> = {
	blep: 1.6,
	yawn: 2.4,
	sneeze: 2.65,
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

export type PhaseWeights = [number, number, number, number];

export interface WispUniforms {
	time: number;
	accent: Rgb;
	ink: Rgb;
	glowA: Rgb;
	glowB: Rgb;
	theme: number;
	body: [number, number, number, number];
	tilt: number;
	spin: number;
	look: [number, number];
	blink: number;
	lid: number;
	wink: [number, number];
	smile: number;
	frown: number;
	joy: number;
	wide: number;
	blush: number;
	quiz: number;
	brow: number;
	squint: number;
	dizzy: number;
	star: number;
	mouth: [number, number, number, number];
	oh: number;
	cat: number;
	tongue: number;
	yawn: number;
	hmm: number;
	glow: number;
	beat: number;
	wake: number;
	sleep: number;
	ears: [number, number];
	voice: number;
	load: number;
	waveC: [number, number, number];
	waveS: [number, number, number];
	slosh: [number, number];
	fizz: number;
	zzz: number;
	phase: PhaseWeights;
	dotA: [number, number, number, number];
	dotB: [number, number, number, number];
	flies: Float32Array;
	flyZ: Float32Array;
	perch: number;
	glint: number;
	buds: [number, number];
	echo?: Float32Array;
	trace: [number, number];
}

export const FIREFLIES = 5;

const WAVE_HZ = [2.6, 4.4, 6.5] as const;
const WAVE_DAMPING = [0.11, 0.13, 0.16] as const;
const WAVE_SHARE = [1, 0.62, 0.38] as const;
const WAVE_MAX = 0.17;
const SLOSH_HZ = 1.4;
const SLOSH_DAMPING = 0.38;
const SLOSH_GAIN = 0.075;
const SLOSH_MAX = 0.3;

const TAU = Math.PI * 2;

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
	radius: number;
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
	readonly lit = new Spring(0, 80, 16);
	readonly drops = [new Spring(0, 140, 14), new Spring(0, 140, 14)] as const;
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
	readonly spin = new Spring(0, 40, 11);
	readonly wink = [new Spring(0, 420, 26), new Spring(0, 420, 26)] as const;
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
	#lookX = new Dyn(5.5, 0.82, 0.25);
	#lookY = new Dyn(5.5, 0.82, 0.25);
	#attend: [number, number] = [0, 0];
	#attendW = 0;
	look: [number, number] = [0, 0.1];
	lid = 0;
	#lid = 0;
	level = 0;
	voice = 0;
	load = 0.04;
	sleep = 0;
	company = 1;
	gather = 0;
	#gather = 0;
	#swarmR = 1;
	mouthTarget: [number, number, number] = [0, 0.5, 0];
	readonly mouth: [number, number, number] = [0, 0.5, 0];
	hissTarget = 0;
	#hiss = 0;
	bpm = 64;
	beat = 0;
	#beatPhase = 0;
	breath = 0;
	perched = 1;
	thinking = false;
	dropSide = 1;
	pose: PoseName = "rest";
	phaseTarget: PhaseWeights = [0, 0, 0, 0];
	readonly phase: PhaseWeights = [0, 0, 0, 0];
	readonly swarm: Swarm;
	readonly echo = new Echo();
	#poseUntil = 0;
	#afterPose: PoseName = "rest";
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
	#buds: [number, number] = [0, 0];
	#actTilt = 0;
	#actGlow = 0;
	#gaze: { x: number; y: number; w: number } | undefined;
	#calm = false;
	#cues: CreatureCue[] = [];
	readonly #flies = new Float32Array(FIREFLIES * 4);
	readonly #flyZ = new Float32Array(FIREFLIES);

	constructor(radius = 24, random: Random = Math.random) {
		this.radius = radius;
		this.swarm = new Swarm(FIREFLIES, random);
	}

	setPose(name: PoseName, seconds = 0, then?: PoseName) {
		if (name === "ask" && this.pose !== "ask") this.#side = -this.#side;
		this.pose = name;
		this.#poseUntil = seconds ? this.time + seconds : 0;
		if (then) this.#afterPose = then;
	}

	setRestingPose(name: PoseName) {
		this.#afterPose = name;
		if (!this.#poseUntil) this.pose = name;
	}

	get holdingPose() {
		return this.#poseUntil > 0;
	}

	get acting(): CreatureAct | undefined {
		return this.#act?.name;
	}

	lookAt(point: { x: number; y: number } | null) {
		this.look = point ? this.#lookToward(point) : [0, 0.1];
	}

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
		const reach = smooth(clamp(d / 260, 0, 1)) * 0.85 + clamp(d / 260, 0, 1) * 0.15;
		return [(dx / d) * reach, (-dy / d) * reach];
	}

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
		if (this.#calm) return;
		this.#glintAt = this.time;
	}

	splash(angle: number, strength = 1) {
		for (let i = 0; i < 3; i++) {
			const k = i + 2;
			const omega = TAU * WAVE_HZ[i]!;
			const impulse = strength * 0.075 * omega * WAVE_SHARE[i]!;
			this.#waveVC[i]! += impulse * Math.cos(k * angle);
			this.#waveVS[i]! += impulse * Math.sin(k * angle);
		}
	}

	ripple(strength = 0.3, random: Random = Math.random) {
		this.splash(random() * TAU, strength);
	}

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

	drainCues(): CreatureCue[] {
		if (!this.#cues.length) return [];
		const cues = this.#cues;
		this.#cues = [];
		return cues;
	}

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
		this.squint.target = 0;
		this.dizzy.target = 0;
		this.tongue.target = 0;
		this.yawn.target = 0;
		this.hmm.target = this.thinking ? 0.55 : 0;
		this.fizz.target = calm ? 0 : clamp((this.glow.value + this.#actGlow - 0.75) * 2, 0, 0.6);
		this.zzz.target = this.sleep > 0.4 && this.wake.value > 0.9 ? 1 : 0;
		this.wink[0].target = 0;
		this.wink[1].target = 0;
		this.#perform(random, calm);
		for (const spring of this.#springs) spring.step(dt);
		if (Math.abs(this.spin.target) >= TAU - 1e-6 && this.spin.settled(0.004)) {
			const turns = Math.round(this.spin.target / TAU) * TAU;
			this.spin.value -= turns;
			this.spin.target -= turns;
		}
		const echo = this.echo;
		if (echo.active && !echo.dreaming && !calm) {
			this.#gaze = { x: clamp(echo.focus * 0.8, -1, 1), y: 0.94, w: echo.opacity };
			this.#actTilt -= echo.focus * 0.13 * echo.opacity;
			this.#actGlow += 0.38 * echo.opacity;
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
			if (this.thinking && i === 1 && this.drops[0].value < 0.5) {
				drop.value = Math.min(drop.value, 0.02);
			}
		});
		const k = 1 - Math.exp(-dt * (calm ? 0.3 : 3.5));
		for (let i = 0; i < 4; i++) this.phase[i]! += (this.phaseTarget[i]! - this.phase[i]!) * k;
		this.#stepWaves(dt, random, calm);
		this.#stepSlosh(dt, calm);
		this.#stepSwarm(dt, calm);
	}

	#stepWaves(dt: number, random: Random, calm: boolean) {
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
		const ax = clamp((this.vx - last[0]) / Math.max(dt, 1e-3), -6000, 6000);
		const ay = clamp((this.vy - last[1]) / Math.max(dt, 1e-3), -6000, 6000);
		const omega = TAU * SLOSH_HZ;
		const K = omega * omega;
		const C = 2 * SLOSH_DAMPING * omega;
		const R = Math.max(this.radius, 1);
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
		const reach = smooth(gathering / 0.12);
		this.#swarmR = R + (Math.max(this.radius, R) - R) * reach;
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

	#perform(random: Random, calm: boolean) {
		this.#buds[0] = this.#buds[1] = 0;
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
				if (!calm) {
					const left = e(0.57, 0.92, 1.64, 2.03);
					const right = e(0.69, 1.08, 1.97, 2.4);
					this.#buds[0] = left;
					this.#buds[1] = right;
					this.#gaze = { x: smooth((tau - 1.3) / 0.38) * 2 - 1, y: 0.69, w: Math.max(left, right) };
					this.wide.target = Math.max(this.wide.target, 0.68 * right);
					if (passed(2.03) || passed(2.4)) this.splash(Math.PI / 2, 0.52);
				}
				if (passed(2.43)) this.blink(true);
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

	get mouthPoint() {
		const R = this.radius * this.size.value;
		return { x: this.x, y: this.y - R * 0.75 };
	}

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
			load: clamp(this.load, 0, 1),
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
			echo: this.#calm ? undefined : this.echo.path,
			trace: [this.echo.progress, this.#calm ? 0 : this.echo.opacity],
			buds: this.#buds,
			glint: glint > 0 && glint < 1 ? glint : 0,
		};
	}
}
