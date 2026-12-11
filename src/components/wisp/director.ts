import { applyAccent, applyThemeMode } from "../appearance";
import { easeInOut, glideDuration } from "../../lib/wisp/motion";
import { hexToRgb, hslToRgb, hueOf, type Rgb } from "../../lib/wisp/palette";
import type { WispAction, WispScroll } from "../../lib/wisp/protocol";
import type { WispLife } from "./life";
import { dotOf } from "./stage";

/**
 * Wisp's stage hands. Actions arrive as Wisp starts each sentence and run one
 * after another: open a page, then fly a loop around the thing it's talking
 * about while a glowing ring and a soft spotlight pick it out of the page,
 * hop over and sit by something (on the contact email it becomes the dot in
 * the address), scroll the page, hide in the page's punctuation for a game of
 * hide and seek, sprinkle sparkles, flip the theme, or throw confetti.
 * Everything is purely visual; under reduced motion Wisp skips the flying and
 * particles and the spotlight simply appears.
 */

export interface DirectorHooks {
	life: () => WispLife | null;
	/** Wisp's own element, where theme reveals start. */
	origin: () => Element | null;
	path: () => string;
	navigate: (href: string) => Promise<void>;
	onHide: () => void;
	/** Hide and seek was asked for with no full stop on screen to hide in. */
	onNowhereToHide?: () => void;
	/** CMS `motion.celebrations`: false keeps the spins but drops confetti and sparkles. */
	effects?: () => boolean;
}

const SPOTLIGHT_MS = 5600;
const FIND_TIMEOUT_MS = 3000;
/** Seconds Wisp stays the dot in the email before hopping back out. */
const EMAIL_DOT_S = 6;
/** Where "next" and "previous" scroll to. */
const SECTION_SELECTOR = "main section[id], main [data-wisp-section]";

const reducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));
const frame = () => new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));

function findTarget(target: string): HTMLElement | null {
	const marked = document.querySelector<HTMLElement>(`[data-wisp-target="${CSS.escape(target)}"]`);
	if (marked) return marked;
	return /^[a-z0-9-]+$/i.test(target) ? document.getElementById(target) : null;
}

async function waitForTarget(target: string, timeoutMs: number): Promise<HTMLElement | null> {
	const until = performance.now() + timeoutMs;
	for (;;) {
		const element = findTarget(target);
		if (element) return element;
		if (performance.now() > until) return null;
		await wait(80);
	}
}

function scrollPadding(side: "top" | "bottom"): number {
	const style = getComputedStyle(document.documentElement);
	const value = side === "top" ? style.scrollPaddingTop : style.scrollPaddingBottom;
	return Number.parseFloat(value) || 0;
}

/** Inputs that mean the visitor is taking the page back. */
const TAKEOVER_EVENTS = ["wheel", "touchstart", "pointerdown", "keydown"] as const;

/**
 * Glides the page to `top` with an eased, distance-scaled curve and resolves
 * when it lands, or at once if the visitor scrolls, taps, or presses a key:
 * Wisp never fights the visitor for the page.
 */
function glideTo(top: number): Promise<void> {
	const start = window.scrollY;
	const distance = top - start;
	if (Math.abs(distance) < 2) return Promise.resolve();
	const duration = glideDuration(distance, window.innerHeight);
	return new Promise<void>((resolve) => {
		let raf = 0;
		let done = false;
		// Progress advances by frame, at most 50 ms per frame: a stalled frame
		// slows the glide down instead of turning its landing into a jump.
		let elapsed = 0;
		let last = performance.now();
		const finish = () => {
			if (done) return;
			done = true;
			cancelAnimationFrame(raf);
			for (const type of TAKEOVER_EVENTS) window.removeEventListener(type, finish);
			document.removeEventListener("visibilitychange", finish);
			resolve();
		};
		const tick = (now: number) => {
			if (done) return;
			elapsed += Math.min(50, Math.max(0, now - last));
			last = now;
			const t = Math.min(1, elapsed / duration);
			// "instant": the root's CSS smooth scrolling would otherwise lag every step.
			window.scrollTo({ top: start + distance * easeInOut(t), behavior: "instant" });
			if (t < 1) raf = requestAnimationFrame(tick);
			else finish();
		};
		for (const type of TAKEOVER_EVENTS) window.addEventListener(type, finish, { passive: true });
		document.addEventListener("visibilitychange", finish);
		raf = requestAnimationFrame(tick);
	});
}

