import { easedRate, leadSeconds } from "../../lib/wisp/speech-plan";

const REBUFFER_S = 0.3;
const SCHEDULE_AHEAD_S = 0.05;
const TOO_LATE_S = 0.006;
const ARRIVAL_WINDOW_S = 0.3;
const RECENT_ARRIVAL_S = 1.2;

export interface TrackSource {
	speed: number;
	grain?: number;
}

export class SpeechTrack {
	readonly turn: number;
	readonly index: number;
	readonly chunks: AudioBuffer[] = [];
	readonly estimate: number;
	readonly source: TrackSource;
	complete = false;
	duration = 0;
	firstPushAt = 0;
	lastPushAt = 0;
	cancelled = false;
	scheduled = 0;
	started = false;
	firstAt: number | undefined;
	ended = false;
	rate = 1;
	#onChange: () => void;

	constructor(
		turn: number,
		index: number,
		estimate: number,
		source: TrackSource,
		onChange: () => void,
	) {
		this.turn = turn;
		this.index = index;
		this.estimate = estimate;
		this.source = source;
		this.#onChange = onChange;
	}

	get hasAudio(): boolean {
		return this.chunks.length > 0;
	}

	#arrivals: { at: number; total: number }[] = [];

	get arrivalSpeed(): number | undefined {
		const last = this.#arrivals.at(-1);
		if (!last || (last.at - this.firstPushAt) / 1000 < ARRIVAL_WINDOW_S) return undefined;
		const now = Math.max(performance.now(), last.at);
		let from = this.#arrivals[0]!;
		for (let i = this.#arrivals.length - 2; i >= 0; i--) {
			const arrival = this.#arrivals[i]!;
			if ((now - arrival.at) / 1000 >= RECENT_ARRIVAL_S) {
				from = arrival;
				break;
			}
		}
		const elapsed = (now - from.at) / 1000;
		return elapsed > 0 ? (last.total - from.total) / elapsed : undefined;
	}

	get drained(): boolean {
		return this.complete && this.scheduled >= this.chunks.length;
	}

	push(buffer: AudioBuffer) {
		if (this.complete || this.cancelled) return;
		this.chunks.push(buffer);
		this.duration += buffer.duration;
		this.lastPushAt = performance.now();
		this.firstPushAt ||= this.lastPushAt;
		this.#arrivals.push({ at: this.lastPushAt, total: this.duration });
		if (this.#arrivals.length > 64) this.#arrivals.shift();
		this.#onChange();
	}

	finish() {
		if (this.complete) return;
		this.complete = true;
		this.#onChange();
	}
}

interface Scheduled {
	source: AudioBufferSourceNode;
	track: SpeechTrack;
	at: number;
	end: number;
}

export class SpeechPlayer {
	readonly #ctx: AudioContext;
	readonly #output: AudioNode;
	#queue: SpeechTrack[] = [];
	#rebuffering = false;
	#nextTime = 0;
	#startTimers = new Map<SpeechTrack, ReturnType<typeof setTimeout>>();
	#live = new Set<Scheduled>();
	#timers = new Set<ReturnType<typeof setTimeout>>();
	#paused = false;
	#rate = 1;
	#pumping = false;
	#again = false;

	onTrackStart?: (track: SpeechTrack) => void;
	onTrackEnd?: (track: SpeechTrack) => void;
	onIdle?: () => void;
	onStall?: (track: SpeechTrack) => void;
	stalls = 0;

	constructor(ctx: AudioContext, output: AudioNode) {
		this.#ctx = ctx;
		this.#output = output;
	}

	set rate(rate: number) {
		this.#rate = rate;
	}

	get rate(): number {
		return this.#rate;
	}

