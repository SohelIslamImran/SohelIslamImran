import { HOW_TO, welcome as withHello } from "./persona";
import type { WelcomeAct, WelcomeContext } from "./welcome-context";
import {
	BACK_BODIES,
	EGGS,
	FIRST_BODIES,
	OPENERS,
	SPOKEN_HELLOS,
	SPOKEN_OFFERS,
	fill,
	type Fragment,
} from "./welcome-lines";

/**
 * Wisp's welcome, composed fresh for each visit from what this device knows,
 * so it never sounds scripted: a first visit or a return (how long away, how
 * many visits, the last project they read), the visitor's own clock and
 * weekday, the page they landed on, how they arrived (the kind of site that
 * sent them, never the address), touch or mouse, dark or light, reduced
 * motion. Everything stays on the device: nothing here is sent or stored
 * beyond the keys of the lines already used (`WelcomeMemory`).
 *
 * Its own chunk (with its words), fetched as Wisp settles in; what it reads
 * is gathered by `welcome-context.ts`. Two lines, both instant and free
 * (never the AI):
 *
 * - `composeWelcome`: the silent greeting in the thought bubble (browsers
 *   allow no sound before a tap), with the how-to on a first visit. An
 *   opener and a body from small weighted pools ("Good evening." + "That
 *   full stop in the headline? Me. I'm Wisp."), or now and then a rare line
 *   for a rare moment (the tenth visit, midnight on the dot, straight to a
 *   project). The owner's own lines (CMS `proactive.introLines`) replace it.
 * - `composeIntro`: the self-introduction Wisp says aloud when its ears
 *   first open, inside the visitor's tap. It only suggests what the CMS
 *   lets it do ("say “dark mode”" only with theme control on).
 *
 * Variety: every fragment has a key. The keys of the last few lines are
 * remembered on the device (`welcome-context.ts`); the last one's never
 * repeat, older ones are unlikely. Each line comes with body language
 * (`acts`, played through `WispLife.perform`): a wave to say hello, a bow to
 * introduce itself, a peek at a returning visitor, a blep for a joke.
 * Reduced motion gets one calm act.
 */

export interface WelcomeLine {
	text: string;
	/** Body language, in order. */
	acts: WelcomeAct[];
	/** The fragments used, remembered so the next visit opens differently. */
	keys: string[];
}

export interface Welcome {
	greeting: WelcomeLine;
	/** A first visit's second line: how to talk to Wisp, its only manual. */
	howTo: string | null;
	/** A first visit or a rare moment: a sparkle pop with the greeting. */
	celebrate: boolean;
}

/** Lines stay short enough to read at a glance. */
export const WELCOME_MAX_CHARS = 100;
/** An older line's fragments are this much less likely to come back. */
const OLD_WEIGHT = 0.2;
/** How often a body that reads well alone skips its opener. */
const ALONE_CHANCE = 0.35;
/** Under reduced motion the body only does these, and one at a time. */
const CALM: ReadonlySet<WelcomeAct> = new Set(["nod", "peek", "shy", "bow", "wave", "blep"]);

// ── Composing ───────────────────────────────────────────────────────────

const applies = (fragment: Fragment, c: WelcomeContext) => fragment.when?.(c) ?? true;

/** How likely a fragment is now: never the last line's, rarely an older one's. */
function weightOf(fragment: Fragment, history: readonly string[][]): number {
	const base = fragment.weight ?? 1;
	if (history.at(-1)?.includes(fragment.key)) return 0;
	return history.some((keys) => keys.includes(fragment.key)) ? base * OLD_WEIGHT : base;
}

function pickWeighted<T extends Fragment>(
	options: readonly T[],
	history: readonly string[][],
	random: () => number,
): T | undefined {
	const weighted = options.map((option) => ({ option, weight: weightOf(option, history) }));
	let total = weighted.reduce((sum, item) => sum + item.weight, 0);
	// Everything was used last time: anything but nothing (a fresh line beats silence).
	if (total <= 0) {
		for (const item of weighted) item.weight = item.option.weight ?? 1;
		total = weighted.reduce((sum, item) => sum + item.weight, 0);
	}
	let roll = random() * total;
	for (const item of weighted) {
		roll -= item.weight;
		if (roll < 0) return item.option;
	}
	return weighted.at(-1)?.option;
}

/** The acts to play: at most two, and under reduced motion one calm one. */
function actsFor(c: WelcomeContext, ...fragments: (Fragment | undefined)[]): WelcomeAct[] {
	const acts = [...new Set(fragments.flatMap((fragment) => fragment?.acts ?? []))];
	if (!c.reducedMotion) return acts.slice(0, 2);
	const calm = acts.find((act) => CALM.has(act));
	return calm ? [calm] : [];
}

