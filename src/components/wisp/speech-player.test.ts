import { describe, expect, it } from "bun:test";
import { SpeechPlayer, type SpeechTrack } from "./speech-player";

/** A tiny audio clock: sources play at their start time and end after their buffer's length. */
class FakeContext {
	currentTime = 0;
	sources: FakeSource[] = [];

	createBufferSource() {
		const source = new FakeSource(this);
		this.sources.push(source);
		return source;
	}

	/** Moves time forward, ending sources whose audio has played out (in order). */
	advance(seconds: number) {
		const until = this.currentTime + seconds;
		for (;;) {
			const next = this.sources
				.filter((s) => s.startAt !== undefined && !s.stopped && !s.done)
				.sort((a, b) => a.endsAt - b.endsAt)[0];
			if (!next || next.endsAt > until) break;
			this.currentTime = next.endsAt;
			next.done = true;
			next.onended?.();
		}
		this.currentTime = until;
	}
}

class FakeSource {
	buffer: { duration: number } | null = null;
	playbackRate = { value: 1 };
	startAt: number | undefined;
	stopped = false;
	done = false;
	onended: (() => void) | null = null;
	#ctx: FakeContext;

	constructor(ctx: FakeContext) {
		this.#ctx = ctx;
	}

	get endsAt() {
		return (this.startAt ?? 0) + (this.buffer?.duration ?? 0) / this.playbackRate.value;
	}

