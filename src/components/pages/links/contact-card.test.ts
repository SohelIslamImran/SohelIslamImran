import { describe, expect, it } from "bun:test";
import { contactCard } from "./contact-card";
import { copyValue } from "./link-utils";

describe("contact cards", () => {
	it("uses public contact details and no guessed surname", () => {
		const card = contactCard(
			"Sohel Islam Imran",
			"Engineer",
			"me@example.com",
			"https://example.com",
		);
		expect(card.split("\r\n")).toEqual([
			"BEGIN:VCARD",
			"VERSION:4.0",
			"FN:Sohel Islam Imran",
			"TITLE:Engineer",
			"EMAIL:me@example.com",
			"URL:https://example.com",
			"END:VCARD",
			"",
		]);
	});

	it("prevents field injection and escapes punctuation", () => {
		const card = contactCard(
			"Sam; Lee",
			"Lead, web\r\nTEL:123",
			"",
			"https://example.com\nTEL:456",
		);
		expect(card).toContain("FN:Sam\\; Lee\r\nTITLE:Lead\\, web\\nTEL:123");
		expect(card).not.toContain("\nTEL");
		expect(card).not.toContain("URL:");
	});

	it("folds multi-byte lines without breaking Unicode", () => {
		const name = "ঢাকা".repeat(30);
		const card = contactCard(name, "", "");
		for (const line of card.split("\r\n"))
			expect(new TextEncoder().encode(line).length).toBeLessThanOrEqual(75);
		expect(card.replaceAll("\r\n ", "")).toContain(`FN:${name}\r\n`);
	});
});

describe("copying profile links", () => {
	const copy = (href: string) =>
		copyValue({ id: "email", platform: "Email", label: "Me", href }, "https://me.example");
	it("keeps a malformed escape readable", () => {
		expect(copy("mailto:50%off@example.com")).toBe("50%off@example.com");
	});
	it("drops mail parameters and copies a full URL for a relative route", () => {
		expect(copy("mailto:me%2Bhi@example.com?subject=hello")).toBe("me+hi@example.com");
		expect(copy("/story")).toBe("https://me.example/story");
	});
});
