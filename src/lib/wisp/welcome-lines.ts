import type { ArrivalSource, Landing, WelcomeAct, WelcomeContext } from "./welcome-context";
import { welcome as withHello } from "./persona";

/**
 * The welcome's words (`welcome.ts` composes them): openers, bodies, rare
 * lines for rare moments, and the spoken introduction's parts. Each
 * fragment says when it fits (`when`), how likely it is (`weight`), what it
 * is about (`tags`: an opener and a body never share one), and what the body
 * does as it appears (`acts`). Persona rules hold for every line: short,
 * real words, no exclamation marks, no owner names (`welcome.test.ts`).
 */

export interface Fragment {
	key: string;
	/** Slots: {name} {project} {last} {days} {nth} {count} {Tap} {tap} {talk} {hello}. */
	text: string;
	/** Relative chance among the fragments that fit. */
	weight?: number;
	when?: (c: WelcomeContext) => boolean;
	/** Topics it touches: an opener and a body never share one ("Good evening. It's late…"). */
	tags?: readonly string[];
	/** An opener that only goes with a body carrying this tag ("Psst." + the full stop). */
	with?: string;
	/** A body that reads well alone: sometimes it skips the opener. */
	alone?: boolean;
	/** A rare line fires only this often when its moment comes (1 = always). */
	chance?: number;
	acts?: readonly WelcomeAct[];
}

export const DAY_MS = 86_400_000;
/** A gap this long between page views starts a new visit (as `soul.ts` counts them). */
const SAME_VISIT_MS = 30 * 60 * 1000;

// ── When ────────────────────────────────────────────────────────────────

const hourIn = (from: number, to: number) => (c: WelcomeContext) =>
	from <= to
		? c.clock.hour >= from && c.clock.hour <= to
		: c.clock.hour >= from || c.clock.hour <= to;
const first = (c: WelcomeContext) => c.firstVisit;
const back = (c: WelcomeContext) => !c.firstVisit;
const all =
	(...tests: ((c: WelcomeContext) => boolean)[]) =>
	(c: WelcomeContext) =>
		tests.every((test) => test(c));
const night = hourIn(22, 4);
const late = hourIn(0, 4);
const early = hourIn(5, 7);
const weekday =
	(...days: number[]) =>
	(c: WelcomeContext) =>
		days.includes(c.clock.weekday);
const from =
	(...sources: ArrivalSource[]) =>
	(c: WelcomeContext) =>
		sources.includes(c.source);
const landed =
	(...kinds: Landing["kind"][]) =>
	(c: WelcomeContext) =>
		kinds.includes(c.landing.kind);
const away =
	(min: number, max = Infinity) =>
	(c: WelcomeContext) =>
		c.awayMs >= min && c.awayMs < max;
const named = (c: WelcomeContext) => !!c.name;
const project = (c: WelcomeContext) => c.landing.kind === "project";
const remembers = (c: WelcomeContext) => !!c.lastProject;
const dark = (c: WelcomeContext) => c.theme === "dark";
const light = (c: WelcomeContext) => c.theme === "light";

// ── The greeting ────────────────────────────────────────────────────────

