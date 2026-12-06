/**
 * The arithmetic behind smooth speech, kept pure so it is tested.
 *
 * A sentence's audio is made while it plays. Made at `speed` audio-seconds
 * per second and played at `rate`, a sentence of `total` seconds plays to the
 * end without running dry only if, before it starts, at least
 * `total × (1 − speed / rate)` seconds are already in hand: production ends at
 * `total / speed`, and playback ends at `lead / speed + total / rate`.
 */

/** Never start with less than this in hand (network and scheduling jitter). */
export const MIN_LEAD_S = 0.18;
/** Headroom on the computed lead: speed varies a little within a sentence. */
const SAFETY = 1.3;

export function leadSeconds(total: number, speed: number, rate: number): number {
	if (!(speed > 0)) return Number.POSITIVE_INFINITY;
	const deficit = total * (1 - speed / Math.max(rate, 0.1));
	return Math.max(MIN_LEAD_S, deficit * SAFETY);
}

/** Characters of speech per audio second, before playback rate (Pocket and Aura are close). */
export const DEFAULT_CHARS_PER_SECOND = 14;

/** Expected seconds of audio for `text`, given what the voice has measured so far. */
export function estimateSeconds(text: string, charsPerSecond = DEFAULT_CHARS_PER_SECOND): number {
	const chars = text.replace(/\s+/gu, " ").trim().length;
	return chars / Math.max(charsPerSecond, 4) + 0.25;
}

/**
 * A running average that forgets slowly: one odd sentence (a short "Hi!",
 * a busy moment on the page) nudges it rather than swings it.
 */
export function blend(previous: number | undefined, sample: number, weight = 0.3): number {
	if (!Number.isFinite(sample) || sample <= 0) return previous ?? 0;
	return previous === undefined ? sample : previous + (sample - previous) * weight;
}