/** Scrolls an element into a comfortable view and resolves once the page has settled. */
async function bringIntoView(element: HTMLElement) {
	const rect = element.getBoundingClientRect();
	const vh = window.innerHeight;
	const padTop = scrollPadding("top");
	const padBottom = scrollPadding("bottom");
	const tall = rect.height > vh * 0.7;
	const comfortable = tall
		? rect.top >= Math.max(40, padTop) && rect.top < vh * 0.35
		: rect.top >= Math.max(60, padTop) && rect.bottom <= vh - Math.max(60, padBottom);
	if (comfortable) return;
	// Tall: its top just under the header. Otherwise centred in the visible band.
	const band = vh - padTop - padBottom;
	const offset = tall ? padTop + 24 : padTop + (band - rect.height) / 2;
	const max = Math.max(0, document.documentElement.scrollHeight - vh);
	const top = Math.min(max, Math.max(0, window.scrollY + rect.top - offset));
	if (reducedMotion()) {
		window.scrollTo({ top, behavior: "instant" });
		await frame();
		return;
	}
	await glideTo(top);
}

/** The one warm note in Wisp's effects, nudged towards the accent in CSS. */
const WARM_GLINT = "#ffd36e";

const css = ([r, g, b]: Rgb) =>
	`rgb(${Math.round(r * 255)} ${Math.round(g * 255)} ${Math.round(b * 255)})`;

/**
 * Colours that belong to the accent, as plain rgb() for the canvas (which
 * can't be trusted with color-mix): the accent, a light tint of it, and its
 * analogous neighbours 40° to either side.
 */
function accentFamily() {
	const value = accentColor();
	const channels = value.match(/[\d.]+/g)?.map(Number);
	// `--theme-accent` is a registered colour, so it computes to rgb(); hex is the fallback.
	const rgb: Rgb =
		!value.startsWith("#") && channels && channels.length >= 3
			? [channels[0]! / 255, channels[1]! / 255, channels[2]! / 255]
			: hexToRgb(value.startsWith("#") ? value : "#4c9aff");
	const hue = hueOf(rgb);
	const neighbour = (shift: number) => css(hslToRgb(hue + shift, 0.7, 0.62));
	return {
		accent: css(rgb),
		light: css(rgb.map((c) => c + (1 - c) * 0.5) as Rgb),
		before: neighbour(-40),
		after: neighbour(40),
	};
}

function accentColor(): string {
	const value = getComputedStyle(document.documentElement)
		.getPropertyValue("--theme-accent")
		.trim();
	return value || "#4c9aff";
}

// ── Spotlight ──────────────────────────────────────────────────────────────

/** A glowing ring that hugs an element and follows it while the page moves. */
class Spotlight {
	#node: HTMLDivElement;
	#element: HTMLElement;
	#raf = 0;
	#timer: ReturnType<typeof setTimeout>;
	#gone = false;
	/** What was last written, so a still page writes nothing (and lays nothing out) each frame. */
	#at = "";
	#size = "";

