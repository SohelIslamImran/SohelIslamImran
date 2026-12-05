import { useEffect, useState } from "react";

/** Matches `wisp-leave` / `wisp-fade-out` in wisp.css. */
export const LEAVE_MS = 160;

/**
 * Keeps the last value on screen for a moment after it goes away, flagged as
 * leaving, so it can fade out instead of vanishing. Coming back mid-fade
 * picks up the new value at once. The held value is the last one shown, so a
 * bubble fades with the words it had, not the emptied ones.
 */
export function useLeaving<T>(
	value: T | null,
	ms = LEAVE_MS,
): { item: T | null; leaving: boolean } {
	const [previous, setPrevious] = useState<T | null>(value);
	const [held, setHeld] = useState<T | null>(null);
	// Derived from the previous render (React's "storing information from previous renders").
	if (previous !== value) {
		setPrevious(value);
		setHeld(value === null ? previous : null);
	}
	useEffect(() => {
		if (held === null) return;
		const timer = window.setTimeout(() => setHeld(null), ms);
		return () => window.clearTimeout(timer);
	}, [held, ms]);
	return value === null ? { item: held, leaving: held !== null } : { item: value, leaving: false };
}
