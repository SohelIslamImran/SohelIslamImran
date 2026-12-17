import { describe, expect, it } from "bun:test";
import { INITIAL_PORTFOLIO_CONTENT } from "../../../content/initial";
import { layersTouched } from "./career-layers";

describe("layersTouched", () => {
	it("reads each role's layers from its stack and highlights", () => {
		const roles = INITIAL_PORTFOLIO_CONTENT.experience.map((role) => [
			role.company,
			role.role,
			layersTouched(role),
		]);
		expect(roles).toContainEqual([
			"Tilleli",
			"React Native Developer",
			["interface", "api", "data", "access", "release"],
		]);
		expect(roles).toContainEqual(["Bugfixers", "Frontend Developer", ["interface", "api"]]);
	});

	it("counts plural APIs", () => {
		expect(layersTouched({ ...fakeRole, technologies: ["REST APIs"] })).toEqual(["api"]);
	});
});

const fakeRole = {
	id: "x",
	company: "x",
	role: "x",
	period: "",
	summary: "",
	technologies: [],
	highlights: [],
} as never as Parameters<typeof layersTouched>[0];
