import { clamp, type Random } from "./motion";

export type SwarmMood =
	"rest" | "happy" | "thinking" | "listening" | "speaking" | "sleepy" | "gathering";

interface Fly {
	x: number;
	y: number;
	vx: number;
	vy: number;
	angle: number;
	speed: number;
	radius: number;
	incline: number;
	bob: number;
	bobRate: number;
	twinkleRate: number;
	phase: number;
	stiffness: number;
	size: number;
	light: number;
	z: number;
	backAt: number;
}

export interface FireflyView {
	x: number;
	y: number;
	z: number;
	size: number;
	light: number;
}

const MOODS: Readonly<
	Record<
		SwarmMood,
		{ speed: number; radius: number; lift: number; light: number; bob: number; twinkle: number }
	>
> = {
	rest: { speed: 1, radius: 1, lift: 0, light: 0.75, bob: 1, twinkle: 1 },
	happy: { speed: 2.1, radius: 1.08, lift: -0.1, light: 1, bob: 1.6, twinkle: 1.6 },
	thinking: { speed: 2.6, radius: 0.5, lift: 1.45, light: 0.95, bob: 0.4, twinkle: 2.2 },
	listening: { speed: 0.55, radius: 0.82, lift: 0.1, light: 0.85, bob: 0.6, twinkle: 0.8 },
	speaking: { speed: 1.3, radius: 1, lift: 0, light: 0.9, bob: 1.1, twinkle: 1.2 },
	sleepy: { speed: 0.28, radius: 0.78, lift: -0.55, light: 0.35, bob: 0.4, twinkle: 0.4 },
	gathering: { speed: 0.9, radius: 1, lift: 0, light: 0.95, bob: 0.45, twinkle: 1.5 },
};

const MAX_REACH = 2.35;
const BACK_AFTER_S = 4;

export class Swarm {
	readonly #flies: Fly[] = [];
	mood: SwarmMood = "rest";
	presence = 1;
	level = 0;
	gather = 0;
	#time = 0;
	#gulp: { index: number; x: number; y: number } | undefined;
	#swallowed = false;
	#mood = { ...MOODS.rest };

