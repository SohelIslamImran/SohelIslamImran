import { describe, expect, it } from "bun:test";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { projectDecision, SHOW_STAND_INS } from "./decisions";

const root = join(import.meta.dir, "../../..");

function filesUnder(folder: string): string[] {
	return readdirSync(join(root, folder), { recursive: true, withFileTypes: true })
		.filter((entry) => entry.isFile())
		.map((entry) => join(entry.parentPath, entry.name));
}

describe("project decisions", () => {
	it("keeps placeholder text out unless a build asks for it", () => {
		expect(SHOW_STAND_INS).toBe(false);
		expect(projectDecision("kuno")).toBeUndefined();
		expect(projectDecision("sdm")?.sample).toBeUndefined();
	});

	it("never asks for placeholder text where the site is built for visitors", () => {
		const asking = [
			...filesUnder(".github"),
			...filesUnder("scripts"),
			join(root, "package.json"),
		].filter((file) => readFileSync(file, "utf8").includes("VITE_STAND_INS"));
		expect(asking).toEqual([]);
	});
});
