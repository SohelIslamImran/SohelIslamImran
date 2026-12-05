import { describe, expect, it } from "bun:test";
import { hexToRgb, hslToRgb, hueOf, palettesFor } from "./palette";

describe("palette", () => {
	it("converts colours both ways", () => {
		expect(hexToRgb("#ff0000")).toEqual([1, 0, 0]);
		expect(hexToRgb("#0f0")).toEqual([0, 1, 0]);
		expect(hueOf([0, 0, 1])).toBeCloseTo(240);
		expect(hueOf([0.5, 0.5, 0.5])).toBe(0);
		const [r, g, b] = hslToRgb(120, 1, 0.5);
		expect([r, g, b].map((v) => Math.round(v * 255))).toEqual([0, 255, 0]);
	});

	it("follows the site accent, so every accent gets its own Wisp", () => {
		const blue = palettesFor(hexToRgb("#4c9aff"));
		const orange = palettesFor(hexToRgb("#ff7a1a"));
		expect(hueOf(blue.rest.a)).toBeCloseTo(hueOf(hexToRgb("#4c9aff")), 0);
		expect(hueOf(orange.rest.a)).toBeCloseTo(hueOf(hexToRgb("#ff7a1a")), 0);
		expect(blue.listening).not.toEqual(orange.listening);
	});

	it("rests in the accent's own family: an analogous pair, not a clashing hue", () => {
		for (const accent of ["#0066d6", "#c2410c", "#047857", "#7c3aed"]) {
			const { rest } = palettesFor(hexToRgb(accent));
			const gap = Math.abs(((hueOf(rest.b) - hueOf(rest.a) + 540) % 360) - 180);
			expect(gap).toBeLessThanOrEqual(45);
		}
	});

	it("keeps a few moods recognisable whatever the accent", () => {
		for (const accent of ["#4c9aff", "#ff7a1a", "#22c55e"]) {
			const palette = palettesFor(hexToRgb(accent));
			expect(hueOf(palette.proud.b)).toBeCloseTo(42, 0);
			expect(hueOf(palette.shy.a)).toBeCloseTo(340, 0);
		}
	});
});
