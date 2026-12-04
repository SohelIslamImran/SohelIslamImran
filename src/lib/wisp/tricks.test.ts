import { describe, expect, it } from "bun:test";
import { SecretWord, dropQuestion, quote, reachedEnd, selectionThought } from "./tricks";

describe("selectionThought", () => {
	it("offers to explain a real selection and quotes it in the question", () => {
		const thought = selectionThought("Built   the payments\nplatform for Kuno", () => 0)!;
		expect(thought.line).toBeTruthy();
		expect(thought.question).toBe(
			"Explain this part of the page: “Built the payments platform for Kuno”",
		);
	});

	it("ignores stray clicks, select-all, and selections without words", () => {
		expect(selectionThought("Kuno")).toBeNull();
		expect(selectionThought("x".repeat(401))).toBeNull();
		expect(selectionThought("2019 — 2024 · 12")).toBeNull();
	});

	it("keeps long quotes short, cut at a word", () => {
		const long = "word ".repeat(80);
		const thought = selectionThought(long.slice(0, 390))!;
		expect(thought.question.length).toBeLessThan(240);
		expect(thought.question).toContain("…");
	});
});

describe("quote", () => {
	it("cuts at a word boundary without trailing punctuation", () => {
		expect(quote("one two three, four", 14)).toBe("one two three…");
		expect(quote("a bb ccccccccccccccc", 10)).toBe("a bb ccccc…");
		expect(quote("  short  ", 20)).toBe("short");
	});
});

describe("dropQuestion", () => {
	it("asks about what Wisp landed on", () => {
		expect(dropQuestion("  Kuno  payments ")).toBe("Tell me about “Kuno payments”.");
		expect(dropQuestion("·")).toBeNull();
	});
});

describe("SecretWord", () => {
	it("notices Wisp's name typed anywhere, in any case", () => {
		const secret = new SecretWord();
		const typed = [..."hi WiSp"].map((key) => secret.feed(key));
		expect(typed.at(-1)).toBe(true);
		expect(typed.slice(0, -1).every((hit) => !hit)).toBe(true);
	});

	it("starts over after other keys", () => {
		const secret = new SecretWord();
		for (const key of ["w", "i", "Shift", "s", "p"]) expect(secret.feed(key)).toBe(false);
	});
});

describe("reachedEnd", () => {
	it("counts only the bottom of a long page", () => {
		expect(reachedEnd(2200, 800, 3000)).toBe(true);
		expect(reachedEnd(2000, 800, 3000)).toBe(false);
		expect(reachedEnd(400, 800, 1200)).toBe(false);
	});
});
