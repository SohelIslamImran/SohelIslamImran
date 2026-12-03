/**
 * Small motion toolkit for the life engine: damped springs, smooth noise, and
 * the random timing that keeps blinks and glances from looking scheduled.
 */

export class Spring {
	value: number;
	velocity = 0;
	target: number;

	constructor(
		value: number,
		public stiffness = 120,
		public damping = 14,
	) {
		this.value = value;
		this.target = value;
	}

	/** Semi-implicit Euler with fixed sub-steps: stable for any frame time. */
	step(dt: number): number {
		const steps = Math.max(1, Math.ceil(dt / (1 / 120)));
		const h = dt / steps;
		for (let i = 0; i < steps; i++) {
			const force = (this.target - this.value) * this.stiffness - this.velocity * this.damping;
			this.velocity += force * h;
			this.value += this.velocity * h;
		}
		return this.value;
	}

	kick(impulse: number) {
		this.velocity += impulse;
	}

	settled(epsilon = 0.001): boolean {
		return Math.abs(this.target - this.value) < epsilon && Math.abs(this.velocity) < epsilon * 10;
	}
}

/** Exponential approach, frame-rate independent. `rate` is per second. */
export function approach(current: number, target: number, rate: number, dt: number): number {
	return target + (current - target) * Math.exp(-rate * dt);
}

function hash(n: number): number {
	const x = Math.sin(n * 127.1 + 311.7) * 43_758.545_312_3;
	return x - Math.floor(x);
}

/** Smooth 1D value noise in [-1, 1]. */
export function noise1(t: number, seed = 0): number {
	const i = Math.floor(t);
	const f = t - i;
	const u = f * f * (3 - 2 * f);
	const a = hash(i + seed * 57.13);
	const b = hash(i + 1 + seed * 57.13);
	return (a + (b - a) * u) * 2 - 1;
}

/** Fractal noise: two octaves, enough for wander and breath without looking periodic. */
export function wander(t: number, seed = 0): number {
	return noise1(t, seed) * 0.7 + noise1(t * 2.3 + 17, seed + 3) * 0.3;
}

export type Random = () => number;

/** Exponential interval with a floor and ceiling, in seconds. */
export function exponential(mean: number, min: number, max: number, random: Random): number {
	const sample = -Math.log(1 - random() * 0.999) * mean;
	return Math.min(max, Math.max(min, sample));
}

/** Time until the next blink. People blink every 2–10 s; double blinks are common. */
export function nextBlink(random: Random, energy: number): { delay: number; double: boolean } {
	const mean = 2.4 + energy * 2.2;
	return { delay: exponential(mean, 0.9, 9, random), double: random() < 0.16 };
}

/** Dwell time before the gaze moves again. Tired creatures stare longer. */
export function nextGlance(random: Random, energy: number): number {
	return exponential(0.9 + (1 - energy) * 1.6, 0.25, 5, random);
}

/** Lid openness for a blink that started `t` seconds ago (0 = closed). */
export function blinkLid(t: number): number {
	if (t < 0) return 1;
	const close = 0.06;
	const open = 0.13;
	if (t < close) return 1 - t / close;
	if (t < close + open) return (t - close) / open;
	return 1;
}

export function clamp(value: number, min: number, max: number): number {
	return Math.min(max, Math.max(min, value));
}

export function mix(a: number, b: number, t: number): number {
	return a + (b - a) * t;
}
