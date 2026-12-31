import { describe, expect, it } from "bun:test";
import { cn } from "./utils";

describe("cn", () => {
	it("keeps the site's type sizes beside a text colour", () => {
		for (const size of ["display", "title", "headline", "lead", "body", "small", "caption"]) {
			expect(cn(`text-${size} text-ink-soft`)).toBe(`text-${size} text-ink-soft`);
		}
	});

	it("lets a later size replace an earlier one", () => {
		expect(cn("text-lead text-ink-soft", "text-[14px]")).toBe("text-ink-soft text-[14px]");
	});
});
