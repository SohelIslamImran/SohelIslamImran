import { easedRate, leadSeconds } from "../../lib/wisp/speech-plan";

/**
 * Plays Wisp's speech, sentence by sentence, without ever cutting a sentence
 * short.
 *
 * Each sentence is a `SpeechTrack`: audio chunks arrive while it is still
 * being made (streamed from the server, or generated on the device), and the
 * track says when it is complete. The player:
 *
 * - **Buffers just enough before starting.** A track starts once it can play
 *   to the end without running dry, given how fast its audio is being made
 *   (`speech-plan.ts`). Fast sources start almost at once; a slower device
 *   plays a touch lower (`easedRate`, fixed per sentence so its pitch never
 *   moves) and waits a little longer instead of stuttering.
 * - **Treats running dry as a pause, never as the end.** If audio still runs
 *   out (a busy moment on the page, a slow network), the track waits for a
 *   little more and carries on. Only a complete track that has played its last
 *   sample ends. (The old player reported "idle" whenever its queue emptied,
 *   and a reply could finish, and drop the rest of its words, mid-sentence.)
 * - **Chains tracks gaplessly.** The next queued track is scheduled right
 *   after the current one's last chunk, on the audio clock, so navigation and
 *   other main-thread work between sentences can't open a gap.
 * - **Can pause and resume.** On a possible interruption the session pauses;
 *   if it was only noise, playback resumes from the start of the sentence it
 *   was in, so Wisp never loses its thread to a cough.
 *
 * Scheduled audio lives on the audio thread, so it keeps playing through
 * route changes, scrolling, and spotlight animations.
 */

/** Audio kept in hand after a stall before carrying on, so a stall isn't followed by stutter. */
const REBUFFER_S = 0.3;
/** Delay between scheduling a chunk and its playback, so the first samples are never late. */
const SCHEDULE_AHEAD_S = 0.05;
/**
 * A chunk due sooner than this can't be scheduled in time (a render quantum
 * or two): it starts `SCHEDULE_AHEAD_S` from now instead. Anything later
 * keeps its place, so a chunk that arrives just in time never opens a gap.
 */
const TOO_LATE_S = 0.006;
/** Arrival measured over less than this is noise. */
const ARRIVAL_WINDOW_S = 0.3;
/** Arrival speed is judged over the latest stretch this long, so a late slowdown shows. */
const RECENT_ARRIVAL_S = 1.2;

export interface TrackSource {
	/** Audio seconds made per wall-clock second (before playback rate), as last measured. */
	speed: number;
	/** Seconds of audio in each chunk as it arrives (nothing comes in between); 0 if it flows. */
	grain?: number;
}

export class SpeechTrack {
	readonly turn: number;
	readonly index: number;
	readonly chunks: AudioBuffer[] = [];
	/** Expected length in seconds of audio (before playback rate), from the text. */
	readonly estimate: number;
	readonly source: TrackSource;
	complete = false;
	/** Seconds of audio received. */
	duration = 0;
	/** When its first and latest chunks arrived (ms, `performance.now()`), for measuring its source. */
	firstPushAt = 0;
	lastPushAt = 0;
	/** Dropped by the session (it fell back to another voice): never plays. */
	cancelled = false;
	/** Chunks handed to the audio clock (reset by a pause). */
	scheduled = 0;
	started = false;
	/** When its first sound is due on the audio clock (s), once scheduled. */
	firstAt: number | undefined;
	ended = false;
	/** Playback rate, fixed when the track starts, so a sentence never changes pitch. */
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

	/** Each chunk's arrival (ms) with the audio received by then (s); the latest few. */
	#arrivals: { at: number; total: number }[] = [];

	/**
	 * Audio seconds arriving per second right now: over the latest stretch
	 * (`RECENT_ARRIVAL_S`, up to now, so a gap counts), once there is enough
	 * to tell. A sentence that starts fast and slows late is judged by how it
	 * arrives now, not on average.
	 */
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

	/** Every chunk is in and on the audio clock. */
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

	/** No more audio is coming for this sentence. */
	finish() {
		if (this.complete) return;
		this.complete = true;
		this.#onChange();
	}
}

interface Scheduled {
	source: AudioBufferSourceNode;
	track: SpeechTrack;
	/** When it starts and ends on the audio clock (s). */
	at: number;
	end: number;
}

export class SpeechPlayer {
	readonly #ctx: AudioContext;
	readonly #output: AudioNode;
	/** Tracks not yet ended, in order: some playing out, one being scheduled, some waiting. */
	#queue: SpeechTrack[] = [];
	#rebuffering = false;
	#nextTime = 0;
	/** Each started track's pending `onTrackStart` (so a parked one can take it back). */
	#startTimers = new Map<SpeechTrack, ReturnType<typeof setTimeout>>();
	#live = new Set<Scheduled>();
	#timers = new Set<ReturnType<typeof setTimeout>>();
	#paused = false;
	#rate = 1;
	#pumping = false;
	#again = false;

