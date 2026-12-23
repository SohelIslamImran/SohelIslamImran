import { clamp, mix, smoothstep } from "./motion";
import type { Point } from "./spatial";

export const ECHO_POINTS = 21;
const LAST = ECHO_POINTS - 1;
const DRAW_SECONDS = 1.12;
const FADE_SECONDS = 0.85;
const PAUSE = 0.36;

interface Motif {
	path: Float32Array;
	tune: readonly number[];
}

function motif(points: Point[]): Motif {
	const xs = points.map((p) => p.x);
	const ys = points.map((p) => p.y);
	const left = Math.min(...xs),
		top = Math.min(...ys);
	const width = Math.max(...xs) - left,
		height = Math.max(...ys) - top;
	const scale = Math.min(2.65 / Math.max(1, width), 1.02 / Math.max(1, height));
	const path = new Float32Array(ECHO_POINTS * 2);
	const distance = [0];
	for (let i = 1; i < points.length; i++) {
		distance.push(distance[i - 1]! + Math.hypot(xs[i]! - xs[i - 1]!, ys[i]! - ys[i - 1]!));
	}
	let j = 1;
	for (let i = 0; i <= LAST; i++) {
		const at = (distance.at(-1)! * i) / LAST;
		while (j < points.length - 1 && distance[j]! < at) j++;
		const t = (at - distance[j - 1]!) / Math.max(0.001, distance[j]! - distance[j - 1]!);
		path[2 * i] = (mix(xs[j - 1]!, xs[j]!, t) - left - width / 2) * scale;
		path[2 * i + 1] = (top + height / 2 - mix(ys[j - 1]!, ys[j]!, t)) * scale;
	}
	const tune = [0, 6, 12, 18].map((i) => Math.round(2 + path[2 * i + 1]! * 4));
	return { path, tune };
}

function pulseSong(levels: number[]) {
	const peaks = levels.length >= 5 ? levels : [0, 0.55, 1, 0.62, 0, 0.38, 0.75, 0.45, 0.24];
	return motif(peaks.map((v, i) => ({ x: (i * 120) / (peaks.length - 1), y: -v * 55 })));
}

export class Echo {
	#stroke: Point[] = [];
	#length = 0;
	#lastAt = -Infinity;
	#readyAt = -Infinity;
	#memory?: Motif;
	#dreamed = false;
	#levels: number[] = [];
	#nextLevel = 0;
	#at = 0;
	#song?: Motif;
	#dream = false;
	#requested = false;
	#sounded = false;
	progress = 0;
	opacity = 0;
	focus = 0;

	get path() {
		return this.#song?.path;
	}

	get active() {
		return !!this.#song;
	}

	get dreaming() {
		return this.#dream;
	}

	hear(level: number, now: number) {
		if (now < this.#nextLevel) return;
		this.#nextLevel = now + 0.08;
		if (this.#levels.length === 32) this.#levels.shift();
		this.#levels.push(clamp(level, 0, 1));
	}

	forgetVoice() {
		this.#levels = [];
	}

	trace(point: Point, now: number) {
		if (now < this.#readyAt || this.active) return;
		if (now - this.#lastAt > PAUSE) this.clearStroke();
		const last = this.#stroke.at(-1);
		if (last) {
			const d = Math.hypot(point.x - last.x, point.y - last.y);
			if (d < 3) return;
			if (d > 90) this.clearStroke();
			else this.#length += d;
		}
		this.#lastAt = now;
		if (this.#stroke.length === 64) {
			const first = this.#stroke.shift()!;
			this.#length -= Math.hypot(this.#stroke[0]!.x - first.x, this.#stroke[0]!.y - first.y);
		}
		this.#stroke.push(point);
	}

	clearStroke() {
		this.#stroke.length = 0;
		this.#length = 0;
	}

	get loop() {
		if (this.#stroke.length < 9 || this.#length <= 115) return false;
		const first = this.#stroke[0]!,
			last = this.#stroke.at(-1)!;
		const chord = Math.hypot(first.x - last.x, first.y - last.y);
		return this.#length > chord * 1.65;
	}

	imitate(now: number) {
		if (!this.#stroke.length || now - this.#lastAt < PAUSE) return false;
		const copy = this.loop && now - this.#lastAt < 1.6;
		if (copy) {
			this.#memory = motif(this.#stroke);
			this.#dreamed = false;
			this.#start(this.#memory, now);
		}
		this.clearStroke();
		return copy;
	}

	sing(now: number) {
		this.#start(this.#memory ?? pulseSong(this.#levels), now);
		this.#requested = true;
		this.forgetVoice();
	}

	dream(now: number) {
		if (!this.#memory || this.#dreamed || this.active) return;
		this.#dreamed = true;
		this.#start(this.#memory, now);
		this.#dream = true;
	}

	#start(song: Motif, now: number) {
		this.#at = now;
		this.#readyAt = now + 6;
		this.#song = song;
		this.#dream = false;
		this.#requested = false;
		this.#sounded = false;
		this.clearStroke();
	}

	stop() {
		this.#song = undefined;
		this.#dream = false;
		this.progress = this.opacity = this.focus = 0;
		this.clearStroke();
	}

	step(now: number, quiet: boolean): readonly number[] | undefined {
		const song = this.#song;
		if (!song) return;
		const t = (now - this.#at) * (this.#dream ? 0.6 : 1);
		if ((!quiet && !this.#requested) || t > DRAW_SECONDS + FADE_SECONDS) {
			this.stop();
			return;
		}
		this.progress = clamp(t / DRAW_SECONDS, 0, 1);
		this.opacity =
			smoothstep(0, 0.12, t) *
			smoothstep(DRAW_SECONDS + FADE_SECONDS, DRAW_SECONDS + 0.16, t) *
			(this.#dream ? 0.55 : 1);
		const pos = this.progress * LAST;
		const i = Math.min(LAST - 1, Math.floor(pos));
		this.focus = mix(song.path[2 * i]!, song.path[2 * i + 2]!, pos - i);
		if (!this.#dream && !this.#sounded && t > 0.13) {
			this.#sounded = true;
			return song.tune;
		}
	}
}
