import { describe, expect, it } from "bun:test";
import { EXAMPLE_HOLDINGS, nisabMinor, zakatFor } from "./zakat";

describe("zakat example", () => {
	it("asks for a fortieth once the holdings reach the nisab for a year", () => {
		expect(zakatFor(EXAMPLE_HOLDINGS, "gold", true)).toEqual({
			total: 950_000,
			threshold: 850_000,
			reached: true,
			due: 23_750,
		});
	});

	it("asks for nothing below the nisab or before a lunar year", () => {
		const cash = EXAMPLE_HOLDINGS.filter((holding) => holding.id === "cash");
		expect(zakatFor(cash, "gold", true).due).toBe(0);
		expect(zakatFor(cash, "silver", true).due).toBe(6_250);
		expect(zakatFor(EXAMPLE_HOLDINGS, "gold", false).due).toBe(0);
	});

	it("never counts debts as a holding below zero", () => {
		const owed = EXAMPLE_HOLDINGS.filter((holding) => holding.id === "owed");
		expect(zakatFor(owed, "silver", true)).toMatchObject({ total: 0, due: 0 });
		expect(nisabMinor("silver")).toBeLessThan(nisabMinor("gold"));
	});
});