/** First sentences: a hello by the clock, the weekday, or a return. */
export const OPENERS: readonly Fragment[] = [
	{ key: "o:hello", text: "Hello.", acts: ["wave"] },
	{ key: "o:oh-hello", text: "Oh, hello.", acts: ["wave"] },
	{ key: "o:hi-there", text: "Hi there.", acts: ["wave"] },
	{ key: "o:well-hello", text: "Well, hello.", weight: 0.6, acts: ["wave"] },
	{
		key: "o:psst",
		text: "Psst.",
		when: (c) => c.fromHome,
		with: "dot",
		weight: 1.4,
		acts: ["peek"],
	},
	{
		key: "o:morning",
		text: "Good morning.",
		when: hourIn(5, 11),
		tags: ["time", "good"],
		weight: 1.4,
		acts: ["wave"],
	},
	{
		key: "o:morning-short",
		text: "Morning.",
		when: hourIn(6, 11),
		tags: ["time"],
		weight: 0.7,
		acts: ["wave"],
	},
	{ key: "o:early", text: "Early start.", when: early, tags: ["time"], acts: ["stretch"] },
	{
		key: "o:lunch",
		text: "Lunch break?",
		when: hourIn(12, 13),
		tags: ["time"],
		weight: 0.7,
		acts: ["peek"],
	},
	{
		key: "o:afternoon",
		text: "Good afternoon.",
		when: hourIn(12, 16),
		tags: ["time", "good"],
		weight: 1.4,
		acts: ["wave"],
	},
	{
		key: "o:evening",
		text: "Good evening.",
		when: hourIn(17, 21),
		tags: ["time", "good"],
		weight: 1.4,
		acts: ["wave"],
	},
	{
		key: "o:evening-short",
		text: "Evening.",
		when: hourIn(17, 21),
		tags: ["time"],
		weight: 0.7,
		acts: ["wave"],
	},
	{
		key: "o:night-owl",
		text: "Hello, night owl.",
		when: night,
		tags: ["time"],
		weight: 1.2,
		acts: ["wave"],
	},
	{ key: "o:up-late", text: "Up late?", when: late, tags: ["time"], acts: ["peek"] },
	{
		key: "o:monday",
		text: "Happy Monday. Mostly.",
		when: all(weekday(1), hourIn(5, 16)),
		tags: ["day"],
		weight: 0.8,
		acts: ["nod"],
	},
	{
		key: "o:friday",
		text: "Happy Friday.",
		when: all(weekday(5), hourIn(11, 23)),
		tags: ["day"],
		acts: ["wave"],
	},
	{
		key: "o:saturday",
		text: "Happy Saturday.",
		when: weekday(6),
		tags: ["day"],
		weight: 0.7,
		acts: ["wave"],
	},
	{
		key: "o:sunday",
		text: "Happy Sunday.",
		when: weekday(0),
		tags: ["day"],
		weight: 0.7,
		acts: ["wave"],
	},
	{
		key: "o:again",
		text: "Hello again.",
		when: back,
		tags: ["again"],
		weight: 1.6,
		acts: ["wave"],
	},
	{ key: "o:back", text: "You're back.", when: back, tags: ["back"], weight: 1.4, acts: ["peek"] },
	{
		key: "o:welcome-back",
		text: "Welcome back.",
		when: back,
		tags: ["back"],
		weight: 1.4,
		acts: ["wave"],
	},
	{
		key: "o:its-you",
		text: "Oh, it's you.",
		when: back,
		tags: ["you"],
		weight: 0.8,
		acts: ["peek"],
	},
	{
		key: "o:name",
		text: "{name}.",
		when: all(back, named),
		tags: ["name"],
		weight: 2,
		acts: ["wave"],
	},
	{
		key: "o:hi-name",
		text: "Hi, {name}.",
		when: all(back, named),
		tags: ["name"],
		weight: 2,
		acts: ["wave"],
	},
];

