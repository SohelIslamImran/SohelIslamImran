import { describe, expect, it } from "bun:test";
import { fallbackAnswer } from "./fallback";

describe("fallbackAnswer", () => {
	it("perches on the email for hiring questions", () => {
		const [first, second] = fallbackAnswer("How can I hire him?", "/work");
		expect(first?.actions).toEqual([{ kind: "perch", target: "contact-email", path: "/" }]);
		expect(second?.text).toBe("That's the address. I'm the dot.");
	});

	it("takes the visitor to projects, unless they are already there", () => {
		expect(fallbackAnswer("show me his best work", "/")[0]?.actions).toEqual([
			{ kind: "navigate", href: "/work" },
		]);
		expect(fallbackAnswer("show me his best work", "/work")[0]?.actions).toEqual([]);
	});

	it("handles theme and accent requests", () => {
		expect(fallbackAnswer("switch to dark mode", "/")[0]?.actions).toEqual([
			{ kind: "theme", mode: "dark" },
		]);
		expect(fallbackAnswer("make it violet", "/")[0]?.actions).toEqual([
			{ kind: "accent", accent: "violet" },
		]);
	});

	it("plays hide and seek instead of hiding, and still hides on a goodbye", () => {
		for (const ask of ["let's play hide and seek", "Hide-and-seek?", "play hide with me"]) {
			expect(fallbackAnswer(ask, "/")[0]?.actions).toEqual([{ kind: "play", game: "hide" }]);
		}
		expect(fallbackAnswer("go hide", "/")[0]?.actions).toEqual([{ kind: "hide" }]);
		expect(fallbackAnswer("bye!", "/")[0]?.actions).toEqual([{ kind: "hide" }]);
	});

	it("scrolls the page", () => {
		const to = (ask: string) => fallbackAnswer(ask, "/")[0]?.actions;
		expect(to("scroll down")).toEqual([{ kind: "scroll", to: "next" }]);
		expect(to("scroll up a bit")).toEqual([{ kind: "scroll", to: "previous" }]);
		expect(to("back to the top")).toEqual([{ kind: "scroll", to: "top" }]);
		expect(to("go to the bottom")).toEqual([{ kind: "scroll", to: "bottom" }]);
	});

	it("falls back to an honest pointer for anything else", () => {
		const lines = fallbackAnswer("What is the airspeed of a swallow?", "/");
		expect(lines.length).toBeGreaterThan(0);
		expect(lines.flatMap((l) => l.actions)).toEqual([]);
		// Wisp's voice: plain, no exclamation marks.
		expect(lines.map((l) => l.text).join(" ")).not.toContain("!");
	});
});
