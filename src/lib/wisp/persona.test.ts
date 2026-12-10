import { describe, expect, it } from "bun:test";
import {
	HOME_INTRO_LINES,
	HOW_TO,
	INTRO_LINES,
	LISTEN_FIRST,
	LOOK_INTRO_LINES,
	MOMENTS,
	RETURNING_INTRO_LINES,
	timeHello,
	welcome,
} from "./persona";

describe("welcome", () => {
	it("greets by the visitor's time of day", () => {
		expect(timeHello(8)).toBe("Good morning");
		expect(timeHello(14)).toBe("Good afternoon");
		expect(timeHello(19)).toBe("Good evening");
		expect(timeHello(2)).toBe("Hello, night owl");
	});

	it("fills every intro line's greeting", () => {
		for (const line of INTRO_LINES) {
			const said = welcome(line, 9);
			expect(said).not.toContain("{hello}");
			expect(said.startsWith("Good morning")).toBe(true);
		}
		for (const line of [...HOME_INTRO_LINES, ...RETURNING_INTRO_LINES, ...LOOK_INTRO_LINES]) {
			expect(welcome(line, 23)).not.toContain("{hello}");
		}
	});

	it("teaches the gestures on a first visit", () => {
		expect(HOW_TO.touch).toMatch(/Tap me to talk/);
		expect(HOW_TO.touch).toMatch(/Double tap to mute/);
		expect(HOW_TO.touch).toMatch(/hold me to say goodbye/);
		expect(HOW_TO.mouse).toMatch(/Double click to mute/);
	});

	it("speaks in Wisp's voice: short, calm, and about no one by name", () => {
		const lines = [
			...INTRO_LINES,
			...HOME_INTRO_LINES,
			...Object.values(HOW_TO),
			...RETURNING_INTRO_LINES,
			...LOOK_INTRO_LINES,
			LISTEN_FIRST,
			...Object.values(MOMENTS),
		];
		for (const line of lines) {
			expect(line.length).toBeLessThanOrEqual(100);
			expect(line).not.toContain("!");
			expect(line).not.toMatch(/Sohel/);
		}
	});
});