	connect() {}
	disconnect() {}
	start(at: number) {
		this.startAt = Math.max(at, this.#ctx.currentTime);
	}
	stop() {
		this.stopped = true;
	}
}

const chunk = (duration: number) => ({ duration }) as AudioBuffer;

function setup() {
	const ctx = new FakeContext();
	const player = new SpeechPlayer(ctx as unknown as AudioContext, {} as AudioNode);
	const events: string[] = [];
	player.onTrackStart = (track) => events.push(`start ${track.index}`);
	player.onTrackEnd = (track) => events.push(`end ${track.index}`);
	return { ctx, player, events };
}

/** Lets the start-notification timers fire. */
const tick = () => new Promise((resolve) => setTimeout(resolve, 80));

describe("SpeechPlayer", () => {
	it("never ends a sentence when its audio runs dry mid-way", async () => {
		const { ctx, player, events } = setup();
		const track = player.track(1, 0, 1, { speed: 4 });
		player.play(track);
		track.push(chunk(0.5));
		await tick();
		// The first half plays out and nothing more has arrived: that's a pause, not the end.
		ctx.advance(1);
		expect(events).toEqual(["start 0"]);
		expect(player.speaking).toBe(true);
		track.push(chunk(0.5));
		track.finish();
		ctx.advance(1);
		expect(events).toEqual(["start 0", "end 0"]);
		expect(player.speaking).toBe(false);
	});

	it("waits for enough audio before starting a slow source", async () => {
		const { ctx, player, events } = setup();
		// 4 s expected, made at half real time: it must not start on the first scrap.
		const track = player.track(1, 0, 4, { speed: 0.5 });
		player.play(track);
		track.push(chunk(0.2));
		await tick();
		expect(ctx.sources.length).toBe(0);
		for (let i = 0; i < 14; i++) track.push(chunk(0.2));
		await tick();
		expect(ctx.sources.length).toBeGreaterThan(0);
		expect(events).toEqual(["start 0"]);
	});

	/**
	 * Feeds a track the way an on-device voice does: `first` seconds, then
	 * `grain` seconds at a time, each made at `speed`. Returns how often it ran dry.
	 */
	function stream(source: { speed: number; grain?: number }, first: number, grain: number) {
		const { ctx, player } = setup();
		player.rate = 1.24;
		const total = 3;
		const track = player.track(1, 0, total, source);
		player.play(track);
		let made = 0;
		for (let size = first; made < total; size = grain) {
			const piece = Math.min(size, total - made);
			// Time passes while the piece is made, then it arrives.
			ctx.advance(piece / source.speed);
			made += piece;
			track.push(chunk(piece));
		}
		track.finish();
		ctx.advance(10);
		return player.stalls;
	}

	it("holds enough in hand to last from one chunk to the next", () => {
		// Pocket's old chunks (0.24 s, then 0.96 s): planned as if audio flowed, it ran dry.
		expect(stream({ speed: 2.3 }, 0.24, 0.96)).toBeGreaterThan(0);
		// Told the chunk size, the player waits for the second chunk and never runs dry.
		expect(stream({ speed: 2.3, grain: 0.96 }, 0.24, 0.96)).toBe(0);
		// Small, steady chunks on a fast or a slow device.
		expect(stream({ speed: 2.3, grain: 0.24 }, 0.16, 0.24)).toBe(0);
		expect(stream({ speed: 1.1, grain: 0.24 }, 0.16, 0.24)).toBe(0);
	});

	it("ends a sentence whose audio all played before it was finished", () => {
		const { ctx, player, events } = setup();
		const first = player.track(1, 0, 0.5, { speed: 4 });
		const second = player.track(1, 1, 0.5, { speed: 4 });
		player.play(first);
		player.play(second);
		first.push(chunk(0.5));
		ctx.advance(1);
		// Its producer says "done" only after the last sound: it still ends, and the next plays.
		first.finish();
		expect(events.filter((e) => e.startsWith("end"))).toEqual(["end 0"]);
		second.push(chunk(0.5));
		second.finish();
		ctx.advance(1);
		expect(events.filter((e) => e.startsWith("end"))).toEqual(["end 0", "end 1"]);
		expect(player.speaking).toBe(false);
	});

	it("plays a chunk that arrives just in time without a gap", () => {
		const { ctx, player } = setup();
		const track = player.track(1, 0, 1, { speed: 4 });
		player.play(track);
		track.push(chunk(0.5));
		const [first] = ctx.sources;
		// 10 ms before the first chunk runs out, the next arrives.
		ctx.advance(first!.endsAt - 0.01);
		track.push(chunk(0.5));
		expect(ctx.sources[1]!.startAt).toBeCloseTo(first!.endsAt, 6);
		expect(player.stalls).toBe(0);
	});

	it("after a stall, waits for enough to finish at the speed audio really arrives", () => {
		const { ctx, player } = setup();
		player.rate = 1.24;
		// Planned at 2.3x, but the device slows to 0.8x: one stall, then no more.
		const source = { speed: 2.3, grain: 0.24 };
		const total = 6;
		const track = player.track(1, 0, total, source);
		player.play(track);
		let made = 0;
		let clock = 0;
		const realNow = performance.now;
		performance.now = () => clock * 1000;
		try {
			for (let size = 0.16; made < total; size = 0.24) {
				const piece = Math.min(size, total - made);
				const wait = piece / (made < 0.5 ? 2.3 : 0.8);
				clock += wait;
				ctx.advance(wait);
				made += piece;
				track.push(chunk(piece));
			}
			track.finish();
			ctx.advance(20);
		} finally {
			performance.now = realNow;
		}
		expect(player.stalls).toBeLessThanOrEqual(1);
	});

	it("plays a chunk due within a few milliseconds right after the last, not 45 ms later", () => {
		const { ctx, player } = setup();
		const track = player.track(1, 0, 1, { speed: 4 });
		player.play(track);
		track.push(chunk(0.5));
		const [first] = ctx.sources;
		// 4 ms before the first chunk runs out: too soon to keep its exact place.
		ctx.advance(first!.endsAt - 0.004);
		track.push(chunk(0.5));
		expect(ctx.sources[1]!.startAt! - first!.endsAt).toBeLessThan(0.01);
	});

	it("judges arrival by the latest stretch, so a sentence that slows late shows it", () => {
		const { player } = setup();
		const track = player.track(1, 0, 6, { speed: 3 });
		let clock = 0;
		const realNow = performance.now;
		performance.now = () => clock * 1000;
		try {
			// Three seconds arriving at 3x, then two at 0.5x.
			for (let i = 0; i < 10; i++) {
				clock += 0.1;
				track.push(chunk(0.3));
			}
			for (let i = 0; i < 10; i++) {
				clock += 0.2;
				track.push(chunk(0.1));
			}
			expect(track.arrivalSpeed).toBeCloseTo(0.5, 1);
			// Nothing for a while: arrival is slower still.
			clock += 1;
			expect(track.arrivalSpeed!).toBeLessThan(0.3);
		} finally {
			performance.now = realNow;
		}
	});

	it("chains queued sentences on the audio clock without a gap", async () => {
		const { ctx, player } = setup();
		const first = player.track(1, 0, 1, { speed: 4 });
		const second = player.track(1, 1, 1, { speed: 4 });
		player.play(first);
		player.play(second);
		first.push(chunk(1));
		first.finish();
		second.push(chunk(1));
		second.finish();
		const [a, b] = ctx.sources;
		expect(b!.startAt).toBeCloseTo(a!.endsAt);
	});

	it("pauses and resumes from the start of the sentence being heard", async () => {
		const { ctx, player, events } = setup();
		const track = player.track(1, 0, 1, { speed: 4 });
		player.play(track);
		track.push(chunk(1));
		track.finish();
		await tick();
		ctx.advance(0.4);
		player.pause();
		expect(player.sounding).toBe(false);
		expect(player.speaking).toBe(true);
		player.resume();
		await tick();
		expect(events).toEqual(["start 0", "start 0"]);
		ctx.advance(2);
		expect(events.at(-1)).toBe("end 0");
	});

	it("keeps a sentence that was playing out when paused", async () => {
		const { ctx, player, events } = setup();
		const first = player.track(1, 0, 1, { speed: 4 });
		const second = player.track(1, 1, 1, { speed: 4 });
		player.play(first);
		player.play(second);
		first.push(chunk(1));
		first.finish();
		// The first is fully scheduled and the second is waiting for audio.
		player.pause();
		player.resume();
		second.push(chunk(1));
		second.finish();
		ctx.advance(5);
		expect(events.filter((e) => e.startsWith("end"))).toEqual(["end 0", "end 1"]);
	});

	it("drops a cancelled sentence and moves on", () => {
		const { ctx, player, events } = setup();
		const first = player.track(1, 0, 1, { speed: 4 });
		const second = player.track(1, 1, 1, { speed: 4 });
		player.play(first);
		player.play(second);
		player.cancel(first);
		second.push(chunk(1));
		second.finish();
		ctx.advance(2);
		expect(events.filter((e) => e.startsWith("end"))).toEqual(["end 1"]);
		expect((first as SpeechTrack).cancelled).toBe(true);
	});

	it("ends an empty, complete sentence at once", () => {
		const { player, events } = setup();
		const track = player.track(1, 0, 1, { speed: 4 });
		player.play(track);
		track.finish();
		expect(events).toEqual(["end 0"]);
	});

	it("plays a slow voice a touch lower, at one rate for the whole sentence", () => {
		const { ctx, player } = setup();
		player.rate = 1.24;
		const voice = { speed: 0.9 };
		const slow = player.track(1, 0, 1, voice);
		player.play(slow);
		slow.push(chunk(0.6));
		// Measured faster mid-sentence: the sentence keeps the pitch it started with.
		voice.speed = 1.3;
		slow.push(chunk(0.6));
		slow.finish();
		const rates = ctx.sources.map((source) => source.playbackRate.value);
		expect(rates).toHaveLength(2);
		for (const rate of rates) expect(rate).toBeCloseTo(1.18);
		expect(ctx.sources[1]!.startAt).toBeCloseTo(ctx.sources[0]!.endsAt);
		// The next sentence is planned with the speed known by then: the voice's own rate.
		const next = player.track(1, 1, 1, voice);
		player.play(next);
		next.push(chunk(0.5));
		next.finish();
		ctx.advance(5);
		expect(ctx.sources.at(-1)!.playbackRate.value).toBe(1.24);
	});

	it("keeps the voice's own rate for fast sources", () => {
		const { ctx, player } = setup();
		player.rate = 1.24;
		const track = player.track(1, 0, 1, { speed: 4 });
		player.play(track);
		track.push(chunk(1));
		track.finish();
		expect(ctx.sources[0]!.playbackRate.value).toBe(1.24);
	});
});
