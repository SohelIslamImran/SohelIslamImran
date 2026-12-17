import { describe, expect, it } from "bun:test";
import { isFieldNotesHref, listedProfileLinks, listedWriting } from "./field-notes";

describe("isFieldNotesHref", () => {
	it("matches the notes page however the link is written", () => {
		for (const href of [
			"/field-notes",
			"/field-notes/",
			" /field-notes?ref=profile",
			"/field-notes#latest",
			"https://sohelislamimran.com/field-notes",
			"https://www.sohelislamimran.com/field-notes/",
			"https://sohelislamimran.com:443/field-notes",
			"/a/../field-notes",
		])
			expect(isFieldNotesHref(href)).toBe(true);
	});

	it("leaves other links alone", () => {
		for (const href of [
			"/field-notes-archive",
			"/work",
			"https://example.com/field-notes",
			"mailto:me@example.com",
		])
			expect(isFieldNotesHref(href)).toBe(false);
	});
});

describe("listedProfileLinks", () => {
	const profileLinks = [
		{ label: "Notes", href: "/field-notes/", description: "" },
		{ label: "GitHub", href: "https://github.com", description: "" },
	] as never;

	it("hides the notes link until a note is public", () => {
		expect(listedProfileLinks({ profileLinks }).map((link) => link.label)).toEqual(["GitHub"]);
		const travel = { entries: [{ visibility: "public" }] } as never;
		expect(listedProfileLinks({ profileLinks, travel })).toHaveLength(2);
	});
});

describe("listedWriting", () => {
	it("drops writing that points at hidden notes", () => {
		const writing = [{ href: "/field-notes/" }, { href: "/story" }];
		expect(listedWriting({ writing }).map((item) => item.href)).toEqual(["/story"]);
		const travel = { entries: [{ visibility: "public" }] } as never;
		expect(listedWriting({ writing, travel })).toHaveLength(2);
	});
});
