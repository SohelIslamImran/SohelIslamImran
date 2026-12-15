import { describe, expect, it } from "bun:test";
import { INITIAL_PORTFOLIO_CONTENT as content } from "../../../content/initial";
import { RESUME_PROJECT_LIMIT, splitResumeProjects } from "./projects";

describe("splitResumeProjects", () => {
	const { products, selected } = splitResumeProjects(content.experience, content.projects);

	it("attaches employer products to their company instead of listing them twice", () => {
		expect(products.get("kuno")?.id).toBe("kuno");
		expect(products.get("tilleli")?.id).toBe("tilleli");
		const ids = selected.map((project) => project.id);
		expect(ids).not.toContain("kuno");
		expect(ids).not.toContain("tilleli");
	});

	it("lists featured work first and leaves experiments out", () => {
		expect(selected.map((project) => project.id)).toEqual(["expo-in-app-updates", "portfolio"]);
	});

	it("keeps the one-page résumé to a few projects however many are published", () => {
		const own = content.projects.filter((project) => project.category !== "experiment");
		expect(own.length).toBeGreaterThan(RESUME_PROJECT_LIMIT + 2);
		expect(selected).toHaveLength(RESUME_PROJECT_LIMIT);
	});
});
