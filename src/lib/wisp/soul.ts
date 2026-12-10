/**
 * Wisp's memory of a visitor: a few facts kept only in the visitor's own
 * browser (localStorage), never on the server. It lets Wisp behave like the
 * same little creature from one visit to the next: it knows your name if you
 * told it, notices you came back, and gets sleepy when it's late where you
 * are. Each turn carries a tiny summary (`WispVisitor`) so the reply can be
 * warm; nothing else is shared.
 *
 * Pure functions here; `components/wisp/soul-store.ts` reads and writes them.
 */

import type { WispVisitor } from "./protocol";

export interface Soul {
	/** Separate visits (a gap of half an hour starts a new one). */
	visits: number;
	firstAt: number;
	lastAt: number;
	/** A first name the visitor offered ("call me Sam"). */
	name?: string | undefined;
	/** Conversations had, across visits. */
	chats: number;
}

/** A gap this long between page views starts a new visit. */
export const NEW_VISIT_MS = 30 * 60 * 1000;

export function freshSoul(now: number): Soul {
	return { visits: 1, firstAt: now, lastAt: now, chats: 0 };
}

const NAME = /^[\p{L}][\p{L}'-]{0,23}$/u;

/** Reads a stored soul; anything odd starts afresh rather than breaking Wisp. */
export function readSoul(raw: string | null, now: number): Soul {
	try {
		const value = raw ? (JSON.parse(raw) as Partial<Soul>) : null;
		if (!value || typeof value !== "object") return freshSoul(now);
		const num = (n: unknown, fallback: number) =>
			typeof n === "number" && Number.isFinite(n) && n >= 0 ? n : fallback;
		return {
			visits: Math.max(1, Math.floor(num(value.visits, 1))),
			firstAt: num(value.firstAt, now),
			lastAt: num(value.lastAt, now),
			name: typeof value.name === "string" && NAME.test(value.name) ? value.name : undefined,
			chats: Math.floor(num(value.chats, 0)),
		};
	} catch {
		return freshSoul(now);
	}
}

/** A page view: a new visit after a long enough gap. Returns the soul and how long the visitor was away. */
export function arrive(soul: Soul, now: number): { soul: Soul; awayMs: number } {
	const awayMs = Math.max(0, now - soul.lastAt);
	const visits = awayMs >= NEW_VISIT_MS ? soul.visits + 1 : soul.visits;
	return { soul: { ...soul, visits, lastAt: now }, awayMs };
}

const NOT_NAMES = new Set([
	"a",
	"an",
	"the",
	"just",
	"not",
	"here",
	"looking",
	"curious",
	"interested",
	"hiring",
	"wisp",
	"recruiter",
	"developer",
	"engineer",
	"designer",
	"fine",
	"good",
	"great",
	"ok",
	"okay",
	"back",
	"sorry",
]);

/**
 * The words of the site owner's name, lower case ("Ada King Lovelace" → ada,
 * king, lovelace). The name comes from the site's content (the page's
 * `<meta name="author">`, `soul-store.ts`), never from this code.
 */
export function nameWords(name: string): string[] {
	return name
		.toLowerCase()
		.split(/[^\p{L}'-]+/u)
		.filter((word) => word.length > 1);
}

/**
 * A first name the visitor offered, from what they said or typed: "my name
 * is Sam", "call me Sam", "I'm Sam" (only at the start, and only a
 * capitalised word that isn't an ordinary word, so "I'm curious" isn't a name).
 * `reserved` words are never the visitor's name: the site owner's own
 * (`nameWords`), so "I'm Ada" on Ada's site is the owner, not a new friend.
 */
export function learnName(text: string, reserved: readonly string[] = []): string | undefined {
	const clean = text.trim();
	const taken = new Set(reserved.map((word) => word.toLowerCase()));
	const patterns = [
		/\bmy name(?:'s| is)\s+([\p{L}][\p{L}'-]{1,23})/iu,
		/\bcall me\s+([\p{L}][\p{L}'-]{1,23})/iu,
		/\bname's\s+([\p{L}][\p{L}'-]{1,23})/iu,
		/^(?:[Hh]i|[Hh]ey|[Hh]ello)?[,!.\s]*(?:[Ii]'m|[Ii] am|[Tt]his is)\s+(\p{Lu}[\p{L}'-]{1,23})(?![\p{L}'-])/u,
	];
	for (const pattern of patterns) {
		const match = pattern.exec(clean);
		const word = match?.[1];
		if (!word || NOT_NAMES.has(word.toLowerCase()) || taken.has(word.toLowerCase())) continue;
		return word[0]!.toUpperCase() + word.slice(1).toLowerCase();
	}
	return undefined;
}

/** How sleepy the visitor's hour makes Wisp: 0 by day, most at 3 am. */
export function drowsinessAt(hour: number): number {
	if (hour >= 1 && hour < 5) return 0.6;
	if (hour === 0 || hour === 5) return 0.4;
	if (hour >= 23) return 0.25;
	return 0;
}

/** What each turn carries: the name, the visit count, and the visitor's hour. */
export function visitorNote(soul: Soul, hour: number): WispVisitor {
	return {
		...(soul.name && { name: soul.name }),
		visits: soul.visits,
		hour,
	};
}

/**
 * A silent hello for a returning visitor, or null for the usual ones: their
 * name if Wisp knows it, a nod to a long absence, a sleepy one in the night.
 */
export function returningHello(soul: Soul, awayMs: number, hour: number): string | null {
	if (soul.visits < 2) return null;
	const who = soul.name ? `, ${soul.name}` : "";
	const night = drowsinessAt(hour) >= 0.4;
	const days = awayMs / 86_400_000;
	if (night) return `Oh. Hi${who}. I was asleep. Up late too?`;
	if (days >= 14) return `You're back${who}. It's been a while. I kept the dot warm.`;
	if (soul.name) return `${soul.name}. Good to see you again.`;
	if (soul.chats > 0) return "Hello again. I remember you.";
	return null;
}