	constructor(element: HTMLElement, durationMs: number) {
		this.#element = element;
		const node = document.createElement("div");
		node.className = "wisp-spotlight";
		node.setAttribute("aria-hidden", "true");
		const radius = Number.parseFloat(getComputedStyle(element).borderTopLeftRadius) || 0;
		node.style.setProperty("--wisp-spot-radius", `${Math.min(36, radius + 10)}px`);
		node.innerHTML = '<span class="wisp-spotlight__ring"></span>';
		document.body.appendChild(node);
		this.#node = node;
		this.#place();
		requestAnimationFrame(() => {
			if (!this.#gone) node.dataset.on = "true";
		});
		this.#timer = setTimeout(() => this.fade(), durationMs);
		const tick = () => {
			if (this.#gone) return;
			this.#place();
			this.#raf = requestAnimationFrame(tick);
		};
		this.#raf = requestAnimationFrame(tick);
	}

	#place() {
		if (!this.#element.isConnected) {
			this.fade();
			return;
		}
		const rect = this.#element.getBoundingClientRect();
		const pad = 10;
		const vh = window.innerHeight;
		// A very tall element: ring the part that is on screen.
		const top = Math.max(rect.top, -pad * 2);
		const bottom = Math.min(rect.bottom, vh + pad * 2);
		const style = this.#node.style;
		const at = `${rect.left - pad}px ${top - pad}px`;
		if (at !== this.#at) style.translate = this.#at = at;
		// Size changes are rare (a tall element scrolling past an edge): only then does it lay out.
		const width = Math.round(rect.width + pad * 2);
		const height = Math.round(Math.max(0, bottom - top) + pad * 2);
		const size = `${width}x${height}`;
		if (size === this.#size) return;
		this.#size = size;
		style.width = `${width}px`;
		style.height = `${height}px`;
	}

	fade() {
		if (this.#gone) return;
		this.#gone = true;
		clearTimeout(this.#timer);
		cancelAnimationFrame(this.#raf);
		const node = this.#node;
		node.dataset.on = "false";
		setTimeout(() => node.remove(), reducedMotion() ? 0 : 440);
	}
}

// ── Sparkles ───────────────────────────────────────────────────────────────

interface Particle {
	x: number;
	y: number;
	vx: number;
	vy: number;
	life: number;
	age: number;
	size: number;
	color: string;
	spin: number;
	shape: "dot" | "star" | "confetti";
	gravity: number;
}

/** A full-screen, click-through particle layer that only runs while particles live. */
class Sparkles {
	#canvas: HTMLCanvasElement | undefined;
	#ctx: CanvasRenderingContext2D | null = null;
	#particles: Particle[] = [];
	#raf = 0;
	#last = 0;
	#dpr = 1;

	#ensure() {
		if (this.#canvas) return;
		const canvas = document.createElement("canvas");
		canvas.className = "wisp-sparkles";
		canvas.setAttribute("aria-hidden", "true");
		document.body.appendChild(canvas);
		this.#canvas = canvas;
		this.#ctx = canvas.getContext("2d");
		this.#resize();
	}

	#resize() {
		const canvas = this.#canvas;
		if (!canvas) return;
		this.#dpr = Math.min(2, window.devicePixelRatio || 1);
		canvas.width = Math.round(window.innerWidth * this.#dpr);
		canvas.height = Math.round(window.innerHeight * this.#dpr);
	}

	#palette(): string[] {
		const { accent, light } = accentFamily();
		return [accent, accent, "#ffffff", WARM_GLINT, light];
	}

	/** A few twinkles trailing behind Wisp as it flies. */
	trail(x: number, y: number) {
		if (reducedMotion()) return;
		this.#ensure();
		const colors = this.#palette();
		for (let i = 0; i < 2; i++) {
			this.#particles.push({
				x: x + (Math.random() - 0.5) * 26,
				y: y + (Math.random() - 0.5) * 26,
				vx: (Math.random() - 0.5) * 30,
				vy: (Math.random() - 0.5) * 30 + 12,
				life: 0.7 + Math.random() * 0.6,
				age: 0,
				size: 1.6 + Math.random() * 2.6,
				color: colors[Math.floor(Math.random() * colors.length)]!,
				spin: Math.random() * Math.PI,
				shape: Math.random() < 0.35 ? "star" : "dot",
				gravity: 0,
			});
		}
		this.#start();
	}

	/** A ring of stars around a point (a pop of magic). */
	pop(x: number, y: number, count = 18) {
		if (reducedMotion()) return;
		this.#ensure();
		const colors = this.#palette();
		for (let i = 0; i < count; i++) {
			const angle = (i / count) * Math.PI * 2 + Math.random() * 0.3;
			const speed = 90 + Math.random() * 140;
			this.#particles.push({
				x,
				y,
				vx: Math.cos(angle) * speed,
				vy: Math.sin(angle) * speed,
				life: 0.6 + Math.random() * 0.5,
				age: 0,
				size: 2 + Math.random() * 3,
				color: colors[i % colors.length]!,
				spin: angle,
				shape: "star",
				gravity: 60,
			});
		}
		this.#start();
	}

	/** Confetti fountain for celebrations. */
	confetti(x: number, y: number) {
		if (reducedMotion()) return;
		this.#ensure();
		// Festive but in key: the accent, its neighbours either side, a warm glint, white.
		const { accent, light, before, after } = accentFamily();
		const colors = [accent, light, before, after, WARM_GLINT, "#ffffff"];
		for (let i = 0; i < 90; i++) {
			const angle = -Math.PI / 2 + (Math.random() - 0.5) * 2.2;
			const speed = 260 + Math.random() * 420;
			this.#particles.push({
				x,
				y,
				vx: Math.cos(angle) * speed,
				vy: Math.sin(angle) * speed,
				life: 1.6 + Math.random() * 1.2,
				age: 0,
				size: 4 + Math.random() * 4,
				color: colors[i % colors.length]!,
				spin: Math.random() * Math.PI,
				shape: Math.random() < 0.7 ? "confetti" : "star",
				gravity: 620,
			});
		}
		this.#start();
	}

