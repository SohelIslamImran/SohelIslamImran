/**
 * Wisp's habitat: what a little living light does to the page it lives on.
 *
 * Wisp isn't drawn in a box over the site; it is a light *in* it. This layer
 * sits between the page and Wisp (under the dock and the caption bubble) and
 * holds what that light touches:
 *
 * - **The lantern.** A soft pool of Wisp's own colour falls on the page
 *   around it. It brightens as Wisp speaks (its words light the page, syllable
 *   by syllable) and as the visitor talks to it, keeps time with a slow
 *   heartbeat, and dims when Wisp dozes. In the dark theme it really lights the
 *   text near it; on a light page it tints the paper like coloured light.
 * - **Rings.** Landing after a flight, a purr, the lights going out: a ring of
 *   light spreads through the page from where Wisp is.
 * - **Motes.** Flying fast, Wisp sheds a few glowing motes behind it; happy
 *   moments throw a handful of sparkles. They drift up and fade.
 * - **Fireflies.** After dark, a few fireflies wander the page, blinking
 *   slowly. They scatter from the pointer, wander over to Wisp now and then,
 *   and gather in a slow ring round it while it naps.
 *
 * Everything is a transform or an opacity on a few fixed elements (the
 * compositor's work, never layout or paint), and nothing is written while
 * nothing is alive. Reduced motion keeps only a still, soft lantern.
 */

export interface HabitatFrame {
	now: number;
	dt: number;
	/** Wisp's centre and velocity, in viewport pixels. */
	x: number;
	y: number;
	vx: number;
	vy: number;
	/** Body radius in pixels. */
	radius: number;
	/** Just behind Wisp as it flies, where the motes it sheds start. */
	trail: { x: number; y: number };
	/** 0–1: liveliness, Wisp's voice, the visitor's voice (while listening), sleep. */
	energy: number;
	level: number;
	voice: number;
	sleep: number;
	/** 0–1 heartbeat pulse. */
	beat: number;
	napping: boolean;
	dark: boolean;
	/** Mood colours, 0–1 RGB. */
	colorA: readonly number[];
	colorB: readonly number[];
	accent: readonly number[];
	pointer: { x: number; y: number } | null;
}

export interface HabitatOptions {
	light: boolean;
	fireflies: boolean;
}

interface Mote {
	el: HTMLSpanElement;
	x: number;
	y: number;
	vx: number;
	vy: number;
	age: number;
	life: number;
	size: number;
}

interface Firefly {
	el: HTMLSpanElement;
	x: number;
	y: number;
	vx: number;
	vy: number;
	tx: number;
	ty: number;
	retargetAt: number;
	phase: number;
	rate: number;
	/** Place in the ring round a napping Wisp. */
	angle: number;
	shown: number;
}

const MOTES = 22;
const FIREFLIES = 3;
/** Rings at once; more would read as noise. */
const MAX_RINGS = 3;

const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const rgb = (c: readonly number[]) =>
	`${Math.round(clamp01(c[0]!) * 255)} ${Math.round(clamp01(c[1]!) * 255)} ${Math.round(clamp01(c[2]!) * 255)}`;

export class Habitat {
	readonly #root: HTMLDivElement;
	readonly #light: HTMLDivElement;
	readonly #options: HabitatOptions;
	#motes: Mote[] = [];
	#spare: HTMLSpanElement[] = [];
	#flies: Firefly[] = [];
	#rings = 0;
	#reduced = false;
	#dark: boolean | undefined;
	/** A bloom on top of the lantern (lights out, a celebration), decaying. */
	#flash = 0;
	/** 0→1 after the theme flips, so the blend change happens while the light is out. */
	#fade = 1;
	#emitDebt = 0;
	#color = "";
	#colorAt = 0;
	#lightSize = 0;
	#lightOn = false;
	#last: HabitatFrame | undefined;
	#bornAt = performance.now() / 1000;
	/** Fireflies arrive one at a time. */
	#flyAt = 0;

