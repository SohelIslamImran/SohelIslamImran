import { describe, expect, it } from "bun:test";
import { INTRO_LINES, timeHello, welcome } from "./persona";

describe("welcome", () => {
	it("greets by the visitor's time of day", () => {
		expect(timeHello(8)).toBe("Good morning");
		expect(timeHello(14)).toBe("Good afternoon");
		expect(timeHello(19)).toBe("Good evening");
		expect(timeHello(2)).toBe("Hi there");
	});

	it("fills every intro line's greeting", () => {
		for (const line of INTRO_LINES) {
			const said = welcome(line, 9);
			expect(said).not.toContain("{hello}");
			expect(said.startsWith("Good morning")).toBe(true);
		}
	});
});
