import { createRenderer, type Renderer } from "../../../src/components/wisp/renderer";
import {
	Creature,
	FACES,
	type CreatureAct,
	type CreatureFace,
	type PhaseWeights,
} from "../../../src/lib/wisp/creature";
import { clamp } from "../../../src/lib/wisp/motion";
import { hslToRgb, palettesFor, type PaletteKey, type Rgb } from "../../../src/lib/wisp/palette";

const CANVAS_RADII = 5.4;

const TINT: Record<CreatureFace, PaletteKey> = {
	neutral: "rest",
	happy: "happy",
	curious: "curious",
	thinking: "thinking",
	surprised: "surprised",
	shy: "shy",
	proud: "proud",
	laugh: "laugh",
	sleepy: "sleepy",
	sad: "sad",
	bored: "rest",
	excited: "happy",
};

export type Phase = "idle" | "listening" | "thinking" | "speaking";

const PHASE: Record<Phase, PhaseWeights> = {
	idle: [0, 0, 0, 0],
	listening: [1, 0, 0, 0],
	thinking: [0, 0, 1, 0],
	speaking: [0, 0, 0, 1],
};

export interface Point {
	x: number;
	y: number;
}

const VOWEL = /[aeiouyAEIOUY]/u;
const ROUND = /[ouwOUW]/u;

export class Body {
	readonly creature: Creature;
	readonly canvas: HTMLCanvasElement;
	readonly #renderer: Renderer | undefined;
	radius: number;
	#size = 0;
	#target: Point;
	#home: Point;
	#face: CreatureFace = "neutral";
	#faceUntil = 0;
	#rest: CreatureFace = "neutral";
	phase: Phase = "idle";
	#speech: { text: string; at: number; dur: number } | undefined;
	#accent: Rgb = hslToRgb(190, 0.7, 0.62);
	#accentGoal: Rgb = this.#accent;
	#palettes = palettesFor(this.#accent);
	readonly glowA: Rgb = [0.5, 0.8, 1];
	readonly glowB: Rgb = [0.6, 0.9, 1];
	#swim = { stiffness: 18, damping: 7.5, max: 1400 };
	#thrown = false;
	held = false;
	#wanderSeed = Math.random() * 100;
	hovered = false;
	calm = false;
	asleep = false;
	nextActAt = 6;
	#lastAct: CreatureAct | undefined;

	constructor(parent: HTMLElement, radius: number, at: Point) {
		this.radius = radius;
		this.creature = new Creature(radius);
		this.creature.x = at.x;
		this.creature.y = at.y;
		this.#target = { ...at };
		this.#home = { ...at };
		this.canvas = document.createElement("canvas");
		this.canvas.className = "wisp-canvas";
		this.canvas.setAttribute("aria-hidden", "true");
		parent.append(this.canvas);
		this.#renderer = createRenderer(this.canvas);
		this.#resize();
	}

	get ok() {
		return !!this.#renderer && !this.#renderer.failed;
	}

	get center(): Point {
		const R = this.radius * this.creature.size.value;
		return { x: this.creature.x, y: this.creature.y - R };
	}

	get mouth(): Point {
		return this.creature.mouthPoint;
	}

	get face() {
		return this.#face;
	}

	get speaking() {
		return !!this.#speech;
	}

	get moving() {
		return Math.hypot(this.creature.vx, this.creature.vy) > 60;
	}

	setRadius(radius: number) {
		if (Math.abs(radius - this.radius) < 0.5) return;
		this.radius = radius;
		this.creature.radius = radius;
		this.#resize();
	}

	#resize() {
		const size = Math.round(this.radius * CANVAS_RADII);
		if (size === this.#size) return;
		this.#size = size;
		this.canvas.style.width = this.canvas.style.height = `${size}px`;
		this.#renderer?.resize(size, Math.min(window.devicePixelRatio || 1, 2));
	}

	setAccent(hue: number) {
		this.#accentGoal = hslToRgb(hue, 0.72, 0.62);
	}

	goTo(point: Point, mode: "swim" | "dart" | "drift" = "swim") {
		if (this.calm && !this.held) {
			this.place(point);
			return;
		}
		this.#target = { ...point };
		this.#thrown = false;
		this.#swim =
			mode === "dart"
				? { stiffness: 30, damping: 9.5, max: 2200 }
				: mode === "drift"
					? { stiffness: 5, damping: 4.2, max: 500 }
					: { stiffness: 16, damping: 7.2, max: 1500 };
	}

