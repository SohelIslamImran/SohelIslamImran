import { describe, expect, it } from "bun:test";
import { INITIAL_PORTFOLIO_CONTENT } from "../../content/initial";
import {
	HOW_TO,
	LISTEN_AGAIN,
	LISTEN_FIRST,
	MOMENTS,
	REFUSALS,
	refusalFor,
	timeHello,
	welcome,
} from "./persona";
import { nameWords } from "./soul";

/** The site owner's names, from the content: Wisp's own lines never use them. */
const OWNER = new RegExp(
	`\\b(?:${nameWords(INITIAL_PORTFOLIO_CONTENT.identity.name).join("|")})\\b`,
	"iu",
);

describe("welcome", () => {
	it("greets by the visitor's time of day", () => {
		expect(timeHello(8)).toBe("Good morning");
		expect(timeHello(14)).toBe("Good afternoon");
		expect(timeHello(19)).toBe("Good evening");
		expect(timeHello(2)).toBe("Hello, night owl");
	});

	it("fills a line's greeting", () => {
		expect(welcome("{hello}. I'm Wisp.", 9)).toBe("Good morning. I'm Wisp.");
		expect(welcome("{hello}. You're back.", 23)).toBe("Hello, night owl. You're back.");
	});

	it("teaches the gestures on a first visit", () => {
		expect(HOW_TO.touch).toMatch(/Tap me to talk/);
		expect(HOW_TO.touch).toMatch(/Double tap to mute/);
		expect(HOW_TO.touch).toMatch(/hold me to say goodbye/);
		expect(HOW_TO.mouse).toMatch(/Double click to mute/);
	});

	it("speaks in Wisp's voice: short, calm, and about no one by name", () => {
		const lines = [
			...Object.values(HOW_TO),
			LISTEN_FIRST,
			...LISTEN_AGAIN,
			...Object.values(MOMENTS),
			...Object.values(REFUSALS),
		];
		for (const line of lines) {
			expect(line.length).toBeLessThanOrEqual(100);
			expect(line).not.toContain("!");
			expect(line).not.toMatch(OWNER);
		}
	});
});

describe("refusals", () => {
	it("says no by what was asked", () => {
		expect(refusalFor({ kind: "navigate", href: "/work" })).toBe(REFUSALS.navigate);
		expect(refusalFor({ kind: "scroll", to: "next" })).toBe(REFUSALS.scroll);
		expect(refusalFor({ kind: "show", target: "hero" })).toBe(REFUSALS.show);
		expect(refusalFor({ kind: "perch", target: "contact-email", path: "/" })).toBe(
			REFUSALS.contact,
		);
		expect(refusalFor({ kind: "accent", accent: "mint" })).toBe(REFUSALS.theme);
		expect(refusalFor({ kind: "play", game: "hide" })).toBe(MOMENTS.noPlay);
	});
});
