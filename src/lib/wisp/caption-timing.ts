export const PRESENCE_EXIT_MS = 560;
export const VISITOR_EXIT_MS = 240;

const READ_WPM = 200;
const MS_PER_WORD = 60_000 / READ_WPM;

interface HoldOptions {
	quiet: boolean;
}

export function captionHoldMs(text: string, { quiet }: HoldOptions): number {
	const words = text.trim().split(/\s+/u).filter(Boolean).length;
	if (quiet) return clamp(2400 + words * MS_PER_WORD, 4000, 15_000);
	return clamp(1500 + words * MS_PER_WORD * 0.6, 2500, 8000);
}

export function captionIsLive({ phase, consent }: { phase: string; consent: boolean }): boolean {
	return consent || phase === "speaking";
}

function clamp(value: number, min: number, max: number): number {
	return Math.min(max, Math.max(min, Math.round(value)));
}