	constructor(options: HabitatOptions) {
		this.#options = options;
		const root = document.createElement("div");
		root.className = "wisp-habitat";
		root.setAttribute("aria-hidden", "true");
		const light = document.createElement("div");
		light.className = "wisp-habitat__light";
		root.appendChild(light);
		for (let i = 0; i < MOTES; i++) {
			const el = document.createElement("span");
			el.className = "wisp-habitat__mote";
			root.appendChild(el);
			this.#spare.push(el);
		}
		document.body.appendChild(root);
		this.#root = root;
		this.#light = light;
	}

	set reduced(value: boolean) {
		this.#reduced = value;
		if (value) {
			for (const mote of this.#motes) this.#release(mote);
			this.#motes = [];
			this.#clearFlies();
		}
	}

	/** A ring of light spreading through the page from here. */
	ring(x: number, y: number, strength = 1) {
		const last = this.#last;
		if (!this.#options.light || this.#reduced || !last || this.#rings >= MAX_RINGS) return;
		const el = document.createElement("span");
		el.className = "wisp-habitat__ring";
		const size = last.radius * 2;
		el.style.width = el.style.height = `${size}px`;
		el.style.left = `${x - size / 2}px`;
		el.style.top = `${y - size / 2}px`;
		this.#root.appendChild(el);
		this.#rings++;
		const peak = (last.dark ? 0.55 : 0.45) * strength;
		const animation = el.animate(
			[
				{ transform: "scale(0.9)", opacity: peak },
				{ transform: `scale(${4 + 3 * strength})`, opacity: 0 },
			],
			{ duration: 1100 + 500 * strength, easing: "cubic-bezier(0.2, 0.7, 0.3, 1)" },
		);
		const done = () => {
			el.remove();
			this.#rings--;
		};
		animation.onfinish = done;
		animation.oncancel = done;
	}

	/** A handful of sparkles thrown from Wisp (happy moments). */
	sparkle(count = 8) {
		const last = this.#last;
		if (this.#reduced || !last) return;
		for (let i = 0; i < count; i++) {
			const angle = Math.random() * Math.PI * 2;
			const speed = 60 + Math.random() * 90;
			this.#spawn(
				last.x + Math.cos(angle) * last.radius * 0.8,
				last.y + Math.sin(angle) * last.radius * 0.8,
				Math.cos(angle) * speed,
				Math.sin(angle) * speed - 40,
				0.7 + Math.random() * 0.6,
				0.8 + Math.random() * 0.5,
			);
		}
	}

	/** The lantern blooms for a moment. */
	flash(amount = 1) {
		this.#flash = Math.max(this.#flash, amount);
	}

	frame(f: HabitatFrame) {
		this.#last = f;
		if (f.dark !== this.#dark) {
			const first = this.#dark === undefined;
			this.#dark = f.dark;
			this.#root.toggleAttribute("data-dark", f.dark);
			if (!first) this.#fade = 0;
		}
		this.#fade = Math.min(1, this.#fade + f.dt * 1.4);
		this.#flash = Math.max(0, this.#flash - f.dt * 1.6);
		this.#lantern(f);
		if (this.#reduced) return;
		this.#emit(f);
		this.#stepMotes(f);
		this.#stepFlies(f);
	}

	dispose() {
		this.#root.remove();
	}

	// ── The lantern ─────────────────────────────────────────────────────────

	#lantern(f: HabitatFrame) {
		const on = this.#options.light;
		if (on !== this.#lightOn) {
			this.#lightOn = on;
			this.#light.hidden = !on;
		}
		if (!on) return;
		const size = Math.round(f.radius * 15);
		if (size !== this.#lightSize) {
			this.#lightSize = size;
			this.#light.style.width = this.#light.style.height = `${size}px`;
		}
		// The colour changes slowly (moods glide): restyle the gradient a few times a second at most.
		if (f.now - this.#colorAt > 0.15) {
			this.#colorAt = f.now;
			const glow = [0, 1, 2].map((i) =>
				f.dark
					? mix(mix(f.colorA[i]!, f.colorB[i]!, 0.4), f.accent[i]!, 0.35)
					: mix(1, mix(f.colorA[i]!, f.accent[i]!, 0.5), 0.55),
			);
			const color = rgb(glow);
			if (color !== this.#color) {
				this.#color = color;
				this.#root.style.setProperty("--wisp-light", color);
			}
		}
		const beat = this.#reduced ? 0 : f.beat;
		const lift = f.level * 0.55 + f.voice * 0.4;
		const base = f.dark ? 0.3 + 0.2 * f.energy : 0.4 + 0.25 * f.energy;
		const intensity =
			(base + lift * (f.dark ? 0.45 : 0.5) + this.#flash * 0.5) *
			(1 - 0.6 * f.sleep) *
			(1 + 0.07 * beat) *
			this.#fade;
		const scale = 1 + 0.06 * beat + 0.18 * lift + 0.25 * this.#flash;
		// The light falls a little below Wisp, on the page it floats over.
		const half = size / 2;
		this.#light.style.transform = `translate3d(${(f.x - half).toFixed(1)}px, ${(f.y - half + f.radius * 0.35).toFixed(1)}px, 0) scale(${scale.toFixed(3)})`;
		this.#light.style.opacity = clamp01(intensity).toFixed(3);
	}

	// ── Motes ───────────────────────────────────────────────────────────────

	#emit(f: HabitatFrame) {
		const speed = Math.hypot(f.vx, f.vy);
		if (speed < 260 || f.sleep > 0.5) {
			this.#emitDebt = 0;
			return;
		}
		this.#emitDebt += f.dt * Math.min(26, (speed - 260) / 45);
		while (this.#emitDebt >= 1) {
			this.#emitDebt -= 1;
			const jitter = f.radius * 0.35;
			this.#spawn(
				f.trail.x + (Math.random() - 0.5) * jitter,
				f.trail.y + (Math.random() - 0.5) * jitter,
				-f.vx * 0.08 + (Math.random() - 0.5) * 30,
				-f.vy * 0.08 + (Math.random() - 0.5) * 30 - 20,
				0.8 + Math.random() * 0.9,
				0.45 + Math.random() * 0.55,
			);
		}
	}

	#spawn(x: number, y: number, vx: number, vy: number, life: number, size: number) {
		let el = this.#spare.pop();
		if (!el) {
			// Out of motes: recycle the oldest.
			const oldest = this.#motes.shift();
			if (!oldest) return;
			el = oldest.el;
		}
		el.style.setProperty("--wisp-mote", this.#color || "180 200 255");
		this.#motes.push({ el, x, y, vx, vy, age: 0, life, size });
	}

	#release(mote: Mote) {
		mote.el.style.opacity = "0";
		this.#spare.push(mote.el);
	}

