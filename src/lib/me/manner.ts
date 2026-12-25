import type { WispMood } from "../wisp/protocol";

export interface Expression {
	gazeX: number;
	gazeY: number;
	lidLeft: number;
	lidRight: number;
	squint: number;
	open: number;
	wide: number;
	smile: number;
}

function seeded(seed: number): () => number {
	let state = seed >>> 0;
	return () => {
		state = (state + 0x6d2b79f5) >>> 0;
		let mixed = Math.imul(state ^ (state >>> 15), 1 | state);
		mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed;
		return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
	};
}

export type Doing = "away" | "resting" | "reading" | "listening" | "thinking" | "speaking";

export interface Cue {
	doing: Doing;
	mood: WispMood;
	visitor: { x: number; y: number };
	reading: { x: number; y: number };
	showing: { x: number; y: number } | undefined;
	mouth: { open: number; width: number };
	hearing: number;
	calm: boolean;
}

export interface Bearing {
	face: Expression;
	yaw: number;
	pitch: number;
	roll: number;
	lean: number;
	breath: number;
	brow: number;
	cheek: number;
}

const FEELING: Record<WispMood, { smile: number; brow: number; squint: number; roll: number }> = {
	neutral: { smile: 0.38, brow: 0, squint: 0, roll: 0 },
	happy: { smile: 0.74, brow: 0.2, squint: 0.35, roll: 0.02 },
	curious: { smile: 0.42, brow: 0.7, squint: 0, roll: 0.055 },
	thinking: { smile: 0.22, brow: 0.35, squint: 0.15, roll: -0.03 },
	surprised: { smile: 0.4, brow: 1, squint: 0, roll: 0 },
	shy: { smile: 0.62, brow: 0.15, squint: 0.3, roll: -0.06 },
	proud: { smile: 0.66, brow: 0.3, squint: 0.2, roll: 0.02 },
	laugh: { smile: 0.98, brow: 0.35, squint: 0.7, roll: 0.03 },
	sleepy: { smile: 0.3, brow: -0.1, squint: 0.1, roll: -0.03 },
	sad: { smile: 0.12, brow: 0.45, squint: 0.05, roll: -0.03 },
};

class Spring {
	value: number;
	#speed = 0;
	#stiffness: number;
	constructor(value: number, stiffness: number) {
		this.value = value;
		this.#stiffness = stiffness;
	}
	toward(target: number, dt: number): number {
		const damping = 2 * Math.sqrt(this.#stiffness);
		this.#speed += ((target - this.value) * this.#stiffness - this.#speed * damping) * dt;
		this.value += this.#speed * dt;
		return this.value;
	}
}

const BLINK_S = 0.17;
const clamp = (value: number, limit: number) => Math.min(limit, Math.max(-limit, value));

export class Manner {
	#random: () => number;
	#time = 0;
	#gazeX = new Spring(0, 900);
	#gazeY = new Spring(0, 900);
	#yaw = new Spring(0, 34);
	#pitch = new Spring(0, 34);
	#roll = new Spring(0, 16);
	#lean = new Spring(0, 9);
	#smile = new Spring(0.3, 30);
	#brow = new Spring(0, 60);
	#squint = new Spring(0, 40);
	#open = new Spring(0, 1600);
	#wide = new Spring(0.5, 700);
	#lids = new Spring(1, 60);
	#blinkAt = 2;
	#blinking = -1;
	#lookAt = { x: 0, y: 0 };
	#nextLook = 0;
	#nodAt = -10;
	#nodSize = 0;
	#nextNod = 3;
	#doing: Doing = "away";
	#emphasis = 0;
	#spokeFor = 0;

	constructor(seed = 11) {
		this.#random = seeded(seed);
	}

	nod(size = 1) {
		this.#nodAt = this.#time;
		this.#nodSize = size;
	}

	blink() {
		if (this.#blinking < 0) this.#blinking = 0;
	}

	#between = (from: number, to: number) => from + (to - from) * this.#random();

	#chooseLook(cue: Cue) {
		const { visitor, reading, showing } = cue;
		const eyes = { x: visitor.x, y: visitor.y };
		const chance = this.#random();
		switch (cue.doing) {
			case "reading":
				this.#lookAt = { x: reading.x + this.#between(-0.12, 0.12), y: reading.y };
				this.#nextLook = this.#between(0.4, 1.1);
				return;
			case "thinking":
				this.#lookAt = { x: this.#between(-0.95, -0.55), y: this.#between(-0.95, -0.55) };
				this.#nextLook = this.#between(0.7, 1.5);
				return;
			case "speaking":
				if (showing && chance < 0.42) {
					this.#lookAt = showing;
					this.#nextLook = this.#between(0.7, 1.4);
				} else if (chance > 0.84) {
					this.#lookAt = { x: this.#between(-0.7, 0.7), y: this.#between(-0.1, 0.45) };
					this.#nextLook = this.#between(0.35, 0.8);
				} else {
					this.#lookAt = eyes;
					this.#nextLook = this.#between(1.6, 3.4);
				}
				return;
			case "listening":
				this.#lookAt = { x: eyes.x + this.#between(-0.07, 0.07), y: eyes.y };
				this.#nextLook = this.#between(1.4, 3);
				return;
			default:
				if (showing && chance < 0.2) this.#lookAt = showing;
				else if (chance > 0.86)
					this.#lookAt = { x: this.#between(-0.8, 0.8), y: this.#between(-0.3, 0.4) };
				else this.#lookAt = { x: eyes.x + this.#between(-0.06, 0.06), y: eyes.y };
				this.#nextLook = this.#between(1.2, 3.6);
		}
	}