/** A first visit's second sentence: who Wisp is, and something about this moment. */
export const FIRST_BODIES: readonly Fragment[] = [
	{ key: "f:live-here", text: "I'm Wisp. I live here.", weight: 0.6, acts: ["bow"] },
	{
		key: "f:small-light",
		text: "I'm Wisp, the small light around here.",
		weight: 0.6,
		acts: ["bow"],
	},
	{ key: "f:by-heart", text: "I'm Wisp. I know this place by heart.", weight: 0.6, acts: ["bow"] },
	{
		key: "f:tour",
		text: "I'm Wisp. Think of me as the tour guide, only smaller.",
		weight: 0.6,
		acts: ["bow", "blep"],
	},
	{
		key: "f:punctuation",
		text: "I'm Wisp. Technically, I'm punctuation.",
		weight: 0.6,
		acts: ["bow", "blep"],
	},
	{
		key: "f:glass",
		text: "I'm Wisp. A drop of glass with opinions.",
		weight: 0.6,
		acts: ["bow", "blep"],
	},
	// Woken from the headline's full stop.
	{
		key: "f:dot-me",
		text: "That full stop in the headline? Me. I'm Wisp.",
		when: (c) => c.fromHome,
		tags: ["dot"],
		weight: 2.5,
		acts: ["peek", "bow"],
	},
	{
		key: "f:dot-bored",
		text: "I'm Wisp. I was the full stop up there, but I got bored.",
		when: (c) => c.fromHome,
		tags: ["dot"],
		weight: 2,
		acts: ["blep"],
	},
	{
		key: "f:dot-promoted",
		text: "I'm Wisp. I used to be a full stop. I got promoted.",
		when: (c) => c.fromHome,
		tags: ["dot"],
		weight: 2,
		acts: ["bow"],
	},
	{
		key: "f:dot-sentence",
		text: "I'm Wisp. I was ending that sentence, but this is more fun.",
		when: (c) => c.fromHome,
		tags: ["dot"],
		weight: 1.5,
		acts: ["blep"],
	},
	// How they arrived.
	{
		key: "f:search-hope",
		text: "I'm Wisp. I hope this is what you searched for.",
		when: from("search"),
		tags: ["source"],
		weight: 1.6,
		acts: ["bow"],
	},
	{
		key: "f:search-bonus",
		text: "You searched, you found. I'm Wisp, the bonus.",
		when: from("search"),
		tags: ["source"],
		weight: 1.6,
		alone: true,
		acts: ["blep"],
	},
	{
		key: "f:social-long",
		text: "I'm Wisp. If you came from a post, this is the long version.",
		when: from("social"),
		tags: ["source"],
		weight: 1.6,
		acts: ["bow"],
	},
	{
		key: "f:social-feed",
		text: "Off the feed and onto the page. I'm Wisp.",
		when: from("social"),
		tags: ["source"],
		weight: 1.6,
		alone: true,
		acts: ["wave"],
	},
	{
		key: "f:code-story",
		text: "I'm Wisp. If you came from the code, this is the story behind it.",
		when: from("code"),
		tags: ["source"],
		weight: 1.8,
		acts: ["bow"],
	},
	{
		key: "f:code-fit",
		text: "From the code side of the internet? You'll fit in. I'm Wisp.",
		when: from("code"),
		tags: ["source"],
		weight: 1.6,
		alone: true,
		acts: ["nod"],
	},
	{
		key: "f:direct",
		text: "Straight here, no detours. I like that. I'm Wisp.",
		when: from("direct"),
		tags: ["source"],
		weight: 0.8,
		alone: true,
		acts: ["nod"],
	},
	{
		key: "f:elsewhere",
		text: "Whoever sent you has good taste. I'm Wisp.",
		when: from("elsewhere"),
		tags: ["source"],
		weight: 1.4,
		acts: ["bow"],
	},
	// Where they landed.
	{
		key: "f:project-start",
		text: "I'm Wisp. {project} is a good place to start.",
		when: project,
		tags: ["place"],
		weight: 4.5,
		acts: ["bow"],
	},
	{
		key: "f:project-ask",
		text: "I'm Wisp. Ask me about {project}. I've read it twice.",
		when: project,
		tags: ["place"],
		weight: 3.5,
		acts: ["bow"],
	},
	{
		key: "f:work",
		text: "I'm Wisp. I know every project here by heart.",
		when: landed("work"),
		tags: ["place"],
		weight: 3,
		acts: ["bow"],
	},
	{
		key: "f:story",
		text: "I'm Wisp. You picked the story. Good place to start.",
		when: landed("story"),
		tags: ["place"],
		weight: 3,
		acts: ["bow"],
	},
	{
		key: "f:resume",
		text: "Straight to the résumé. Efficient. I'm Wisp.",
		when: landed("resume"),
		tags: ["place"],
		weight: 3,
		alone: true,
		acts: ["nod"],
	},
	// The clock and the week.
	{
		key: "f:late",
		text: "I'm Wisp. It's late, so I'll keep the light low.",
		when: late,
		tags: ["time"],
		weight: 1.6,
		acts: ["yawn"],
	},
	{
		key: "f:early",
		text: "I'm Wisp. I've only just woken up myself.",
		when: early,
		tags: ["time"],
		weight: 1.6,
		acts: ["stretch"],
	},
	{
		key: "f:monday",
		text: "I'm Wisp. Let's take Monday slowly.",
		when: weekday(1),
		tags: ["day"],
		acts: ["nod"],
	},
	{
		key: "f:friday",
		text: "I'm Wisp. Nearly the weekend, I can feel it.",
		when: weekday(5),
		tags: ["day"],
		acts: ["giggle"],
	},
	{
		key: "f:weekend",
		text: "I'm Wisp. No rush, it's the weekend.",
		when: weekday(0, 6),
		tags: ["day"],
		acts: ["nod"],
	},
	// The look, the device, the motion.
	{
		key: "f:dark",
		text: "I'm Wisp. I glow better in the dark.",
		when: dark,
		tags: ["look"],
		weight: 1.2,
		acts: ["bow", "sparkle"],
	},
	{
		key: "f:light",
		text: "I'm Wisp. I'd glow more, but it's bright in here.",
		when: light,
		tags: ["look"],
		weight: 0.8,
		acts: ["blep"],
	},
	{
		key: "f:touch",
		text: "I'm Wisp. Small, but easy to tap.",
		when: (c) => c.touch,
		tags: ["device"],
		weight: 0.6,
		acts: ["hop"],
	},
	{
		key: "f:calm",
		text: "I'm Wisp. I'll keep the bouncing to a minimum.",
		when: (c) => c.reducedMotion,
		tags: ["motion"],
		weight: 2,
		acts: ["nod"],
	},
];

