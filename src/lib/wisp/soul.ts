import type { WispVisitor } from "./protocol";

export interface Soul {
	visits: number;
	firstAt: number;
	lastAt: number;
	name?: string | undefined;
	chats: number;
	lastProject?: string | undefined;
}

export const NEW_VISIT_MS = 30 * 60 * 1000;

export function freshSoul(now: number): Soul {
	return { visits: 1, firstAt: now, lastAt: now, chats: 0 };
}

const NAME = /^[\p{L}][\p{L}'-]{0,23}$/u;
const TITLE = /^[^\p{Cc}{}<>]{1,60}$/u;

export function projectTitleFrom(text: string | null | undefined): string | undefined {
	const title = (text ?? "").replace(/\s+/g, " ").trim();
	return TITLE.test(title) ? title : undefined;
}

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
			lastProject:
				typeof value.lastProject === "string" ? projectTitleFrom(value.lastProject) : undefined,
		};
	} catch {
		return freshSoul(now);
	}
}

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

export function nameWords(name: string): string[] {
	return name
		.toLowerCase()
		.split(/[^\p{L}'-]+/u)
		.filter((word) => word.length > 1);
}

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

export function drowsinessAt(hour: number): number {
	if (hour >= 1 && hour < 5) return 0.6;
	if (hour === 0 || hour === 5) return 0.4;
	if (hour >= 23) return 0.25;
	return 0;
}

export function visitorNote(soul: Soul, hour: number): WispVisitor {
	return {
		...(soul.name && { name: soul.name }),
		visits: soul.visits,
		hour,
	};
}
