import { describe, expect, it } from "bun:test";
import { parse } from "valibot";
import { linksSearchSchema, workSearchSchema } from "./search";

describe("validated route search", () => {
	it("applies a stable route-level default when a value is omitted", () => {
		expect(parse(workSearchSchema, {})).toEqual({ group: "all" });
		expect(parse(linksSearchSchema, {})).toEqual({ kind: "all" });
	});

	it("keeps a supported value from a bookmarked URL", () => {
		expect(parse(workSearchSchema, { group: "open-source" })).toEqual({ group: "open-source" });
	});

	it("falls back when a bookmarked URL contains an unsupported value", () => {
		expect(parse(workSearchSchema, { group: "identity" })).toEqual({ group: "all" });
		expect(parse(linksSearchSchema, { kind: "private" })).toEqual({ kind: "all" });
	});
});