/** A return's second sentence: how long away, what they read, how often they come. */
export const BACK_BODIES: readonly Fragment[] = [
	{
		key: "b:tab",
		text: "Another tab? I get around too.",
		when: away(0, SAME_VISIT_MS),
		weight: 3,
		alone: true,
		acts: ["blep"],
	},
	{
		key: "b:quick",
		text: "That was quick. I barely had time to blink.",
		when: away(0, SAME_VISIT_MS),
		weight: 2,
		acts: ["peek"],
	},
	{
		key: "b:twice",
		text: "Twice in one day. I'm flattered.",
		when: away(SAME_VISIT_MS, DAY_MS / 2),
		weight: 2,
		acts: ["shy"],
	},
	{
		key: "b:tidy",
		text: "Back so soon. I didn't even have time to tidy.",
		when: away(SAME_VISIT_MS, DAY_MS / 2),
		tags: ["back"],
		weight: 2,
		alone: true,
		acts: ["giggle"],
	},
	{
		key: "b:since",
		text: "Since last time, I've mostly been a full stop.",
		when: away(DAY_MS / 2, 2 * DAY_MS),
		weight: 1.5,
		acts: ["blep"],
	},
	{
		key: "b:days",
		text: "It's been {days} days. I counted.",
		when: away(2 * DAY_MS, 7 * DAY_MS),
		weight: 2,
		acts: ["peek"],
	},
	{
		key: "b:week",
		text: "I missed you. Quietly, the way a full stop does.",
		when: away(7 * DAY_MS, 14 * DAY_MS),
		weight: 2,
		acts: ["shy"],
	},
	{
		key: "b:while",
		text: "It's been a while. I kept the dot warm.",
		when: away(14 * DAY_MS, 60 * DAY_MS),
		weight: 2.5,
		acts: ["peek"],
	},
	{
		key: "b:months",
		text: "Months. I've been a full stop the whole time.",
		when: away(60 * DAY_MS),
		weight: 2.5,
		acts: ["stretch"],
	},
	{
		key: "b:more",
		text: "Back for more {last}?",
		when: remembers,
		tags: ["read", "back"],
		weight: 2.2,
		acts: ["peek"],
	},
	{
		key: "b:last-time",
		text: "Last time it was {last}. Still worth a look.",
		when: remembers,
		tags: ["read"],
		weight: 1.6,
		acts: ["nod"],
	},
	{
		key: "b:or-new",
		text: "{last} again, or something new?",
		when: remembers,
		tags: ["read", "again"],
		weight: 1.4,
		acts: ["peek"],
	},
	{
		key: "b:same-project",
		text: "{project} again. Good taste doesn't change.",
		when: (c) => project(c) && c.lastProject === projectTitle(c),
		tags: ["read", "again", "good"],
		weight: 3,
		acts: ["nod"],
	},
	{
		key: "b:count",
		text: "That's your {nth} visit. I'm keeping count.",
		when: (c) => !!ordinal(c.visits),
		weight: 1.2,
		acts: ["nod"],
	},
	{
		key: "b:regular",
		text: "I've stopped counting your visits. That's a lie: it's {count}.",
		when: (c) => c.visits > 20,
		weight: 1.2,
		acts: ["blep"],
	},
	{
		key: "b:remember",
		text: "I remember you. We've talked before.",
		when: (c) => c.chats > 0,
		tags: ["you"],
		weight: 1.4,
		acts: ["peek"],
	},
	{
		key: "b:good-to-see",
		text: "Good to see you again.",
		when: named,
		tags: ["again", "good"],
		weight: 1.4,
		acts: ["wave"],
	},
	{
		key: "b:look",
		text: "Rest your cursor on me and talk.",
		when: (c) => c.canLook,
		weight: 2.5,
		acts: ["peek"],
	},
	{
		key: "b:hover",
		text: "Hover on me a second, then talk.",
		when: (c) => c.canLook,
		weight: 2,
		acts: ["peek"],
	},
	{
		key: "b:tap",
		text: "{Tap} me if you want to {talk}.",
		when: (c) => !c.canLook,
		weight: 0.7,
		acts: ["nod"],
	},
	{ key: "b:where-left", text: "Everything's where you left it.", weight: 0.7, acts: ["nod"] },
	{
		key: "b:asleep",
		text: "I was asleep. Up late too?",
		when: late,
		tags: ["time"],
		weight: 2,
		acts: ["yawn"],
	},
	{
		key: "b:dark",
		text: "Dark mode. I glow better like this.",
		when: dark,
		tags: ["look"],
		weight: 0.6,
		acts: ["sparkle"],
	},
];

