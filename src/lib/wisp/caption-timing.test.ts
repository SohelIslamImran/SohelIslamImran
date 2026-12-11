import { describe, expect, it } from "bun:test";
import { captionHoldMs, captionIsLive } from "./caption-timing";

const words = (n: number) => Array.from({ length: n }, () => "word").join(" ");

describe("captionHoldMs", () => {
	it("holds longer lines longer", () => {
		expect(captionHoldMs(words(20), { quiet: false })).toBeGreaterThan(
			captionHoldMs(words(6), { quiet: false }),
		);
	});

	it("holds longer while muted, when the words are the only channel", () => {
		for (const n of [1, 8, 20, 60]) {
			expect(captionHoldMs(words(n), { quiet: true })).toBeGreaterThan(
				captionHoldMs(words(n), { quiet: false }),
			);
		}
	});

	it("keeps even a one-word line long enough to notice, and caps long ones", () => {
		expect(captionHoldMs("Hi.", { quiet: false })).toBe(2500);
		expect(captionHoldMs("Hi.", { quiet: true })).toBe(4000);
		expect(captionHoldMs(words(200), { quiet: false })).toBe(8000);
		expect(captionHoldMs(words(200), { quiet: true })).toBe(15_000);
	});

	it("gives a muted reader the whole line at a comfortable pace", () => {
		// 25 words at 200 wpm is 7.5 s of reading.
		expect(captionHoldMs(words(25), { quiet: true })).toBeGreaterThanOrEqual(7500);
	});
});

describe("captionIsLive", () => {
	it("stays while Wisp speaks or asks for the microphone", () => {
		expect(captionIsLive({ phase: "speaking", consent: false })).toBe(true);
		expect(captionIsLive({ phase: "idle", consent: true })).toBe(true);
	});

	it("settles once Wisp is done", () => {
		for (const phase of ["idle", "listening", "hearing", "waking", "closed"]) {
			expect(captionIsLive({ phase, consent: false })).toBe(false);
		}
	});

	// Thinking about the next question, the last answer is not live: once faded it
	// must not come back while the visitor's words are still on their way.
	it("doesn't hold the last answer while the next reply is coming", () => {
		expect(captionIsLive({ phase: "thinking", consent: false })).toBe(false);
	});
});
