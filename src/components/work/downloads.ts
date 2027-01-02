export interface DownloadYear {
	year: string;
	count: number;
	note?: string;
	href: string;
}

const range = (from: string, to: string) =>
	`https://api.npmjs.org/downloads/point/${from}:${to}/expo-in-app-updates`;

const YEARS: readonly DownloadYear[] = [
	{ year: "2024", count: 8_226, note: "from October", href: range("2024-01-01", "2024-12-31") },
	{ year: "2025", count: 182_256, href: range("2025-01-01", "2025-12-31") },
	{ year: "2026", count: 3_053_748, href: range("2026-01-01", "2026-12-31") },
];

export function downloadYears(id: string): readonly DownloadYear[] | undefined {
	return id === "expo-in-app-updates" ? YEARS : undefined;
}