	setHome(point: Point) {
		this.#home = { ...point };
	}

	get home() {
		return this.#home;
	}

	get target() {
		return this.#target;
	}

	place(point: Point) {
		this.creature.x = this.#target.x = point.x;
		this.creature.y = this.#target.y = point.y;
		this.creature.vx = this.creature.vy = 0;
	}

	throw(vx: number, vy: number) {
		this.creature.vx = vx;
		this.creature.vy = vy;
		this.#thrown = true;
	}

	feel(face: CreatureFace, seconds = 0) {
		if (seconds > 0) {
			this.#face = face;
			this.#faceUntil = this.creature.time + seconds;
		} else {
			this.#rest = face;
			if (!this.#faceUntil) this.#face = face;
		}
	}

	act(name: CreatureAct, dir = 1) {
		if (this.calm && name !== "gulp") return false;
		const done = this.creature.act(name, dir);
		if (done) this.#lastAct = name;
		return done;
	}

	swallow() {
		const c = this.creature;
		c.oh.kick(8);
		c.squash.kick(-5);
		c.glow.kick(3);
		c.fizz.value = 1;
		c.splash(Math.PI / 2, 0.5);
		c.glint();
	}

	say(text: string, seconds: number) {
		this.#speech = { text, at: this.creature.time, dur: seconds };
	}

	hush() {
		this.#speech = undefined;
	}

	lookAt(point: Point | null) {
		this.creature.lookAt(point);
	}

	#idleAct(random: () => number) {
		const t = this.creature.time;
		if (this.calm || this.asleep || this.#speech || this.phase !== "idle" || this.held) return;
		if (t < this.nextActAt) return;
		const pool: CreatureAct[] = [
			"blep",
			"wink",
			"hum",
			"wiggle",
			"stretch",
			"sparkle",
			"spin",
			"shake",
		];
		if (new Date().getHours() >= 23 || new Date().getHours() < 5) pool.push("yawn", "yawn");
		const choices = pool.filter((a) => a !== this.#lastAct);
		this.act(choices[Math.floor(random() * choices.length)]!, random() < 0.5 ? -1 : 1);
		this.nextActAt = t + 7 + random() * 9;
	}

	#mouth(t: number) {
		const c = this.creature;
		const s = this.#speech;
		if (!s) {
			c.mouthTarget = [0, 0.5, 0];
			c.voice = Math.max(0, c.voice - 0.05);
			return;
		}
		const k = (t - s.at) / s.dur;
		if (k >= 1) {
			this.#speech = undefined;
			c.mouthTarget = [0, 0.5, 0];
			return;
		}
		const i = Math.floor(k * s.text.length);
		const ch = s.text[i] ?? " ";
		const wobble = 0.5 + 0.5 * Math.sin(t * 23 + i);
		const open =
			ch === " " || /[.,—]/u.test(ch)
				? 0.04
				: VOWEL.test(ch)
					? 0.45 + 0.3 * wobble
					: 0.18 + 0.12 * wobble;
		const round = ROUND.test(ch) ? 0.8 : 0.1;
		c.mouthTarget = [open, 0.5 - round * 0.3, round];
		c.voice = 0.35 + 0.3 * wobble;
	}

	#express(dt: number) {
		const c = this.creature;
		if (this.#faceUntil && c.time > this.#faceUntil) {
			this.#faceUntil = 0;
			this.#face = this.#rest;
		}
		let face = this.#face;
		if (face === "neutral" && this.hovered) face = "happy";
		if (this.asleep) face = "sleepy";
		const tr = FACES[face];
		const speaking = !!this.#speech;
		c.smile.target = tr.smile * (1 - Math.min(1, c.mouth[0] * 1.5));
		c.wide.target = tr.wide + (this.phase === "listening" ? 0.1 : 0);
		c.blush.target = tr.blush + (this.hovered ? 0.35 : 0);
		c.joy.target = tr.joy * (speaking ? 0.5 : 1);
		c.brow.target = tr.brow + (this.phase === "thinking" ? 0.2 : 0);
		c.star.target = tr.star;
		c.cat.target = speaking ? 0 : tr.cat;
		c.oh.target = speaking ? 0 : tr.oh;
		c.glow.target = tr.glow + (speaking ? c.voice * 0.6 : 0);
		c.lid = tr.lid;
		c.bpm = tr.bpm;
		c.thinking = this.phase === "thinking";
		c.phaseTarget = PHASE[speaking ? "speaking" : this.phase];
		c.sleep += ((this.asleep ? 1 : 0) - c.sleep) * (1 - Math.exp(-dt * 1.5));
		c.lit.target = this.phase === "listening" ? 1 : 0;
		c.setRestingPose(
			this.phase === "listening" ? "listen" : this.phase === "thinking" ? "think" : tr.pose,
		);
		const k = 1 - Math.exp(-dt * 2.2);
		const pal = this.#palettes[TINT[face]];
		const key = speaking && face === "neutral" ? this.#palettes.speaking : pal;
		for (let i = 0; i < 3; i++) {
			this.#accent[i]! += (this.#accentGoal[i]! - this.#accent[i]!) * k * 0.5;
			this.glowA[i]! += (key.a[i]! - this.glowA[i]!) * k;
			this.glowB[i]! += (key.b[i]! - this.glowB[i]!) * k;
		}
		if (Math.random() < dt * 2) this.#palettes = palettesFor(this.#accent);
	}