	#stepMotes(f: HabitatFrame) {
		if (!this.#motes.length) return;
		const drag = Math.exp(-f.dt * 1.8);
		const alive: Mote[] = [];
		for (const mote of this.#motes) {
			mote.age += f.dt;
			if (mote.age >= mote.life) {
				this.#release(mote);
				continue;
			}
			mote.vx *= drag;
			mote.vy = mote.vy * drag - 14 * f.dt;
			mote.x += mote.vx * f.dt;
			mote.y += mote.vy * f.dt;
			const t = mote.age / mote.life;
			const opacity = Math.min(1, t * 8) * (1 - t) * (1 - t);
			const scale = mote.size * (1 - 0.5 * t);
			mote.el.style.transform = `translate3d(${mote.x.toFixed(1)}px, ${mote.y.toFixed(1)}px, 0) scale(${scale.toFixed(2)})`;
			mote.el.style.opacity = opacity.toFixed(2);
			alive.push(mote);
		}
		this.#motes = alive;
	}

	// ── Fireflies ───────────────────────────────────────────────────────────

	#stepFlies(f: HabitatFrame) {
		const wanted = f.dark && this.#options.fireflies && f.now - this.#bornAt > 6 ? FIREFLIES : 0;
		if (!wanted && !this.#flies.length) return;
		if (wanted && this.#flies.length < wanted && f.now > this.#flyAt) {
			this.#flyAt = f.now + 2.5 + Math.random() * 3;
			this.#addFly(f);
		}
		const vw = window.innerWidth;
		const vh = window.innerHeight;
		let gone = 0;
		for (const fly of this.#flies) {
			fly.shown = wanted
				? Math.min(1, fly.shown + f.dt * 0.4)
				: Math.max(0, fly.shown - f.dt * 0.8);
			if (!fly.shown && !wanted) gone++;
			let maxSpeed = 34;
			if (f.napping) {
				// Gathered round the sleeper, circling slowly.
				fly.angle += f.dt * 0.35;
				const r = f.radius * (2.4 + 0.5 * Math.sin(fly.angle * 1.7 + fly.phase));
				fly.tx = f.x + Math.cos(fly.angle) * r;
				fly.ty = f.y + Math.sin(fly.angle) * r * 0.55 - f.radius * 0.3;
				maxSpeed = 46;
			} else if (f.now > fly.retargetAt) {
				fly.retargetAt = f.now + 4 + Math.random() * 6;
				if (Math.random() < 0.2) {
					// A curious visit to Wisp.
					fly.tx = f.x + (Math.random() - 0.5) * f.radius * 6;
					fly.ty = f.y + (Math.random() - 0.5) * f.radius * 4;
				} else {
					fly.tx = vw * (0.08 + Math.random() * 0.84);
					fly.ty = vh * (0.12 + Math.random() * 0.76);
				}
			}
			let ax = fly.tx - fly.x;
			let ay = fly.ty - fly.y;
			const d = Math.hypot(ax, ay) || 1;
			ax = (ax / d) * 30;
			ay = (ay / d) * 30;
			// A pointer close by sends it darting off.
			if (f.pointer) {
				const px = fly.x - f.pointer.x;
				const py = fly.y - f.pointer.y;
				const pd = Math.hypot(px, py);
				if (pd < 90) {
					const push = (1 - pd / 90) * 900;
					ax += (px / (pd || 1)) * push;
					ay += (py / (pd || 1)) * push;
					maxSpeed = 220;
					fly.retargetAt = f.now;
				}
			}
			// A little wander, so the flight is never a straight line.
			ax += Math.sin(f.now * 1.3 + fly.phase * 3) * 18;
			ay += Math.cos(f.now * 1.1 + fly.phase * 5) * 18;
			fly.vx += ax * f.dt;
			fly.vy += ay * f.dt;
			const speed = Math.hypot(fly.vx, fly.vy);
			if (speed > maxSpeed) {
				const k = mix(1, maxSpeed / speed, 1 - Math.exp(-f.dt * 4));
				fly.vx *= k;
				fly.vy *= k;
			}
			fly.x += fly.vx * f.dt;
			fly.y += fly.vy * f.dt;
			fly.phase += f.dt * fly.rate;
			// Slow blinks: mostly a dim ember, now and then a warm glow.
			const blink = Math.pow(Math.max(0, Math.sin(fly.phase)), 3);
			const glow = (0.18 + 0.82 * blink) * fly.shown;
			fly.el.style.transform = `translate3d(${fly.x.toFixed(1)}px, ${fly.y.toFixed(1)}px, 0) scale(${(0.7 + 0.3 * blink).toFixed(2)})`;
			fly.el.style.opacity = glow.toFixed(2);
		}
		if (gone && gone === this.#flies.length) this.#clearFlies();
	}

	#addFly(f: HabitatFrame) {
		const el = document.createElement("span");
		el.className = "wisp-habitat__fly";
		this.#root.appendChild(el);
		const vw = window.innerWidth;
		const vh = window.innerHeight;
		const side = Math.random() < 0.5;
		const fly: Firefly = {
			el,
			x: side ? -20 : vw + 20,
			y: vh * (0.2 + Math.random() * 0.6),
			vx: 0,
			vy: 0,
			tx: vw * (0.2 + Math.random() * 0.6),
			ty: vh * (0.2 + Math.random() * 0.6),
			retargetAt: f.now + 5 + Math.random() * 5,
			phase: Math.random() * Math.PI * 2,
			rate: 1.1 + Math.random() * 0.9,
			angle: (this.#flies.length / FIREFLIES) * Math.PI * 2,
			shown: 0,
		};
		el.style.opacity = "0";
		this.#flies.push(fly);
	}

	#clearFlies() {
		for (const fly of this.#flies) fly.el.remove();
		this.#flies = [];
	}
}
