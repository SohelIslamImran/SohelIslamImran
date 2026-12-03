import { ACCENTS, type WispAccent, type WispAction, type WispMood } from "./protocol";

/**
 * Wisp's offline notes: a few hand-written answers that run in the browser
 * when the AI is out of reach (the day's free allowance is spent, the bot
 * check failed, or the network is down). They cost nothing, never claim to
 * know more than they do, and always point somewhere useful.
 */

export interface FallbackLine {
	text: string;
	mood: WispMood;
	actions: WispAction[];
}

interface Rule {
	test: RegExp;
	answer: (match: RegExpMatchArray, path: string) => FallbackLine[];
}

const line = (text: string, mood: WispMood, actions: WispAction[] = []): FallbackLine => ({
	text,
	mood,
	actions,
});

/** Requests to do something (hide, theme, accent, a joke), checked before any topic. */
const COMMANDS: Rule[] = [
	{
		test: /\b(bye|goodbye|see you|hide|go away|close)\b/i,
		answer: () => [
			line("Okay, I'll hide. Find me in the corner whenever you need me!", "happy", [
				{ kind: "hide" },
			]),
		],
	},
	{
		test: /\b(dark|light)\s*(mode|theme)?\b/i,
		answer: (match) => {
			const mode = match[1]!.toLowerCase() as "dark" | "light";
			return [
				line(mode === "dark" ? "Lights off. Cosy!" : "Let there be light!", "happy", [
					{ kind: "theme", mode },
				]),
			];
		},
	},
	{
		test: new RegExp(`\\b(${ACCENTS.join("|")})\\b`, "i"),
		answer: (match) => [
			line("Ooh, good choice. Repainting!", "happy", [
				{ kind: "accent", accent: match[1]!.toLowerCase() as WispAccent },
			]),
		],
	},
	{
		test: /\b(joke|funny|laugh)\b/i,
		answer: () => [
			line("Why did the developer go broke? He used up all his cache.", "laugh", [
				{ kind: "celebrate" },
			]),
		],
	},
];

/** Topics the offline notes can point to. */
const TOPICS: Rule[] = [
	{
		test: /\b(hire|hiring|contact|email|e-mail|reach|get in touch|talk to (him|sohel)|available|availability|freelance|contract|work with)\b/i,
		answer: () => [
			line("Email is the quickest way to reach Sohel. Here, let me show you.", "happy", [
				{ kind: "show", target: "contact-email", path: "/" },
			]),
			line("A line about what you're building and when helps him answer fast.", "neutral"),
		],
	},
	{
		test: /\b(resume|résumé|cv|experience|skills?|stack)\b/i,
		answer: () => [
			line("His résumé has the whole picture. Follow me!", "proud", [
				{ kind: "navigate", href: "/resume" },
			]),
		],
	},
	{
		test: /\b(story|background|who is|who's|about (him|sohel)|start(ed)? coding|journey)\b/i,
		answer: () => [
			line("There's a good story here. Let me take you to it.", "happy", [
				{ kind: "navigate", href: "/story" },
			]),
		],
	},
	{
		test: /\b(projects?|work|built|build|case stud(y|ies)|portfolio|best|ghosttime|kuno)\b/i,
		answer: (_match, path) =>
			path === "/work"
				? [line("These are all his projects. Pick any card and I'll keep you company.", "curious")]
				: [
						line("His projects live here. Come on, I'll show you.", "proud", [
							{ kind: "navigate", href: "/work" },
						]),
					],
	},
	{
		test: /\b(links?|github|linkedin|social|online)\b/i,
		answer: () => [
			line("Everywhere he lives online, in one place.", "happy", [
				{ kind: "navigate", href: "/links" },
			]),
		],
	},
	{
		test: /\b(hi|hello|hey|yo|howdy)\b/i,
		answer: () => [
			line(
				"Hi! My big brain is resting, but I can still take you to his work, his story, or how to reach him.",
				"happy",
			),
		],
	},
];

const DEFAULT: FallbackLine[] = [
	line("Ooh, that one needs my big brain, and it is napping right now!", "shy"),
	line(
		"Ask me to show his work, his story, or how to reach him, and I'll take you there!",
		"happy",
	),
];

function firstMatch(rules: readonly Rule[], question: string, path: string) {
	for (const rule of rules) {
		const match = question.match(rule.test);
		if (match) return rule.answer(match, path);
	}
	return undefined;
}

/** A request to hide, change the theme or accent, or tell a joke, if the question is one. */
export function commandAnswer(question: string, path: string): FallbackLine[] | undefined {
	return firstMatch(COMMANDS, question, path);
}

/** Answers from the offline notes. Always returns at least one line. */
export function fallbackAnswer(question: string, path: string): FallbackLine[] {
	return firstMatch(COMMANDS, question, path) ?? firstMatch(TOPICS, question, path) ?? DEFAULT;
}
