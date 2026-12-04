import { describe, expect, it } from "bun:test";
import { initialOpenGroups, parseStoredOpenGroups } from "./rail-groups";

describe("initial rail disclosures", () => {
	it.each([
		["/cms", []],
		["/cms/release", []],
		["/cms/content/projects", ["work"]],
		["/content/travel", ["writing"]],
		["/cms/content/hero/", ["identity"]],
		["/cms/content/links", []],
		["/cms/content/wisp", []],
		["/cms/content/unknown", []],
	] as const)("%s opens only its foldable group", (pathname, expected) => {
		expect([...initialOpenGroups(pathname)]).toEqual([...expected]);
	});
});

describe("stored rail disclosures", () => {
	it.each([null, "", "{invalid", "null", '"work"', "{}"])(
		"ignores a missing or invalid preference (%s)",
		(value) => expect(parseStoredOpenGroups(value)).toBeNull(),
	);

	it("restores an explicitly closed sidebar", () => {
		expect(parseStoredOpenGroups("[]")).toEqual(new Set());
	});

	it("keeps only known, foldable groups and removes duplicates", () => {
		expect(parseStoredOpenGroups('["work","work","writing","links","unknown",42]')).toEqual(
			new Set(["work", "writing"]),
		);
	});
});
