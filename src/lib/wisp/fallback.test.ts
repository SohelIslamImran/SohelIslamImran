import { describe, expect, it } from "bun:test";
import { fallbackAnswer } from "./fallback";

describe("fallbackAnswer", () => {
	it("shows the email for hiring questions", () => {
		const [first] = fallbackAnswer("How can I hire Sohel?", "/work");
		expect(first?.actions).toEqual([{ kind: "show", target: "contact-email", path: "/" }]);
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

	it("falls back to an honest pointer for anything else", () => {
		const lines = fallbackAnswer("What is the airspeed of a swallow?", "/");
		expect(lines.length).toBeGreaterThan(0);
		expect(lines.flatMap((l) => l.actions)).toEqual([]);
	});
});
