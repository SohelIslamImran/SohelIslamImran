import { describe, expect, it } from "bun:test";
import { INITIAL_PORTFOLIO_CONTENT } from "../../content/initial";
import { CASE_DEMOS, CASE_MOMENT_TARGETS, caseDemo, caseMomentTarget } from "./case-moments";

describe("case moments", () => {
	it("names each project's demo from one list, and the stack for the rest", () => {
		expect(caseDemo({ id: "ghosttime" })).toBe("try-it");
		expect(caseDemo({ id: "expo-in-app-updates" })).toBe("how-it-works");
		expect(caseDemo({ id: "kuno" })).toBe("invite");
		expect(caseDemo({ id: "tilleli" })).toBeUndefined();
		expect(caseDemo({ id: "constructor" })).toBeUndefined();
		expect(caseDemo({ id: "toString" })).toBeUndefined();
	});

	it("gives every interactive part its target name once", () => {
		expect(caseMomentTarget("anatomy")).toBe("project-anatomy");
		expect([...CASE_MOMENT_TARGETS].sort()).toEqual(
			["project-anatomy", "project-how-it-works", "project-invite", "project-try-it"].sort(),
		);
		expect(new Set(CASE_MOMENT_TARGETS).size).toBe(CASE_MOMENT_TARGETS.length);
	});

	it("lists only projects the content has", () => {
		const ids = new Set(INITIAL_PORTFOLIO_CONTENT.projects.map((project) => project.id));
		expect(Object.keys(CASE_DEMOS).filter((id) => !ids.has(id))).toEqual([]);
	});
});
