import { describe, expect, it } from "bun:test";
import { INITIAL_PORTFOLIO_CONTENT as content } from "../../../content/initial";
import { splitResumeProjects } from "./projects";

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
});
