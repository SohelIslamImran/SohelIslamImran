import { describe, expect, it } from "bun:test";
import { INITIAL_PORTFOLIO_CONTENT as content } from "../../content/initial";
import { exhibitFor } from "./exhibits";
import { greeting } from "./lines";

describe("staging", () => {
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
