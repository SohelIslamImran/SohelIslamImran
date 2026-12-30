const MONTHS: Record<string, string> = {
	jan: "01",
	feb: "02",
	mar: "03",
	apr: "04",
	may: "05",
	jun: "06",
	jul: "07",
	aug: "08",
	sep: "09",
	oct: "10",
	nov: "11",
	dec: "12",
};

export function dateTimeFromPeriod(period: string): string | undefined {
	const match = period.trim().match(/(?:^|\s)(?:([A-Za-z]{3,9})\s+)?(\d{4})\b/);
	if (!match) return undefined;
	const lead = period.slice(0, match.index).trim().toLowerCase();
	if (lead && /^(present|current|ongoing|now|today)\b/u.test(lead)) return undefined;
	const month = match[1] ? MONTHS[match[1].slice(0, 3).toLowerCase()] : undefined;
	return month ? `${match[2]}-${month}` : match[2];
}

export function formatRange(text: string): string {
	return text.trim().replace(/\s*[—–]\s*/gu, " – ");
}
