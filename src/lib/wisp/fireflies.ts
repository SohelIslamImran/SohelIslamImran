import { clamp, type Random } from "./motion";

/**
 * The little lights that keep Wisp company: a handful of fireflies (or
 * stars, by the page's light) that live in orbits round its body. Each one
 * follows its orbit on a soft spring, so when Wisp darts off they trail
 * behind and catch up, the way things in water lag their boat. Orbits are
 * tilted towards the visitor, so a firefly passes in front of the glass and
 * behind it (`z`), and the renderer dims the ones behind.
 *
 * They follow Wisp's state the way its body does: lazy loops at rest, a
 * quick whirl when it's happy, a tight comet ring above its head while it
 * thinks, gathering close and pulsing with the visitor's voice while it
 * listens, flickering with its words while it speaks, settling low and dim
 * as it dozes. A start scatters them; one can be caught and swallowed
 * (`gulp`), and a new one drifts in a little later.
 *
 * Before Wisp first wakes they **gather** (`gather`, 0–1): while it sleeps as
 * the headline's full stop and its voice loads, they arrive one by one from
 * the edge of its light and spiral in close to the little dot, as if it were
 * drawing its energy in. Waking, they open out into their usual orbits.
 *
 * Units are page pixels with y down; `R` is Wisp's body radius.
 */

export type SwarmMood =
	"rest" | "happy" | "thinking" | "listening" | "speaking" | "sleepy" | "gathering";

interface Fly {
	x: number;
	y: number;
	vx: number;
	vy: number;
	/** Orbit angle, radians, and how fast it goes round (signed). */
	angle: number;
	speed: number;
	/** Orbit radius in body radii, and the orbit plane's tilt towards the visitor. */
	radius: number;
	incline: number;
	/** A slow bob up and down, and the twinkle's own pace. */
	bob: number;
	bobRate: number;
	twinkleRate: number;
	phase: number;
	/** How tightly it follows its orbit point (1/s²): low ones trail further. */
	stiffness: number;
	size: number;
	/** Brightness now, eased; 0 while it's been eaten. */
	light: number;
	/** In front of the glass (1) or behind it (-1). */
	z: number;
	/** Eaten: when it comes back. */
	backAt: number;
}

export interface FireflyView {
	x: number;
	y: number;
	/** Depth: above 0 in front of Wisp, below 0 behind. */
	z: number;
	/** Radius in page px. */
	size: number;
	/** 0–1. */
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
	// A ring of thought above its head.
	thinking: { speed: 2.6, radius: 0.5, lift: 1.45, light: 0.95, bob: 0.4, twinkle: 2.2 },
	listening: { speed: 0.55, radius: 0.82, lift: 0.1, light: 0.85, bob: 0.6, twinkle: 0.8 },
	speaking: { speed: 1.3, radius: 1, lift: 0, light: 0.9, bob: 1.1, twinkle: 1.2 },
	sleepy: { speed: 0.28, radius: 0.78, lift: -0.55, light: 0.35, bob: 0.4, twinkle: 0.4 },
	// Drawn in to the sleeping dot before it first wakes.
	gathering: { speed: 0.9, radius: 1, lift: 0, light: 0.95, bob: 0.45, twinkle: 1.5 },
};

/** Never further than this from Wisp, in body radii: the canvas round it ends not far beyond. */
const MAX_REACH = 2.35;
const BACK_AFTER_S = 4;

export class Swarm {
	readonly #flies: Fly[] = [];
	mood: SwarmMood = "rest";
	/** 0 hidden (Wisp asleep as a full stop) – 1 out. */
	presence = 1;
	/** Wisp's voice (speaking) or the visitor's (listening), 0–1: the lights pulse with it. */
	level = 0;
	/**
	 * Gathering before Wisp first wakes, 0–1: how many have arrived and how
	 * close they have come. Orbits are then measured in Wisp's full body radius
	 * (`step`'s `R` is the little dot's), so they circle the dot from afar.
	 */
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

	/** Puts every firefly on its orbit round (x, y) at once (no trailing in from elsewhere). */
	place(x: number, y: number, R: number) {
		for (const fly of this.#flies) {
			const home = this.#home(fly, x, y, R);
			fly.x = home.x;
			fly.y = home.y;
			fly.vx = fly.vy = 0;
		}
	}

