export const MIN_LEAD_S = 0.18;
const SAFETY = 1.3;

export const ARRIVAL_JITTER_S = 0.08;

export function leadSeconds(total: number, speed: number, rate: number, grain = 0): number {
	if (!(speed > 0)) return Number.POSITIVE_INFINITY;
	const deficit = Math.max(0, total * (1 - speed / Math.max(rate, 0.1)));
	const between = grain > 0 ? rate * (grain / speed + ARRIVAL_JITTER_S) : 0;
	return Math.max(MIN_LEAD_S, deficit * SAFETY + between);
}

export const RATE_EASE = 0.06;

export function easedRate(rate: number, speed: number, ease = RATE_EASE): number {
	if (!(speed > 0) || speed >= rate) return rate;
	return Math.min(rate, Math.max(speed, rate - ease, 1));
}

export const DEFAULT_CHARS_PER_SECOND = 14;

export function estimateSeconds(text: string, charsPerSecond = DEFAULT_CHARS_PER_SECOND): number {
	const chars = text.replace(/\s+/gu, " ").trim().length;
	return chars / Math.max(charsPerSecond, 4) + 0.25;
}

export function blend(previous: number | undefined, sample: number, weight = 0.3): number {
	if (!Number.isFinite(sample) || sample <= 0) return previous ?? 0;
	return previous === undefined ? sample : previous + (sample - previous) * weight;
}
