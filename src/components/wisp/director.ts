import { applyAccent, applyThemeMode } from "../appearance";
import { easeInOut, glideDuration } from "../../lib/wisp/motion";
import { hexToRgb, hslToRgb, hueOf, type Rgb } from "../../lib/wisp/palette";
import type { WispAction, WispScroll } from "../../lib/wisp/protocol";
import type { WispLife } from "./life";
import { narrow, dotOf } from "./stage";

export interface DirectorHooks {
	life: () => WispLife | null;
	origin: () => Element | null;
	path: () => string;
	navigate: (href: string) => Promise<void>;
	onHide: () => void;
	onNowhereToHide?: () => void;
	effects?: () => boolean;
}

const SPOTLIGHT_MS = 5600;
const FIND_TIMEOUT_MS = 3000;
const EMAIL_DOT_S = 6;
const SECTION_SELECTOR = "main section[id], main [data-wisp-section]";

const TARGET_ALIASES: Record<string, readonly string[]> = {
	"project-demo": [
		"project-try-it",
		"project-how-it-works",
		"project-anatomy",
		"project-links",
		"project-overview",
		"project-title",
	],
	"project-overview": ["project-overview", "project-title", "project-poster"],
	"project-how-it-works": ["project-how-it-works", "project-anatomy", "project-overview"],
	"project-try-it": ["project-try-it", "project-links", "project-anatomy", "project-overview"],
	"project-links": ["project-links", "project-try-it", "project-overview"],
};

const reducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));
const frame = () => new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));

function findTarget(target: string): HTMLElement | null {
	const marked = document.querySelector<HTMLElement>(`[data-wisp-target="${CSS.escape(target)}"]`);
	if (marked) return marked;
	for (const alias of TARGET_ALIASES[target] ?? []) {
		const fallback = document.querySelector<HTMLElement>(
			`[data-wisp-target="${CSS.escape(alias)}"]`,
		);
		if (fallback) return fallback;
	}
	if (target.startsWith("project-")) {
		const card = document.querySelector<HTMLElement>('[data-wisp-target^="project:"]');
		if (card) return card;
	}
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

const TAKEOVER_EVENTS = ["wheel", "touchstart", "pointerdown", "keydown"] as const;

function glideTo(top: number): Promise<void> {
	const start = window.scrollY;
	const distance = top - start;
	if (Math.abs(distance) < 2) return Promise.resolve();
	const duration = glideDuration(distance, window.innerHeight);
	return new Promise<void>((resolve) => {
		let raf = 0;
		let done = false;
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
			window.scrollTo({ top: start + distance * easeInOut(t), behavior: "instant" });
			if (t < 1) raf = requestAnimationFrame(tick);
			else finish();
		};
		for (const type of TAKEOVER_EVENTS) window.addEventListener(type, finish, { passive: true });
		document.addEventListener("visibilitychange", finish);
		raf = requestAnimationFrame(tick);
	});
}

const PHONE_TALK_ROOM = 190;

async function bringIntoView(element: HTMLElement) {
	const rect = element.getBoundingClientRect();
	const vh = window.innerHeight;
	const padTop = scrollPadding("top");
	const padBottom = scrollPadding("bottom") + (narrow() ? PHONE_TALK_ROOM : 0);
	const tall = rect.height > vh * 0.7;
	const comfortable = tall
		? rect.top >= Math.max(40, padTop) && rect.top < vh * 0.35
		: rect.top >= Math.max(60, padTop) && rect.bottom <= vh - Math.max(60, padBottom);
	if (comfortable) return;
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

const WARM_GLINT = "#ffd36e";

const css = ([r, g, b]: Rgb) =>
	`rgb(${Math.round(r * 255)} ${Math.round(g * 255)} ${Math.round(b * 255)})`;

function accentFamily() {
	const value = accentColor();
	const channels = value.match(/[\d.]+/g)?.map(Number);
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

class Spotlight {
	#node: HTMLDivElement;
	#element: HTMLElement;
	#raf = 0;
	#timer: ReturnType<typeof setTimeout>;
	#gone = false;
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
		const top = Math.max(rect.top, -pad * 2);
		const bottom = Math.min(rect.bottom, vh + pad * 2);
		const style = this.#node.style;
		const at = `${rect.left - pad}px ${top - pad}px`;
		if (at !== this.#at) style.translate = this.#at = at;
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

	confetti(x: number, y: number) {
		if (reducedMotion()) return;
		this.#ensure();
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

export class WispDirector {
	#hooks: DirectorHooks;
	#queue: Promise<void> = Promise.resolve();
	#generation = 0;
	#spotlight: Spotlight | undefined;
	#sparkles = new Sparkles();
	#trailRaf = 0;
	#nudge: (() => void) | undefined;

	constructor(hooks: DirectorHooks) {
		this.#hooks = hooks;
	}

	run(actions: readonly WispAction[]) {
		if (!actions.length) return;
		this.#nudge?.();
		const generation = this.#generation;
		for (const action of actions) {
			this.#queue = this.#queue
				.then(() =>
					generation === this.#generation ? this.#perform(action, generation) : undefined,
				)
				.catch(() => {});
		}
	}

	cancel() {
		this.#generation++;
		this.#nudge?.();
		this.#spotlight?.fade();
		this.#spotlight = undefined;
	}

	#effects(): boolean {
		return this.#hooks.effects?.() ?? true;
	}

	sparkle() {
		const at = this.#hooks.life()?.position;
		if (at && this.#effects()) this.#sparkles.pop(at.x, at.y, 12);
	}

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

	async #find(target: string, path: string | undefined, generation: number) {
		let element = findTarget(target);
		if (!element && path && path !== this.#hooks.path()) {
			await this.#navigate(path);
			if (generation !== this.#generation) return null;
		}
		element ??= await waitForTarget(target, FIND_TIMEOUT_MS);
		return element && generation === this.#generation ? element : null;
	}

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
			await Promise.race([life.showcase(focus), nextArrived.then(() => wait(450))]);
		} finally {
			this.#nudge = undefined;
			this.#stopTrail();
		}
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