	track(turn: number, index: number, estimate: number, source: TrackSource): SpeechTrack {
		return new SpeechTrack(turn, index, estimate, source, () => this.#pump());
	}

	play(track: SpeechTrack) {
		if (track.cancelled || track.ended || this.#queue.includes(track)) return;
		this.#queue.push(track);
		this.#pump();
	}

	heard(track: SpeechTrack): boolean {
		if (track.ended && track.firstAt !== undefined) return true;
		return track.firstAt !== undefined && this.#ctx.currentTime >= track.firstAt;
	}

	has(track: SpeechTrack): boolean {
		return this.#queue.includes(track);
	}

	park(track: SpeechTrack): boolean {
		const at = this.#queue.indexOf(track);
		if (at < 0) return false;
		const mine = [...this.#live].filter((entry) => entry.track === track);
		if (mine.some((entry) => entry.at <= this.#ctx.currentTime)) return false;
		for (const entry of mine) this.#kill(entry);
		const timer = this.#startTimers.get(track);
		if (timer !== undefined) {
			clearTimeout(timer);
			this.#timers.delete(timer);
			this.#startTimers.delete(track);
		}
		track.scheduled = 0;
		track.started = false;
		track.firstAt = undefined;
		this.#queue.splice(at, 1);
		let next = 0;
		for (const entry of this.#live) next = Math.max(next, entry.end);
		this.#nextTime = next;
		return true;
	}

	cancel(track: SpeechTrack) {
		track.cancelled = true;
		const at = this.#queue.indexOf(track);
		if (at < 0) return;
		this.#queue.splice(at, 1);
		for (const entry of [...this.#live]) {
			if (entry.track === track) this.#kill(entry);
		}
		this.#pump();
	}

	get speaking(): boolean {
		return this.#live.size > 0 || this.#queue.length > 0;
	}

	get sounding(): boolean {
		return this.#live.size > 0;
	}

	get paused(): boolean {
		return this.#paused;
	}

	get queuedSeconds(): number {
		return Math.max(0, this.#nextTime - this.#ctx.currentTime);
	}

	pause() {
		if (this.#paused) return;
		this.#paused = true;
		this.#silence();
		for (const track of this.#queue) {
			track.scheduled = 0;
			track.started = false;
			track.firstAt = undefined;
		}
		this.#rebuffering = false;
		this.#nextTime = 0;
	}

	resume() {
		if (!this.#paused) return;
		this.#paused = false;
		this.#pump();
	}

	stop() {
		this.#silence();
		this.#queue = [];
		this.#rebuffering = false;
		this.#nextTime = 0;
		this.#paused = false;
	}

	#silence() {
		for (const timer of this.#timers) clearTimeout(timer);
		this.#timers.clear();
		this.#startTimers.clear();
		for (const entry of [...this.#live]) this.#kill(entry);
	}

	#kill(entry: Scheduled) {
		this.#live.delete(entry);
		entry.source.onended = null;
		try {
			entry.source.stop();
		} catch {
			void 0;
		}
		entry.source.disconnect();
	}

	#unscheduled(track: SpeechTrack): number {
		let seconds = 0;
		for (let i = track.scheduled; i < track.chunks.length; i++)
			seconds += track.chunks[i]!.duration;
		return seconds;
	}

	#ready(track: SpeechTrack): boolean {
		if (track.complete) return true;
		const waiting = this.#unscheduled(track);
		const { speed, grain = 0 } = track.source;
		if (track.started) {
			if (!this.#rebuffering) return true;
			const now = Math.min(speed, track.arrivalSpeed ?? speed);
			const rest = waiting + Math.max(0, track.estimate - track.duration);
			return waiting >= Math.max(REBUFFER_S, leadSeconds(rest, now, track.rate, grain));
		}
		const total = Math.max(track.estimate, track.duration);
		return waiting >= leadSeconds(total, speed, easedRate(this.#rate, speed), grain);
	}

	#pump() {
		if (this.#paused) return;
		if (this.#pumping) {
			this.#again = true;
			return;
		}
		this.#pumping = true;
		try {
			do {
				this.#again = false;
				this.#pumpOnce();
			} while (this.#again && !this.#paused);
		} finally {
			this.#pumping = false;
		}
	}

	#pumpOnce() {
		for (const track of [...this.#queue]) {
			if (track.ended) continue;
			if (track.drained) {
				if (![...this.#live].some((entry) => entry.track === track)) this.#end(track);
				continue;
			}
			const now = this.#ctx.currentTime;
			if (track.started && !this.#rebuffering && this.#nextTime < now) {
				this.#rebuffering = !track.complete;
				if (this.#rebuffering) {
					this.stalls++;
					this.onStall?.(track);
				}
			}
			if (track.scheduled < track.chunks.length && this.#ready(track)) {
				this.#rebuffering = false;
				this.#schedule(track);
			}
			if (!track.drained) break;
		}
		if (!this.#queue.length && !this.#live.size) this.onIdle?.();
	}

	#schedule(track: SpeechTrack) {
		const ctx = this.#ctx;
		const now = ctx.currentTime;
		if (this.#nextTime < now) this.#nextTime = now + SCHEDULE_AHEAD_S;
		else if (this.#nextTime < now + TOO_LATE_S) this.#nextTime = now + TOO_LATE_S;
		if (!track.started) {
			track.started = true;
			track.firstAt = this.#nextTime;
			track.rate = easedRate(this.#rate, track.source.speed);
			const timers = this.#timers;
			const timer = setTimeout(
				() => {
					timers.delete(timer);
					this.#startTimers.delete(track);
					if (!track.cancelled) this.onTrackStart?.(track);
				},
				Math.max(0, (this.#nextTime - now) * 1000),
			);
			timers.add(timer);
			this.#startTimers.set(track, timer);
		}
		while (track.scheduled < track.chunks.length) {
			const buffer = track.chunks[track.scheduled++]!;
			const source = ctx.createBufferSource();
			source.buffer = buffer;
			source.playbackRate.value = track.rate;
			source.connect(this.#output);
			source.start(this.#nextTime);
			const at = this.#nextTime;
			this.#nextTime += buffer.duration / track.rate;
			const entry: Scheduled = { source, track, at, end: this.#nextTime };
			this.#live.add(entry);
			source.onended = () => {
				entry.source.disconnect();
				if (!this.#live.delete(entry)) return;
				if (track.drained && ![...this.#live].some((other) => other.track === track)) {
					this.#end(track);
				}
				this.#pump();
			};
		}
	}

	#end(track: SpeechTrack) {
		if (track.ended) return;
		track.ended = true;
		const at = this.#queue.indexOf(track);
		if (at >= 0) this.#queue.splice(at, 1);
		this.onTrackEnd?.(track);
	}
}
