import { describe, expect, it } from "bun:test";
import { tabStep } from "./tab-step";

describe("tabStep", () => {
	it("steps through a single list and wraps sideways", () => {
		expect(tabStep("ArrowDown", 0, 6, 1)).toBe(1);
		expect(tabStep("ArrowDown", 5, 6, 1)).toBe(5);
		expect(tabStep("ArrowRight", 5, 6, 1)).toBe(0);
		expect(tabStep("ArrowLeft", 0, 6, 1)).toBe(5);
	});

	it("reads down each column of a two-column grid", () => {
		expect(tabStep("ArrowDown", 0, 6, 2)).toBe(1);
		expect(tabStep("ArrowUp", 3, 6, 2)).toBe(2);
		expect(tabStep("ArrowRight", 0, 6, 2)).toBe(3);
		expect(tabStep("ArrowLeft", 4, 6, 2)).toBe(1);
	});

	it("stays put at a column edge", () => {
		expect(tabStep("ArrowRight", 3, 6, 2)).toBe(3);
		expect(tabStep("ArrowLeft", 1, 6, 2)).toBe(1);
	});

	it("ignores other keys", () => {
		expect(tabStep("Enter", 2, 6, 2)).toBeNull();
		expect(tabStep("End", 2, 6, 2)).toBe(5);
	});
});