	/** A track's first sample is being heard (again, after a resume). */
	onTrackStart?: (track: SpeechTrack) => void;
	/** A complete track has played its last sample. */
	onTrackEnd?: (track: SpeechTrack) => void;
	/** Nothing is playing or waiting to play. */
	onIdle?: () => void;
	/** A started track ran dry mid-sentence (a stutter the visitor hears). */
	onStall?: (track: SpeechTrack) => void;
	/** Times a started track ran dry, since the player was made. */
	stalls = 0;

	constructor(ctx: AudioContext, output: AudioNode) {
		this.#ctx = ctx;
		this.#output = output;
	}

	/** Playback rate of every chunk (the voice's character): pitch and formants rise together. */
	set rate(rate: number) {
		this.#rate = rate;
	}

	get rate(): number {
		return this.#rate;
	}

	/** Creates a track for one sentence. It plays only once `play()` queues it. */
	track(turn: number, index: number, estimate: number, source: TrackSource): SpeechTrack {
		return new SpeechTrack(turn, index, estimate, source, () => this.#pump());
	}

	/** Queues a track to play after everything already queued. */
	play(track: SpeechTrack) {
		if (track.cancelled || track.ended || this.#queue.includes(track)) return;
		this.#queue.push(track);
		this.#pump();
	}

	/** Whether any of this track has sounded, by the audio clock. */
	heard(track: SpeechTrack): boolean {
		if (track.ended && track.firstAt !== undefined) return true;
		return track.firstAt !== undefined && this.#ctx.currentTime >= track.firstAt;
	}

	/** Whether this track is queued or playing. */
	has(track: SpeechTrack): boolean {
		return this.#queue.includes(track);
	}

	/**
	 * Takes a queued track that hasn't started back out of the queue, keeping
	 * its audio, so it can be queued again later (a sentence before it is being
	 * read another way). False if it has started, or isn't queued.
	 */
	park(track: SpeechTrack): boolean {
		const at = this.#queue.indexOf(track);
		if (at < 0) return false;
		const mine = [...this.#live].filter((entry) => entry.track === track);
		// Already sounding: too late.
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
		// What follows is scheduled from the end of what still plays.
		let next = 0;
		for (const entry of this.#live) next = Math.max(next, entry.end);
		this.#nextTime = next;
		return true;
	}

	/** Drops one track (it fell back to another voice). Stops it if it was sounding. */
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

	/** Audio is scheduled or playing, or a queued track is waiting for its audio. */
	get speaking(): boolean {
		return this.#live.size > 0 || this.#queue.length > 0;
	}

	/** Audio is actually coming out right now (not waiting or paused). */
	get sounding(): boolean {
		return this.#live.size > 0;
	}

	get paused(): boolean {
		return this.#paused;
	}

	/** Seconds until everything scheduled has played. */
	get queuedSeconds(): number {
		return Math.max(0, this.#nextTime - this.#ctx.currentTime);
	}

	/**
	 * Stops the sound but keeps every unfinished track: `resume()` replays
	 * from the start of the sentence that was being heard.
	 */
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

	/** Stops and forgets everything (a new turn, a real interruption, close). */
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
			// Not started yet.
		}
		entry.source.disconnect();
	}

	#unscheduled(track: SpeechTrack): number {
		let seconds = 0;
		for (let i = track.scheduled; i < track.chunks.length; i++)
			seconds += track.chunks[i]!.duration;
		return seconds;
	}

	/** Whether this track may start (or carry on after running dry). */
	#ready(track: SpeechTrack): boolean {
		if (track.complete) return true;
		const waiting = this.#unscheduled(track);
		const { speed, grain = 0 } = track.source;
		if (track.started) {
			if (!this.#rebuffering) return true;
			// After running dry, enough in hand to play the rest without another stall, at
			// the speed this sentence is really arriving (the device may have slowed).
			const now = Math.min(speed, track.arrivalSpeed ?? speed);
			const rest = waiting + Math.max(0, track.estimate - track.duration);
			return waiting >= Math.max(REBUFFER_S, leadSeconds(rest, now, track.rate, grain));
		}
		const total = Math.max(track.estimate, track.duration);
		return waiting >= leadSeconds(total, speed, easedRate(this.#rate, speed), grain);
	}

	#pump() {
		if (this.#paused) return;
		// A track's end can queue the next one from inside a pump: run again rather than nest.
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
				// Playing out, or over: one with nothing left sounding (no audio ever came, or
				// it all played before the track was finished) ends now.
				if (![...this.#live].some((entry) => entry.track === track)) this.#end(track);
				continue;
			}
			// The track being scheduled.
			const now = this.#ctx.currentTime;
			if (track.started && !this.#rebuffering && this.#nextTime < now) {
				// Ran dry mid-sentence: a pause, not the end. Wait for a little more.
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
			// All of it is on the clock: the next track continues right after, gaplessly when ready.
		}
		if (!this.#queue.length && !this.#live.size) this.onIdle?.();
	}

	#schedule(track: SpeechTrack) {
		const ctx = this.#ctx;
		const now = ctx.currentTime;
		// Ran dry (or the first chunk): start a little ahead. Just in time: right away, no gap.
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
