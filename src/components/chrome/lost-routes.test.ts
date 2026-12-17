import { describe, expect, it } from "bun:test";
import { suggestDestinations } from "./lost-routes";

const projects = [
	{ slug: "kuno", title: "Kuno" },
	{ slug: "ghosttime", title: "ghosttime" },
];

describe("suggestDestinations", () => {
	it("finds the page a typo meant", () => {
		expect(suggestDestinations("/wrok", projects, true)[0]).toEqual({
			label: "Work",
			path: "/work",
		});
		expect(suggestDestinations("/resume/", projects, true)[0]?.path).toBe("/resume");
	});

	it("prefers projects under /work", () => {
		expect(suggestDestinations("/work/kno", projects, true)[0]).toEqual({
			label: "Kuno",
			path: "/work/kuno",
		});
	});

	it("falls back to home and work, without duplicates", () => {
		const result = suggestDestinations("/zzzz-qqq", projects, true);
		expect(result.map((item) => item.path)).toEqual(["/", "/work"]);
		expect(suggestDestinations("/", projects, true).map((item) => item.path)).not.toContain("/");
	});

	it("keeps field notes out until a note is public", () => {
		const paths = (notes: boolean) =>
			suggestDestinations("/field-note", projects, notes).map((item) => item.path);
		expect(paths(false)).not.toContain("/field-notes");
		expect(paths(true)[0]).toBe("/field-notes");
	});
});