	constructor(count: number, random: Random) {
		for (let i = 0; i < count; i++) {
			const ring = i / count;
			this.#flies.push({
				x: 0,
				y: 0,
				vx: 0,
				vy: 0,
				angle: ring * Math.PI * 2 + random() * 0.8,
				speed: (0.32 + random() * 0.3) * (i % 2 ? -1 : 1),
				radius: 1.55 + random() * 0.6,
				incline: (0.25 + random() * 0.3) * (random() < 0.5 ? -1 : 1),
				bob: 0.08 + random() * 0.12,
				bobRate: 0.5 + random() * 0.7,
				twinkleRate: 0.6 + random() * 0.9,
				phase: random() * Math.PI * 2,
				stiffness: 9 + random() * 12,
				size: 0.06 + random() * 0.035,
				light: 0,
				z: 0,
				backAt: 0,
			});
		}
	}

	get count() {
		return this.#flies.length;
	}

	place(x: number, y: number, R: number) {
		for (const fly of this.#flies) {
			const home = this.#home(fly, x, y, R);
			fly.x = home.x;
			fly.y = home.y;
			fly.vx = fly.vy = 0;
		}
	}

	shift(dx: number, dy: number) {
		for (const fly of this.#flies) {
			fly.x += dx;
			fly.y += dy;
		}
		if (this.#gulp) {
			this.#gulp.x += dx;
			this.#gulp.y += dy;
		}
	}

	scatter(x: number, y: number, strength = 1) {
		for (const fly of this.#flies) {
			const dx = fly.x - x;
			const dy = fly.y - y;
			const d = Math.hypot(dx, dy) || 1;
			const push = (520 + 260 * Math.sin(fly.phase)) * strength;
			fly.vx += (dx / d) * push;
			fly.vy += (dy / d) * push;
		}
	}

	gulp(x: number, y: number): boolean {
		if (this.#gulp) return false;
		let best = -1;
		let bestD = Number.POSITIVE_INFINITY;
		this.#flies.forEach((fly, index) => {
			if (fly.backAt > this.#time || fly.light < 0.3) return;
			const d = Math.hypot(fly.x - x, fly.y - y) - fly.z * 30;
			if (d < bestD) {
				bestD = d;
				best = index;
			}
		});
		if (best < 0) return false;
		this.#gulp = { index: best, x, y };
		return true;
	}

	aimGulp(x: number, y: number) {
		if (!this.#gulp) return;
		this.#gulp.x = x;
		this.#gulp.y = y;
	}

	get swallowed() {
		return this.#swallowed;
	}

	#arrived(index: number): number {
		if (this.gather <= 0) return 0;
		const n = this.#flies.length;
		const t = clamp((this.gather - (index / n) * 0.7) / 0.3, 0, 1);
		return t * t * (3 - 2 * t);
	}

	#home(fly: Fly, cx: number, cy: number, R: number, index = -1) {
		const m = this.#mood;
		const near = index >= 0 && this.gather > 0 ? 1.15 - 0.6 * this.#arrived(index) : 1;
		const r = fly.radius * m.radius * R * near;
		const lift = m.lift * R;
		const bob = Math.sin(this.#time * fly.bobRate + fly.phase) * fly.bob * m.bob * R;
		const cos = Math.cos(fly.angle);
		const squeeze = index >= 0 && cos < 0 ? 1 - 0.7 * Math.min(1, this.gather * 3) : 1;
		return {
			x: cx + cos * r * squeeze,
			y: cy - lift - Math.sin(fly.angle) * r * Math.sin(fly.incline) + bob,
			z: Math.sin(fly.angle) * Math.cos(fly.incline),
		};
	}

	step(dt: number, cx: number, cy: number, R: number, calm = false) {
		this.#time += dt;
		this.#swallowed = false;
		const target = MOODS[this.mood];
		const k = 1 - Math.exp(-dt * 2.2);
		const m = this.#mood;
		m.speed += (target.speed - m.speed) * k;
		m.radius += (target.radius - m.radius) * k;
		m.lift += (target.lift - m.lift) * k;
		m.light += (target.light - m.light) * k;
		m.bob += (target.bob - m.bob) * k;
		m.twinkle += (target.twinkle - m.twinkle) * k;
		const pulse = 1 + this.level * 0.8;
		const gathering = this.gather > 0;
		this.#flies.forEach((fly, index) => {
			const sweep = gathering ? 0.7 + 1.6 * (1 - this.#arrived(index)) : 1;
			if (!calm) fly.angle += fly.speed * m.speed * sweep * dt;
			const home = this.#home(fly, cx, cy, R, index);
			const eating = this.#gulp?.index === index;
			const gx = eating ? this.#gulp!.x : home.x;
			const gy = eating ? this.#gulp!.y : home.y;
			const stiffness = eating ? 60 : fly.stiffness;
			const damping = 2 * Math.sqrt(stiffness) * (eating ? 0.9 : 0.72);
			const steps = Math.max(1, Math.ceil(dt / (1 / 120)));
			const h = dt / steps;
			for (let s = 0; s < steps; s++) {
				fly.vx += ((gx - fly.x) * stiffness - fly.vx * damping) * h;
				fly.vy += ((gy - fly.y) * stiffness - fly.vy * damping) * h;
				fly.x += fly.vx * h;
				fly.y += fly.vy * h;
			}
			const dx = fly.x - cx;
			const dy = fly.y - cy;
			const reach = Math.hypot(dx, dy);
			if (reach > MAX_REACH * R) {
				const pull = (MAX_REACH * R) / reach;
				fly.x = cx + dx * pull;
				fly.y = cy + dy * pull;
			}
			fly.z += ((eating ? 1 : home.z) - fly.z) * (1 - Math.exp(-dt * 6));
			if (eating && Math.hypot(fly.x - gx, fly.y - gy) < R * 0.2) {
				this.#gulp = undefined;
				this.#swallowed = true;
				fly.light = 0;
				fly.backAt = this.#time + BACK_AFTER_S;
				fly.angle += Math.PI;
				const back = this.#home(fly, cx, cy, R);
				fly.x = back.x;
				fly.y = back.y;
				fly.vx = fly.vy = 0;
			}
			const out = fly.backAt <= this.#time ? 1 : 0;
			const twinkle = calm
				? 0.85
				: 0.62 + 0.38 * Math.sin(this.#time * fly.twinkleRate * m.twinkle + fly.phase);
			const presence = gathering
				? Math.max(this.presence, 0.8 * this.#arrived(index))
				: this.presence;
			const goal = presence * out * m.light * twinkle * pulse;
			fly.light += (goal - fly.light) * (1 - Math.exp(-dt * (out ? 5 : 30)));
		});
	}

	views(R: number): FireflyView[] {
		return this.#flies.map((fly, i) => ({
			x: fly.x,
			y: fly.y,
			z: fly.z,
			size: fly.size * R * (1 + 0.22 * fly.z) * (1 + 0.35 * this.#arrived(i)),
			light: clamp(fly.light, 0, 1),
		}));
	}
}
