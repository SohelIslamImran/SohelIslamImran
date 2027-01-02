export type NisabMetal = "gold" | "silver";

export interface Holding {
	id: string;
	label: string;
	minor: number;
}

export const MINOR_UNITS = 100;

export const EXAMPLE_HOLDINGS: readonly Holding[] = [
	{ id: "cash", label: "Cash", minor: 250_000 },
	{ id: "savings", label: "Savings", minor: 600_000 },
	{ id: "gold", label: "Gold", minor: 200_000 },
	{ id: "owed", label: "Bills you owe", minor: -100_000 },
];

export const NISAB: Record<NisabMetal, { grams: number; minorPerGram: number }> = {
	gold: { grams: 85, minorPerGram: 10_000 },
	silver: { grams: 595, minorPerGram: 100 },
};

export function nisabMinor(metal: NisabMetal) {
	return NISAB[metal].grams * NISAB[metal].minorPerGram;
}

export function zakatFor(holdings: readonly Holding[], metal: NisabMetal, fullYear: boolean) {
	const total = Math.max(
		0,
		holdings.reduce((sum, holding) => sum + holding.minor, 0),
	);
	const threshold = nisabMinor(metal);
	const reached = total >= threshold;
	return {
		total,
		threshold,
		reached,
		due: reached && fullYear ? Math.round(total / 40) : 0,
	};
}