	/**
	 * Moves the whole swarm with Wisp's frame of reference (riding the window
	 * while the page scrolls under it), so they keep their places round it.
	 */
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

	/** A start: they dart away from Wisp, and drift back on their own. */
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

	/**
	 * One firefly flies into Wisp's mouth at page point (x, y), the nearest one
	 * in front. Returns false when none is free to catch.
	 */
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

	/** The mouth moved while a firefly is on its way in. */
	aimGulp(x: number, y: number) {
		if (!this.#gulp) return;
		this.#gulp.x = x;
		this.#gulp.y = y;
	}

	/** Whether a firefly was just swallowed (true once, on the frame it happens). */
	get swallowed() {
		return this.#swallowed;
	}

	/** How far one firefly has come in while they gather, 0 (not yet) – 1 (close). */
	#arrived(index: number): number {
		if (this.gather <= 0) return 0;
		const n = this.#flies.length;
		const t = clamp((this.gather - (index / n) * 0.7) / 0.3, 0, 1);
		return t * t * (3 - 2 * t);
	}

	#home(fly: Fly, cx: number, cy: number, R: number, index = -1) {
		const m = this.#mood;
		// Gathering: from the rim of its light, spiralling in close to the dot.
		const near = index >= 0 && this.gather > 0 ? 1.15 - 0.6 * this.#arrived(index) : 1;
		const r = fly.radius * m.radius * R * near;
		const lift = m.lift * R;
		const bob = Math.sin(this.#time * fly.bobRate + fly.phase) * fly.bob * m.bob * R;
		// Gathering at the end of a headline, they keep off its letters (to the left): that
		// half of each orbit is drawn in close, so they pass above and below the dot instead.
		const cos = Math.cos(fly.angle);
		const squeeze = index >= 0 && cos < 0 ? 1 - 0.7 * Math.min(1, this.gather * 3) : 1;
		return {
			x: cx + cos * r * squeeze,
			y: cy - lift - Math.sin(fly.angle) * r * Math.sin(fly.incline) + bob,
			z: Math.sin(fly.angle) * Math.cos(fly.incline),
		};
	}

	/** Moves them round Wisp's centre (cx, cy), body radius R. `calm`: reduced motion. */
	step(dt: number, cx: number, cy: number, R: number, calm = false) {
		this.#time += dt;
		this.#swallowed = false;
		const target = MOODS[this.mood];
		// The swarm's whole manner eases from one mood to the next.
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
			// Arriving ones sweep in fast, then settle to an unhurried circling.
			const sweep = gathering ? 0.7 + 1.6 * (1 - this.#arrived(index)) : 1;
			if (!calm) fly.angle += fly.speed * m.speed * sweep * dt;
			const home = this.#home(fly, cx, cy, R, index);
			const eating = this.#gulp?.index === index;
			const gx = eating ? this.#gulp!.x : home.x;
			const gy = eating ? this.#gulp!.y : home.y;
			const stiffness = eating ? 60 : fly.stiffness;
			const damping = 2 * Math.sqrt(stiffness) * (eating ? 0.9 : 0.72);
			// Semi-implicit Euler in small steps: stable however long the frame.
			const steps = Math.max(1, Math.ceil(dt / (1 / 120)));
			const h = dt / steps;
			for (let s = 0; s < steps; s++) {
				fly.vx += ((gx - fly.x) * stiffness - fly.vx * damping) * h;
				fly.vy += ((gy - fly.y) * stiffness - fly.vy * damping) * h;
				fly.x += fly.vx * h;
				fly.y += fly.vy * h;
			}
			// Never wander off the canvas round Wisp.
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
				// It comes back from the far side, the long way round.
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

	/** Where each one is now, for the renderer. */
	views(R: number): FireflyView[] {
		return this.#flies.map((fly, i) => ({
			x: fly.x,
			y: fly.y,
			z: fly.z,
			// Gathering, they come in a little larger: motes of light, plain from a distance.
			size: fly.size * R * (1 + 0.22 * fly.z) * (1 + 0.35 * this.#arrived(i)),
			light: clamp(fly.light, 0, 1),
		}));
	}
}