	#start() {
		if (this.#raf) return;
		this.#last = performance.now();
		const tick = (now: number) => {
			const dt = Math.min(0.05, (now - this.#last) / 1000);
			this.#last = now;
			this.#step(dt);
			this.#raf = this.#particles.length ? requestAnimationFrame(tick) : 0;
			if (!this.#raf) this.#clear();
		};
		this.#raf = requestAnimationFrame(tick);
	}

	#clear() {
		const canvas = this.#canvas;
		if (canvas) this.#ctx?.clearRect(0, 0, canvas.width, canvas.height);
	}

	#step(dt: number) {
		const ctx = this.#ctx;
		const canvas = this.#canvas;
		if (!ctx || !canvas) return;
		// The window changed size or moved to another screen.
		const dpr = Math.min(2, window.devicePixelRatio || 1);
		if (
			dpr !== this.#dpr ||
			canvas.width !== Math.round(window.innerWidth * dpr) ||
			canvas.height !== Math.round(window.innerHeight * dpr)
		) {
			this.#resize();
		}
		ctx.setTransform(this.#dpr, 0, 0, this.#dpr, 0, 0);
		ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
		const alive: Particle[] = [];
		for (const p of this.#particles) {
			p.age += dt;
			if (p.age >= p.life) continue;
			p.vy += p.gravity * dt;
			p.vx *= 1 - dt * 1.4;
			p.vy *= p.gravity ? 1 - dt * 0.6 : 1 - dt * 1.4;
			p.x += p.vx * dt;
			p.y += p.vy * dt;
			p.spin += dt * 6;
			const t = p.age / p.life;
			ctx.globalAlpha = t < 0.15 ? t / 0.15 : 1 - (t - 0.15) / 0.85;
			ctx.fillStyle = p.color;
			ctx.save();
			ctx.translate(p.x, p.y);
			ctx.rotate(p.spin);
			if (p.shape === "confetti") {
				ctx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2);
			} else if (p.shape === "star") {
				const s = p.size * (1 - t * 0.4);
				ctx.beginPath();
				for (let k = 0; k < 4; k++) {
					const a = (k * Math.PI) / 2;
					ctx.lineTo(Math.cos(a) * s * 1.8, Math.sin(a) * s * 1.8);
					ctx.lineTo(Math.cos(a + Math.PI / 4) * s * 0.45, Math.sin(a + Math.PI / 4) * s * 0.45);
				}
				ctx.closePath();
				ctx.fill();
			} else {
				ctx.beginPath();
				ctx.arc(0, 0, p.size, 0, Math.PI * 2);
				ctx.fill();
			}
			ctx.restore();
			alive.push(p);
		}
		ctx.globalAlpha = 1;
		this.#particles = alive;
	}

	dispose() {
		cancelAnimationFrame(this.#raf);
		this.#raf = 0;
		this.#particles = [];
		this.#canvas?.remove();
		this.#canvas = undefined;
	}
}

// ── Director ───────────────────────────────────────────────────────────────

export class WispDirector {
	#hooks: DirectorHooks;
	#queue: Promise<void> = Promise.resolve();
	#generation = 0;
	#spotlight: Spotlight | undefined;
	#sparkles = new Sparkles();
	#trailRaf = 0;
	/** Called when new actions arrive, so a long orbit can make way for them. */
	#nudge: (() => void) | undefined;

	constructor(hooks: DirectorHooks) {
		this.#hooks = hooks;
	}

	/** Queues a sentence's actions behind whatever is still running. */
	run(actions: readonly WispAction[]) {
		if (!actions.length) return;
		this.#nudge?.();
		const generation = this.#generation;
		// One after another: each action waits for the one before (a page to open, a loop to end).
		for (const action of actions) {
			this.#queue = this.#queue
				.then(() =>
					generation === this.#generation ? this.#perform(action, generation) : undefined,
				)
				.catch(() => {});
		}
	}

	/** The visitor moved on: drop queued actions and dim the spotlight. */
	cancel() {
		this.#generation++;
		// A loop around something ends now, not when it would have.
		this.#nudge?.();
		this.#spotlight?.fade();
		this.#spotlight = undefined;
	}

	#effects(): boolean {
		return this.#hooks.effects?.() ?? true;
	}

	/** A little sparkle pop at Wisp (for greetings and reactions). */
	sparkle() {
		const at = this.#hooks.life()?.position;
		if (at && this.#effects()) this.#sparkles.pop(at.x, at.y, 12);
	}

	/** Releases the overlay and particles. Safe to use again afterwards (effects may re-run). */
	dispose() {
		this.cancel();
		cancelAnimationFrame(this.#trailRaf);
		this.#sparkles.dispose();
	}

	async #perform(action: WispAction, generation: number) {
		const life = this.#hooks.life();
		switch (action.kind) {
			case "navigate":
				await this.#navigate(action.href);
				return;
			case "show":
				await this.#show(action.target, action.path, generation);
				return;
			case "perch":
				await this.#perch(action.target, action.path, generation);
				return;
			case "scroll":
				life?.react("happy", 1.2);
				await this.#scroll(action.to);
				return;
			case "play":
				if (action.game !== "hide" || !life) return;
				if (!life.canHide()) {
					this.#hooks.onNowhereToHide?.();
					return;
				}
				await life.hide();
				return;
			case "theme":
				life?.react("surprised", 1.2);
				await applyThemeMode(action.mode, this.#hooks.origin());
				this.sparkle();
				return;
			case "accent":
				life?.react("happy", 1.4);
				await applyAccent(action.accent, this.#hooks.origin());
				this.sparkle();
				return;
			case "celebrate": {
				life?.celebrate();
				const at = life?.position;
				if (at && this.#effects()) this.#sparkles.confetti(at.x, at.y);
				await wait(400);
				return;
			}
			case "hide":
				this.#hooks.onHide();
				return;
		}
	}

	async #navigate(href: string) {
		if (href === this.#hooks.path()) return;
		this.#spotlight?.fade();
		this.#spotlight = undefined;
		const life = this.#hooks.life();
		const at = life?.position;
		if (at && this.#effects()) this.#sparkles.pop(at.x, at.y, 16);
		life?.react("happy", 1.6);
		await this.#hooks.navigate(href);
		await frame();
		await frame();
	}

	/** The element an action names, opening its page first if it lives elsewhere. */
	async #find(target: string, path: string | undefined, generation: number) {
		let element = findTarget(target);
		if (!element && path && path !== this.#hooks.path()) {
			await this.#navigate(path);
			if (generation !== this.#generation) return null;
		}
		element ??= await waitForTarget(target, FIND_TIMEOUT_MS);
		return element && generation === this.#generation ? element : null;
	}

	/** Hop over and sit by it; on the contact email, become the dot in the address for a moment. */
	async #perch(target: string, path: string | undefined, generation: number) {
		const element = await this.#find(target, path, generation);
		if (!element) return;
		this.#spotlight?.fade();
		this.#spotlight = undefined;
		await bringIntoView(element);
		const life = this.#hooks.life();
		if (!life || generation !== this.#generation || !element.isConnected) return;
		const dot = target === "contact-email" ? dotOf(element) : null;
		if (dot) await life.becomeDot(dot, EMAIL_DOT_S);
		else await life.perchBy(element);
	}

	/** To either end of the page, or one section on or back. */
	async #scroll(to: WispScroll) {
		const vh = window.innerHeight;
		const max = Math.max(0, document.documentElement.scrollHeight - vh);
		const pad = scrollPadding("top");
		const here = window.scrollY;
		let top = to === "bottom" ? max : 0;
		if (to === "next" || to === "previous") {
			const starts = [...document.querySelectorAll(SECTION_SELECTOR)]
				.map((el) => el.getBoundingClientRect().top + here - pad)
				.sort((a, b) => a - b);
			const found =
				to === "next"
					? starts.find((y) => y > here + 8)
					: starts.filter((y) => y < here - 8).at(-1);
			top =
				found ?? (to === "next" ? Math.min(max, here + vh * 0.85) : Math.max(0, here - vh * 0.85));
		}
		top = Math.min(max, Math.max(0, top));
		if (reducedMotion()) {
			window.scrollTo({ top, behavior: "instant" });
			await frame();
			return;
		}
		await glideTo(top);
	}

	async #show(target: string, path: string | undefined, generation: number) {
		const element = await this.#find(target, path, generation);
		if (!element) return;

		this.#spotlight?.fade();
		this.#spotlight = undefined;
		await bringIntoView(element);
		if (generation !== this.#generation || !element.isConnected) return;

		this.#spotlight = new Spotlight(element, SPOTLIGHT_MS);
		const rect = element.getBoundingClientRect();
		const life = this.#hooks.life();
		if (!life) return;
		const vh = window.innerHeight;
		const top = Math.max(0, rect.top);
		const focus = {
			x: rect.left,
			y: top,
			w: rect.width,
			h: Math.max(1, Math.min(vh, rect.bottom) - top),
		};
		this.#startTrail();
		const nextArrived = new Promise<void>((resolve) => (this.#nudge = resolve));
		try {
			// Finish the loop, unless the next sentence already wants something else.
			await Promise.race([life.showcase(focus), nextArrived.then(() => wait(450))]);
		} finally {
			this.#nudge = undefined;
			this.#stopTrail();
		}
		// Cancelled or disposed during the loop: no sparkles (they would bring the canvas back).
		if (generation !== this.#generation) return;
		const at = life.position;
		if (this.#effects()) this.#sparkles.pop(at.x, at.y, 10);
	}

	#startTrail() {
		if (reducedMotion()) return;
		cancelAnimationFrame(this.#trailRaf);
		const tick = () => {
			const at = this.#hooks.life()?.position;
			if (at && this.#effects()) this.#sparkles.trail(at.x, at.y);
			this.#trailRaf = requestAnimationFrame(tick);
		};
		this.#trailRaf = requestAnimationFrame(tick);
	}

	#stopTrail() {
		cancelAnimationFrame(this.#trailRaf);
		this.#trailRaf = 0;
	}
}