/** Rare lines for rare moments, checked in order before anything else. */
export const EGGS: readonly Fragment[] = [
	{
		key: "e:midnight",
		text: "Midnight on the dot. My favourite kind of dot.",
		when: (c) => c.clock.hour === 0 && c.clock.minute === 0,
		acts: ["sparkle", "spin"],
	},
	{
		key: "e:new-year",
		text: "Happy new year. Same full stop, new sentence.",
		when: (c) => c.clock.month === 1 && c.clock.date === 1,
		acts: ["sparkle", "spin"],
	},
	{
		key: "e:halloween",
		text: "Happy Halloween. I came as a full stop.",
		when: (c) => c.clock.month === 10 && c.clock.date === 31,
		acts: ["blep", "spin"],
	},
	{
		key: "e:friday-13",
		text: "Friday the thirteenth. Relax, I'm a full stop, not a black cat.",
		when: (c) => c.clock.weekday === 5 && c.clock.date === 13,
		acts: ["blep"],
	},
	{
		key: "e:visit-10",
		text: "Tenth visit. You're practically part of the furniture. Nice furniture.",
		when: (c) => back(c) && c.visits === 10,
		acts: ["spin", "sparkle"],
	},
	{
		key: "e:visit-25",
		text: "Visit twenty-five. Should I start charging rent?",
		when: (c) => back(c) && c.visits === 25,
		acts: ["blep"],
	},
	{
		key: "e:visit-50",
		text: "Fifty visits. I'd bake you a cake, but I'm a full stop.",
		when: (c) => back(c) && c.visits === 50,
		acts: ["sparkle", "bow"],
	},
	{
		key: "e:visit-100",
		text: "One hundred visits. I'm speechless. Full stop.",
		when: (c) => back(c) && c.visits === 100,
		acts: ["bow", "sparkle"],
	},
	{
		key: "e:pi",
		text: "Fourteen past three. Pi o'clock. I'll be here all week.",
		when: (c) => (c.clock.hour === 3 || c.clock.hour === 15) && c.clock.minute === 14,
		acts: ["giggle"],
	},
	{
		key: "e:leet",
		text: "13:37. Very elite of you.",
		when: (c) => c.clock.hour === 13 && c.clock.minute === 37,
		acts: ["blep"],
	},
	{
		key: "e:five",
		text: "Five in the morning. Very early, or very late?",
		when: (c) => c.clock.hour === 5 && c.clock.minute < 10,
		acts: ["yawn", "peek"],
	},
	{
		key: "e:year-away",
		text: "A whole year. I've been a full stop this entire time.",
		when: (c) => back(c) && c.awayMs >= 365 * DAY_MS,
		acts: ["stretch", "peek"],
	},
	{
		key: "e:straight-to",
		text: "Straight to {project}? You've done your homework. I'm Wisp.",
		when: (c) => first(c) && project(c) && c.source !== "internal",
		chance: 0.5,
		acts: ["peek", "bow"],
	},
];

// ── The spoken introduction ─────────────────────────────────────────────