	step(elapsed: number, cue: Cue): Bearing {
		const steps = Math.max(1, Math.ceil(Math.min(elapsed, 0.1) / 0.012));
		const dt = Math.min(elapsed, 0.1) / steps;
		for (let i = 0; i < steps; i++) this.#advance(dt, cue);
		return this.#bearing(cue);
	}

	#advance(dt: number, cue: Cue) {
		this.#time += dt;
		if (cue.doing !== this.#doing) {
			if (cue.doing === "thinking" || this.#doing === "reading") this.blink();
			if (cue.doing === "thinking" && this.#doing !== "away") this.nod(0.7);
			this.#doing = cue.doing;
			this.#nextLook = 0;
		}
		this.#nextLook -= dt;
		if (this.#nextLook <= 0) {
			const before = this.#lookAt;
			this.#chooseLook(cue);
			const jump = Math.hypot(this.#lookAt.x - before.x, this.#lookAt.y - before.y);
			if (jump > 0.55 && this.#random() < 0.65) this.blink();
		}

		this.#blinkAt -= dt;
		if (this.#blinkAt <= 0 && cue.doing !== "away") {
			this.blink();
			const gap = cue.doing === "listening" ? 4.6 : cue.doing === "speaking" ? 2.7 : 3.8;
			this.#blinkAt = this.#random() < 0.14 ? 0.32 : gap * this.#between(0.5, 1.5);
		}
		if (this.#blinking >= 0) {
			this.#blinking += dt;
			if (this.#blinking > BLINK_S) this.#blinking = -1;
		}

		if (cue.doing === "listening") {
			this.#nextNod -= dt * (cue.hearing > 0.25 ? 1 : 0.35);
			if (this.#nextNod <= 0) {
				this.nod(this.#between(0.45, 1));
				this.#nextNod = this.#between(2.2, 4.6);
			}
		}

		const speaking = cue.doing === "speaking";
		this.#spokeFor = speaking ? this.#spokeFor + dt : 0;
		this.#emphasis += (cue.mouth.open - this.#emphasis) * Math.min(1, dt * 5);

		const feeling = FEELING[cue.mood];
		const { x, y } = this.#lookAt;
		this.#gazeX.toward(clamp(x, 1) - this.#yaw.value * 1.6, dt);
		this.#gazeY.toward(clamp(y, 1) - this.#pitch.value * 1.2, dt);
		const still = cue.calm ? 0.35 : 1;
		const sway = Math.sin(this.#time * 0.61) * 0.018 + Math.sin(this.#time * 1.07 + 1) * 0.012;
		const talk = speaking
			? Math.sin(this.#spokeFor * 2.1) * 0.03 + (this.#emphasis - 0.3) * 0.045
			: 0;
		this.#yaw.toward((clamp(x, 1) * 0.125 + sway) * still, dt);
		this.#pitch.toward(
			(clamp(y, 1) * 0.085 + talk) * still + (cue.doing === "reading" ? 0.045 : 0),
			dt,
		);
		this.#roll.toward(
			(feeling.roll +
				Math.sin(this.#time * 0.43) * 0.01 +
				(cue.doing === "listening" ? 0.035 : 0)) *
				still,
			dt,
		);
		this.#lean.toward(
			(cue.doing === "listening" ? 0.35 : 0) +
				(cue.showing ? -0.25 : 0) +
				Math.sin(this.#time * 0.37) * 0.12 * still,
			dt,
		);
		this.#smile.toward(
			speaking ? feeling.smile * 0.82 : cue.doing === "thinking" ? 0.24 : feeling.smile,
			dt,
		);
		const lift = speaking ? Math.max(0, this.#emphasis - 0.42) * 0.8 : 0;
		const attentive = cue.doing === "listening" ? 0.3 + cue.hearing * 0.35 : 0;
		this.#brow.toward(Math.max(feeling.brow, attentive) + lift, dt);
		this.#squint.toward(feeling.squint, dt);
		this.#open.toward(speaking ? cue.mouth.open : 0, dt);
		this.#wide.toward(speaking ? cue.mouth.width : 0.5, dt);
		const down = Math.max(0, clamp(y, 1)) * 0.34;
		this.#lids.toward(cue.doing === "away" ? 1 : down + (cue.mood === "sleepy" ? 0.3 : 0), dt);
	}

	#bearing(cue: Cue): Bearing {
		const blink =
			this.#blinking < 0 ? 0 : Math.sin(Math.PI * Math.min(1, this.#blinking / BLINK_S)) ** 0.7;
		const lid = Math.min(1, Math.max(this.#lids.value, blink));
		const nodding = this.#time - this.#nodAt;
		const nod =
			nodding < 0.95
				? Math.sin(nodding * 13) *
					Math.exp(-nodding * 3.4) *
					0.085 *
					this.#nodSize *
					(cue.calm ? 0.4 : 1)
				: 0;
		const smile = Math.max(0, this.#smile.value);
		const brow = this.#brow.value;
		return {
			face: {
				gazeX: clamp(this.#gazeX.value, 1),
				gazeY: clamp(this.#gazeY.value, 1),
				lidLeft: lid,
				lidRight: lid,
				squint: Math.max(0, this.#squint.value),
				open: Math.max(0, this.#open.value) * 0.85,
				wide: this.#wide.value,
				smile,
			},
			yaw: this.#yaw.value,
			pitch: this.#pitch.value + nod,
			roll: this.#roll.value,
			lean: this.#lean.value,
			breath: (Math.sin(this.#time * 1.45) * 0.5 + 0.5) * (cue.calm ? 0.4 : 1),
			brow,
			cheek: smile,
		};
	}
}
