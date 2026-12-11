export function rollingDigits(value: number, pad = 2): number[] | null {
	if (!Number.isFinite(value) || !Number.isInteger(value) || value < 0) return null;
	const width = Number.isFinite(pad) && pad > 0 ? Math.floor(pad) : 0;
	const raw = String(value);
	if (!/^\d+$/.test(raw)) return null;
	const text = raw.padStart(width, "0");
	return Array.from(text, (digit) => Number(digit));
}