/** Its first words aloud, in one sentence: hello, and its name to someone new. */
export const SPOKEN_HELLOS: readonly Fragment[] = [
	{ key: "h:hello", text: "Hello, I'm Wisp.", when: first, acts: ["bow"] },
	{ key: "h:hi", text: "Hi, I'm Wisp.", when: first, acts: ["bow"] },
	{ key: "h:live-here", text: "I'm Wisp, and I live here.", when: first, acts: ["bow"] },
	{
		key: "h:woke",
		text: "Hi, I'm Wisp, the full stop that woke up.",
		when: (c) => first(c) && c.fromHome,
		weight: 1.5,
		acts: ["bow"],
	},
	{
		key: "h:night-shift",
		text: "I'm Wisp, on the night shift.",
		when: (c) => first(c) && night(c),
		tags: ["time"],
		weight: 1.5,
		acts: ["bow"],
	},
	{ key: "h:again", text: "Hello again.", when: back, acts: ["wave"] },
	{ key: "h:here", text: "There you are.", when: back, acts: ["peek"] },
	{ key: "h:chat", text: "Back for a chat?", when: back, acts: ["peek"] },
	{ key: "h:name", text: "Hi, {name}.", when: all(back, named), weight: 2.5, acts: ["wave"] },
	{
		key: "h:name-again",
		text: "{name}, hello again.",
		when: all(back, named),
		weight: 1.5,
		acts: ["wave"],
	},
];

/** Then one sentence on what to do: one thing to ask or say, and only what the CMS allows. */
export const SPOKEN_OFFERS: readonly Fragment[] = [
	{ key: "s:anything", text: "Ask me anything about this place." },
	{ key: "s:know", text: "What would you like to know?" },
	{
		key: "s:work",
		text: "Ask me anything, or say “show me the work”.",
		when: (c) => c.allow.actions && c.landing.kind !== "work",
		weight: 1.4,
	},
	{ key: "s:story", text: "Ask about the work, the story, or the person behind it." },
	{ key: "s:project", text: "Ask me anything about {project}.", when: project, weight: 5 },
	{
		key: "s:project-how",
		text: "Ask me how {project} works, or why it exists.",
		when: project,
		weight: 3,
	},
	{ key: "s:built", text: "Ask me how any of it was built.", when: from("code"), weight: 3 },
	{
		key: "s:lights-on",
		text: "Ask me anything, or say “lights on” if it's too dark.",
		when: (c) => dark(c) && c.allow.themeControl,
		weight: 1.2,
	},
	{
		key: "s:dark-mode",
		text: "Ask me anything, or say “dark mode” if it's too bright.",
		when: (c) => light(c) && c.allow.themeControl && night(c),
		weight: 2,
	},
	{
		key: "s:hide",
		text: "Ask me anything, or say “hide and seek” if you're bored.",
		when: (c) => c.allow.play !== false && back(c),
		weight: 0.8,
	},
	{
		key: "s:brief",
		text: "It's late, so ask me anything and I'll keep it brief.",
		when: night,
		tags: ["time"],
		weight: 1.5,
	},
	{
		key: "s:ask-away",
		text: "You know how this works: ask away.",
		when: (c) => back(c) && c.chats > 0,
		weight: 1.5,
	},
	{
		key: "s:last",
		text: "Want to pick up where you left off with {last}?",
		when: (c) => back(c) && remembers(c) && !project(c),
		weight: 1.5,
	},
];

// ── Slots ───────────────────────────────────────────────────────────────

const ORDINALS = [
	...["", "first", "second", "third", "fourth", "fifth", "sixth", "seventh", "eighth", "ninth"],
	...["", "eleventh", "twelfth", "thirteenth", "fourteenth", "fifteenth", "sixteenth"],
	...["seventeenth", "eighteenth", "nineteenth", "twentieth"],
];
const COUNTS = ["", "", "two", "three", "four", "five", "six"];

/** "third" for a third visit; empty for a first, a tenth (that one's special) and past twenty. */
export function ordinal(visits: number): string {
	return visits >= 3 ? (ORDINALS[visits] ?? "") : "";
}

export function projectTitle(c: WelcomeContext): string | undefined {
	return c.landing.kind === "project" ? c.landing.title : undefined;
}

/** A fragment's text with its slots filled, or null when a slot has nothing to say. */
export function fill(text: string, c: WelcomeContext): string | null {
	const touch = c.touch;
	const slots: Record<string, string | undefined> = {
		name: c.name,
		project: projectTitle(c),
		last: c.lastProject,
		days: COUNTS[Math.floor(c.awayMs / DAY_MS)],
		nth: ordinal(c.visits),
		count: String(c.visits),
		Tap: touch ? "Tap" : "Click",
		tap: touch ? "tap" : "click",
		talk: c.canListen ? "talk" : "chat",
	};
	let missing = false;
	const filled = text.replace(/\{(\w+)\}/g, (slot, name: string) => {
		if (name === "hello") return slot;
		const value = slots[name];
		if (!value) missing = true;
		return value ?? "";
	});
	return missing ? null : withHello(filled, c.clock.hour);
}
