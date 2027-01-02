import { describe, expect, it } from "bun:test";
import { INITIAL_PORTFOLIO_CONTENT } from "../../content/initial";
import { posterDevices, projectScreens } from "./screens";

const ids = INITIAL_PORTFOLIO_CONTENT.projects.map((project) => project.id);

describe("project screens", () => {
	it("serves every screen it names", async () => {
		const shots = ids.flatMap((id) => [
			...(projectScreens(id)?.screens ?? []),
			...(projectScreens(id)?.onPhone?.screens ?? []),
			...(posterDevices(id) ?? []),
		]);
		expect(shots.length).toBeGreaterThan(0);
		const found = await Promise.all(
			shots.map((shot) => Bun.file(`${import.meta.dir}/../../../public${shot.src}`).exists()),
		);
		expect(found).not.toContain(false);
	});

	it("describes each screen and gives it its own name", () => {
		for (const id of ids) {
			const screens = projectScreens(id)?.screens ?? [];
			expect(screens.every((screen) => screen.alt && screen.text)).toBe(true);
			expect(new Set(screens.map((screen) => screen.id)).size).toBe(screens.length);
		}
	});

	it("has none for a project without real screens", () => {
		expect(projectScreens("kuno")).toBeUndefined();
		expect(posterDevices("tilleli")).toBeUndefined();
		expect(projectScreens("constructor")).toBeUndefined();
	});
});
