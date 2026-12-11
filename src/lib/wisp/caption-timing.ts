/**
 * How long Wisp's words stay beside it (`WispPresence.tsx`).
 *
 * A caption is live while Wisp is still saying it or asking for the
 * microphone: it stays. Once it settles, it holds for a reading time based
 * on its length, then fades. Muted, the words are the only way the line
 * arrives, so it holds longer. A new line shows at once. Thinking about the
 * next question doesn't hold the last answer: once it has faded, it stays
 * gone while the visitor's words are on their way.
 *
 * Every line also goes to screen readers through a live region that never
 * hides or fades; this only paces what the eyes see.
 */

/** How long a leaving piece takes to fade (matches `wisp-presence.css`). */
export const PRESENCE_EXIT_MS = 560;
/**
 * The visitor's words step aside faster: they leave as Wisp's answer
 * arrives, and the answer moves up into their place while it is still
 * growing in, not after.
 */
export const VISITOR_EXIT_MS = 240;

/** A comfortable reading pace, words per minute, for someone reading a caption. */
const READ_WPM = 200;
const MS_PER_WORD = 60_000 / READ_WPM;

interface HoldOptions {
	/** Muted (or without a voice): the words are the only channel. */
	quiet: boolean;
}

/**
 * How long a settled line stays before it fades, in ms. Heard aloud, the
 * visitor needs only a glance to finish it; read silently, the whole line at
 * a comfortable pace, plus time to notice it.
 */
export function captionHoldMs(text: string, { quiet }: HoldOptions): number {
	const words = text.trim().split(/\s+/u).filter(Boolean).length;
	if (quiet) return clamp(2400 + words * MS_PER_WORD, 4000, 15_000);
	return clamp(1500 + words * MS_PER_WORD * 0.6, 2500, 8000);
}

/** Whether the line is still being said (or asking for the microphone), so it must not fade yet. */
export function captionIsLive({ phase, consent }: { phase: string; consent: boolean }): boolean {
	return consent || phase === "speaking";
}

function clamp(value: number, min: number, max: number): number {
	return Math.min(max, Math.max(min, Math.round(value)));
}
