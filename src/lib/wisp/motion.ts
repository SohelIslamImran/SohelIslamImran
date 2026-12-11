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

export function approach(current: number, target: number, rate: number, dt: number): number {
	return target + (current - target) * Math.exp(-rate * dt);
}

function hash(n: number): number {
	const x = Math.sin(n * 127.1 + 311.7) * 43_758.545_312_3;
	return x - Math.floor(x);
}

export function noise1(t: number, seed = 0): number {
	const i = Math.floor(t);
	const f = t - i;
	const u = f * f * (3 - 2 * f);
	const a = hash(i + seed * 57.13);
	const b = hash(i + 1 + seed * 57.13);
	return (a + (b - a) * u) * 2 - 1;
}

export function wander(t: number, seed = 0): number {
	return noise1(t, seed) * 0.7 + noise1(t * 2.3 + 17, seed + 3) * 0.3;
}

export type Random = () => number;

export function exponential(mean: number, min: number, max: number, random: Random): number {
	const sample = -Math.log(1 - random() * 0.999) * mean;
	return Math.min(max, Math.max(min, sample));
}

export function nextBlink(random: Random, energy: number): { delay: number; double: boolean } {
	const mean = 2.4 + energy * 2.2;
	return { delay: exponential(mean, 0.9, 9, random), double: random() < 0.16 };
}

export function nextGlance(random: Random, energy: number): number {
	return exponential(0.9 + (1 - energy) * 1.6, 0.25, 5, random);
}

export function blinkLid(t: number): number {
	if (t < 0) return 1;
	const close = 0.07;
	const shut = 0.03;
	const open = 0.15;
	if (t < close) return 1 - (t / close) ** 2;
	if (t < close + shut) return 0;
	if (t < close + shut + open) return 1 - (1 - (t - close - shut) / open) ** 3;
	return 1;
}

export function clamp(value: number, min: number, max: number): number {
	return Math.min(max, Math.max(min, value));
}

export function smoothstep(edge0: number, edge1: number, x: number): number {
	const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
	return t * t * (3 - 2 * t);
}

export function mix(a: number, b: number, t: number): number {
	return a + (b - a) * t;
}

export class ScrollSway {
	#velocity = 0;
	#lastAt = Number.NEGATIVE_INFINITY;
	#spring: Spring;

	constructor(
		readonly gain = 0.006,
		readonly max = 14,
		stiffness = 40,
	) {
		this.#spring = new Spring(0, stiffness, 2 * Math.sqrt(stiffness));
	}

	get value(): number {
		return this.#spring.value;
	}

	feed(dy: number, now: number, jumpAt = Number.POSITIVE_INFINITY) {
		const dt = clamp(now - this.#lastAt, 1 / 240, 0.1);
		this.#lastAt = now;
		if (Math.abs(dy) > jumpAt) return;
		this.#velocity = mix(this.#velocity, dy / dt, 0.35);
	}

	step(dt: number, now: number): number {
		if (now - this.#lastAt > 0.08) this.#velocity *= Math.exp(-dt * 7);
		this.#spring.target = this.max * Math.tanh((-this.#velocity * this.gain) / this.max);
		return this.#spring.step(dt);
	}

	reset() {
		this.#velocity = 0;
		this.#spring.value = 0;
		this.#spring.velocity = 0;
		this.#spring.target = 0;
	}
}

export function easeInOut(t: number): number {
	const x = clamp(t, 0, 1);
	return x < 0.5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2;
}

export function glideDuration(distance: number, viewport: number): number {
	const screens = Math.abs(distance) / Math.max(1, viewport);
	return Math.round(clamp(380 + 260 * Math.log2(1 + screens), 380, 1100));
}

export class Dyn {
	y: number;
	yd = 0;
	#xp: number;
	#k1 = 0;
	#k2 = 0;
	#k3 = 0;

	constructor(f: number, z: number, r: number, x0 = 0) {
		this.set(f, z, r);
		this.y = x0;
		this.#xp = x0;
	}

	set(f: number, z: number, r: number) {
		this.#k1 = z / (Math.PI * f);
		this.#k2 = 1 / (2 * Math.PI * f) ** 2;
		this.#k3 = (r * z) / (2 * Math.PI * f);
	}

	step(dt: number, x: number): number {
		if (dt <= 0) return this.y;
		const xd = (x - this.#xp) / dt;
		this.#xp = x;
		const k2 = Math.max(this.#k2, (dt * dt) / 2 + (dt * this.#k1) / 2, dt * this.#k1);
		this.y += dt * this.yd;
		this.yd += (dt * (x + this.#k3 * xd - this.y - this.#k1 * this.yd)) / k2;
		return this.y;
	}

	snap(x: number) {
		this.y = x;
		this.#xp = x;
		this.yd = 0;
	}
}

export function heartbeat(phase: number): number {
	const lub = Math.exp(-(((phase - 0.05) / 0.045) ** 2));
	const dub = 0.6 * Math.exp(-(((phase - 0.24) / 0.05) ** 2));
	return Math.min(1, lub + dub);
}
