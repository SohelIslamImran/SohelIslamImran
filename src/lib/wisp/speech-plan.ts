/**
 * The arithmetic behind smooth speech, kept pure so it is tested.
 *
 * A sentence's audio is made while it plays. Made at `speed` audio-seconds
 * per second and played at `rate`, a sentence of `total` seconds plays to the
 * end without running dry only if, before it starts, at least
 * `total × (1 − speed / rate)` seconds are already in hand: production ends at
 * `total / speed`, and playback ends at `lead / speed + total / rate`.
 *
 * Audio doesn't flow, though: it arrives in chunks (`grain` seconds of audio
 * each), and between two of them nothing comes. What is in hand must last
 * from one chunk to the next, whatever the speed. (Pocket used to send 0.24 s
 * and then nothing for ~0.5 s while it made the next 0.96 s: with 0.18 s in
 * hand, every sentence stuttered after its first word.)
 */

/** Never start with less than this in hand (network and scheduling jitter). */
export const MIN_LEAD_S = 0.18;
/** Headroom on the computed lead: speed varies a little within a sentence. */
const SAFETY = 1.3;

/** Late delivery of a chunk (a message between threads, a busy main thread), in seconds. */
export const ARRIVAL_JITTER_S = 0.08;

export function leadSeconds(total: number, speed: number, rate: number, grain = 0): number {
	if (!(speed > 0)) return Number.POSITIVE_INFINITY;
	const deficit = Math.max(0, total * (1 - speed / Math.max(rate, 0.1)));
	// Played at `rate`, what's in hand lasts until the next chunk is made at `speed`.
	const between = grain > 0 ? rate * (grain / speed + ARRIVAL_JITTER_S) : 0;
	return Math.max(MIN_LEAD_S, deficit * SAFETY + between);
}

/**
 * How far a slow voice's playback rate may ease below the character's own:
 * about a semitone at the creature's 1.24×, so it stays the same tiny voice.
 */
export const RATE_EASE = 0.06;

/**
 * The playback rate for speech made at `speed`. Playing faster than it is
 * made is what has to be bought with a lead (the creature plays at 1.24×, so
 * a device making speech at 0.85× must hold back ~40% of every sentence), so
 * on a slower voice the rate eases down towards its speed, by at most `ease`
 * and never below 1 (deeper than the voice itself). Fast voices keep `rate`.
 */
export function easedRate(rate: number, speed: number, ease = RATE_EASE): number {
	if (!(speed > 0) || speed >= rate) return rate;
	return Math.min(rate, Math.max(speed, rate - ease, 1));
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