function lineOf(c: WelcomeContext, ...fragments: Fragment[]): WelcomeLine | null {
	const parts = fragments.map((fragment) => fill(fragment.text, c));
	if (parts.some((part) => part === null)) return null;
	const text = parts.join(" ");
	if (text.length > WELCOME_MAX_CHARS) return null;
	return { text, acts: actsFor(c, ...fragments), keys: fragments.map((fragment) => fragment.key) };
}

const clash = (opener: Fragment, body: Fragment) => {
	const tags = new Set(body.tags);
	return (
		(opener.tags ?? []).some((tag) => tags.has(tag)) ||
		(opener.with !== undefined && !tags.has(opener.with))
	);
};

/** An opener and a body that go together and fit, or a body alone; null if nothing fits. */
function compose(
	c: WelcomeContext,
	openers: readonly Fragment[],
	bodies: readonly Fragment[],
	history: readonly string[][],
	random: () => number,
): WelcomeLine | null {
	let pool = bodies.filter((body) => applies(body, c));
	while (pool.length) {
		const body = pickWeighted(pool, history, random)!;
		pool = pool.filter((other) => other !== body);
		if (fill(body.text, c) === null) continue;
		if (body.alone && random() < ALONE_CHANCE) {
			const line = lineOf(c, body);
			if (line) return line;
		}
		let fits = openers.filter((opener) => applies(opener, c) && !clash(opener, body));
		while (fits.length) {
			const opener = pickWeighted(fits, history, random)!;
			fits = fits.filter((other) => other !== opener);
			const line = lineOf(c, opener, body);
			if (line) return line;
		}
		const line = lineOf(c, body);
		if (line) return line;
	}
	return null;
}

function ownerGreeting(c: WelcomeContext, random: () => number): WelcomeLine {
	const lines = c.ownerLines.map((text, index) => ({ key: `owner:${index}`, text }));
	const fragment = pickWeighted(lines, c.memory.greeting, random)!;
	return {
		text: withHello(fragment.text, c.clock.hour),
		acts: actsFor(c, { key: "", text: "", acts: ["wave"] }),
		keys: [fragment.key],
	};
}

function egg(c: WelcomeContext, random: () => number): WelcomeLine | null {
	const recent = c.memory.greeting.flat();
	for (const fragment of EGGS) {
		if (!applies(fragment, c) || recent.includes(fragment.key)) continue;
		if (random() >= (fragment.chance ?? 1)) continue;
		const line = lineOf(c, fragment);
		if (line) return line;
	}
	return null;
}

/** The how-to for a first visit: by pointer, and whether it can listen today. */
function howToFor(c: WelcomeContext): string | null {
	if (!c.firstVisit) return null;
	if (!c.canListen) return c.touch ? HOW_TO.touchTyping : HOW_TO.mouseTyping;
	return c.touch ? HOW_TO.touch : HOW_TO.mouse;
}

/** The silent welcome for this visit, and a first visit's how-to. */
export function composeWelcome(c: WelcomeContext, random: () => number = Math.random): Welcome {
	const howTo = howToFor(c);
	// A sparkle pop for a first visit or a rare moment, unless the body sparkles itself; none when calm.
	const pop = (line: WelcomeLine, moment: boolean) =>
		moment && !c.reducedMotion && !line.acts.includes("sparkle");
	if (c.ownerLines.length) {
		const greeting = ownerGreeting(c, random);
		return { greeting, howTo, celebrate: pop(greeting, c.firstVisit) };
	}
	const rare = egg(c, random);
	if (rare) return { greeting: rare, howTo, celebrate: pop(rare, true) };
	const bodies = c.firstVisit ? FIRST_BODIES : BACK_BODIES;
	const greeting = compose(c, OPENERS, bodies, c.memory.greeting, random) ?? {
		text: withHello(
			c.firstVisit ? "{hello}. I'm Wisp. I live here." : "{hello}. You're back.",
			c.clock.hour,
		),
		acts: actsFor(c, { key: "", text: "", acts: ["wave"] }),
		keys: [],
	};
	return { greeting, howTo, celebrate: pop(greeting, c.firstVisit) };
}

/**
 * What Wisp says aloud as its ears first open: hello (and its name, to
 * someone new), then one thing to ask or say. One or two short sentences, so
 * the visitor can talk soon.
 */
export function composeIntro(c: WelcomeContext, random: () => number = Math.random): WelcomeLine {
	return (
		compose(c, SPOKEN_HELLOS, SPOKEN_OFFERS, c.memory.spoken, random) ?? {
			text: c.firstVisit ? "Hello. I'm Wisp. Ask me anything about this place." : "Hello again.",
			acts: actsFor(c, { key: "", text: "", acts: [c.firstVisit ? "bow" : "wave"] }),
			keys: [],
		}
	);
}
