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

export interface WelcomeLine {
	text: string;
	acts: WelcomeAct[];
	keys: string[];
}

export interface Welcome {
	greeting: WelcomeLine;
	howTo: string | null;
	celebrate: boolean;
}

export const WELCOME_MAX_CHARS = 100;
const OLD_WEIGHT = 0.2;
const ALONE_CHANCE = 0.35;
const CALM: ReadonlySet<WelcomeAct> = new Set(["nod", "peek", "shy", "bow", "wave", "blep"]);

const applies = (fragment: Fragment, c: WelcomeContext) => fragment.when?.(c) ?? true;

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

function howToFor(c: WelcomeContext): string | null {
	if (!c.firstVisit) return null;
	if (!c.canListen) return c.touch ? HOW_TO.touchTyping : HOW_TO.mouseTyping;
	return c.touch ? HOW_TO.touch : HOW_TO.mouse;
}

export function composeWelcome(c: WelcomeContext, random: () => number = Math.random): Welcome {
	const howTo = howToFor(c);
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

export function composeIntro(c: WelcomeContext, random: () => number = Math.random): WelcomeLine {
	return (
		compose(c, SPOKEN_HELLOS, SPOKEN_OFFERS, c.memory.spoken, random) ?? {
			text: c.firstVisit ? "Hello. I'm Wisp. Ask me anything about this place." : "Hello again.",
			acts: actsFor(c, { key: "", text: "", acts: [c.firstVisit ? "bow" : "wave"] }),
			keys: [],
		}
	);
}
