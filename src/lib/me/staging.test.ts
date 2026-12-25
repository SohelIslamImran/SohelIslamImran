import { describe, expect, it } from "bun:test";
import { INITIAL_PORTFOLIO_CONTENT as content } from "../../content/initial";
import { exhibitFor } from "./exhibits";
import { arrange } from "./framing";
import { greeting } from "./lines";
import { speechWords, wordAt } from "./speech";

describe("staging", () => {
	it("keeps the portrait and the exhibit apart at every size", () => {
		for (const [width, height] of [
			[1920, 1080],
			[1280, 800],
			[1024, 768],
		] as const) {
			const { portrait, card, narrow } = arrange(width, height, true);
			expect(narrow).toBe(false);
			expect(portrait.x + 0.11 * portrait.scale).toBeLessThan(card.x - card.width / 2);
			expect(card.x + card.width / 2).toBeLessThanOrEqual(width);
		}
		const phone = arrange(390, 844, true);
		expect(phone.narrow).toBe(true);
		expect(phone.card.y).toBeLessThan(phone.portrait.y - 0.15 * phone.portrait.scale);
	});

	it("times words in order and finds the one being said", () => {
		const words = speechWords("Hello there, friend.", (word) => word.length * 0.05, 3);
		expect(words.map((word) => word.at)).toEqual(
			words.map((word) => word.at).sort((a, b) => a - b),
		);
		expect(words.at(-1)!.at).toBeLessThan(3);
		expect(wordAt(words, 0)).toBe(-1);
		expect(wordAt(words, 99)).toBe(2);
	});

	it("has an exhibit for every project, and none for what does not exist", () => {
		for (const project of content.projects) {
			const show = { kind: "show", target: `project:${project.slug}` } as const;
			expect(exhibitFor(show, content)?.links[0]?.href).toBe(`/work/${project.slug}`);
		}
		expect(exhibitFor({ kind: "show", target: "project:nope" }, content)).toBeUndefined();
		expect(exhibitFor({ kind: "show", target: "me-name" }, content)).toBeUndefined();
		expect(exhibitFor({ kind: "navigate", href: "/" }, content)).toBeUndefined();
	});

	it("greets a stranger, and remembers a returning visitor by name", () => {
		expect(greeting("Sohel", { chats: 0 }, 9)).toStartWith("Good morning. I'm Sohel.");
		expect(greeting("Sohel", { chats: 2, name: "Maya" }, 19)).toBe(
			"Good evening, Maya. Good to see you again.",
		);
	});
});