	#move(dt: number, bounds: { w: number; h: number }) {
		const c = this.creature;
		if (this.held) return;
		const R = this.radius;
		if (this.#thrown) {
			c.vx *= Math.exp(-dt * 1.6);
			c.vy *= Math.exp(-dt * 1.6);
			c.vy -= 40 * dt;
			c.x += c.vx * dt;
			c.y += c.vy * dt;
			if (c.x < R * 1.2 || c.x > bounds.w - R * 1.2) {
				c.vx = -c.vx * 0.7;
				c.x = clamp(c.x, R * 1.2, bounds.w - R * 1.2);
				c.splash(0, 0.8);
				c.squash.kick(-4);
			}
			if (c.y < R * 2.4 || c.y > bounds.h - R * 0.4) {
				c.vy = -c.vy * 0.7;
				c.y = clamp(c.y, R * 2.4, bounds.h - R * 0.4);
				c.splash(Math.PI / 2, 0.8);
				c.squash.kick(5);
			}
			if (Math.hypot(c.vx, c.vy) < 60) {
				this.#thrown = false;
				this.#target = { x: c.x, y: c.y };
			}
			return;
		}
		const t = c.time;
		const amp = this.calm ? 0 : R * 0.35;
		const wx = this.#target.x + Math.sin(t * 0.37 + this.#wanderSeed) * amp;
		const wy =
			this.#target.y +
			Math.sin(t * 0.53 + this.#wanderSeed * 2) * amp * 0.8 +
			Math.sin(t * 1.1) * R * 0.06;
		const { stiffness, damping, max } = this.#swim;
		c.vx += ((wx - c.x) * stiffness - c.vx * damping) * dt;
		c.vy += ((wy - c.y) * stiffness - c.vy * damping) * dt;
		const speed = Math.hypot(c.vx, c.vy);
		if (speed > max) {
			c.vx *= max / speed;
			c.vy *= max / speed;
		}
		c.x += c.vx * dt;
		c.y += c.vy * dt;
		c.tilt.target = clamp(c.vx / 2400, -0.25, 0.25);
	}

	step(dt: number, bounds: { w: number; h: number }) {
		const c = this.creature;
		this.#move(dt, bounds);
		this.#express(dt);
		this.#mouth(c.time);
		this.#idleAct(Math.random);
		c.perched = 0;
		c.step(dt, Math.random, this.calm);
	}

	draw() {
		const c = this.creature;
		const half = this.#size / 2;
		const R = this.radius * c.size.value;
		const ox = c.x;
		const oy = c.y - R;
		this.canvas.style.transform = `translate3d(${(ox - half).toFixed(2)}px, ${(oy - half).toFixed(2)}px, 0)`;
		const u = c.render(ox, oy, half, {
			theme: 0,
			accent: this.#accent,
			ink: [0.92, 0.96, 1],
			glowA: this.glowA,
			glowB: this.glowB,
		});
		this.#renderer?.render(u);
	}

	hit(p: Point, slack = 1.25) {
		const ctr = this.center;
		return Math.hypot(p.x - ctr.x, p.y - ctr.y) < this.radius * this.creature.size.value * slack;
	}
}
