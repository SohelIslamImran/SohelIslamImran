import {
	ACCENTS,
	actionAllowed,
	type ActionAllowance,
	type WispAccent,
	type WispAction,
	type WispMood,
} from "./protocol";

/**
 * Wisp's offline notes: a few hand-written answers that run in the browser
 * when the AI is out of reach (the day's free allowance is spent, the bot
 * check failed, or the network is down). They cost nothing, never claim to
 * know more than they do, and always point somewhere useful. They know no
 * names: the server's notes (`notes.server.ts`) answer from the content.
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

const SCROLLS: Record<string, { to: "top" | "bottom" | "next" | "previous"; text: string }> = {
	down: { to: "next", text: "Down we go." },
	up: { to: "previous", text: "Back up." },
	top: { to: "top", text: "Back to the top." },
	bottom: { to: "bottom", text: "All the way down." },
};

/**
 * Requests to do something (play, scroll, hide, theme, accent, a joke),
 * checked before any topic. Hide and seek comes before hiding: "let's play
 * hide and seek" is a game, not a goodbye.
 */
const COMMANDS: Rule[] = [
	{
		test: /\b(hide[\s-]+and[\s-]+(go[\s-]+)?seek|play hide|play a game|let'?s play)\b/i,
		answer: () => [line("Count to ten. No peeking.", "curious", [{ kind: "play", game: "hide" }])],
	},
	{
		test: /\b(?:scroll (down|up)|(?:back|go|scroll|jump|take me) to the (top|bottom)|back to top|(top|bottom) of the page)\b/i,
		answer: (match) => {
			const word = (
				match[1] ??
				match[2] ??
				match[3] ??
				(/top/i.test(match[0]) ? "top" : "down")
			).toLowerCase();
			const scroll = SCROLLS[word] ?? SCROLLS.down!;
			return [line(scroll.text, "happy", [{ kind: "scroll", to: scroll.to }])];
		},
	},
	{
		test: /\b(bye|goodbye|see you|hide|go away|close)\b/i,
		answer: () => [
			line("Right. Back to being a full stop. Tap me when you need me.", "happy", [
				{ kind: "hide" },
			]),
		],
	},
	{
		test: /\b(dark|light)\s*(mode|theme)?\b/i,
		answer: (match) => {
			const mode = match[1]!.toLowerCase() as "dark" | "light";
			return [
				line(
					mode === "dark" ? "Lights off. Now I'm the brightest thing here." : "Lights on.",
					"happy",
					[{ kind: "theme", mode }],
				),
			];
		},
	},
	{
		test: new RegExp(`\\b(${ACCENTS.join("|")})\\b`, "i"),
		answer: (match) => [
			line("New colour. I'll match.", "happy", [
				{ kind: "accent", accent: match[1]!.toLowerCase() as WispAccent },
			]),
		],
	},
	{
		test: /\b(joke|funny|laugh)\b/i,
		answer: () => [line("I'd tell you a punctuation joke, but I'd ruin the ending.", "laugh")],
	},
];

/** Topics the offline notes can point to. */
const TOPICS: Rule[] = [
	{
		test: /\b(hire|hiring|contact|email|e-mail|reach|get in touch|talk to him|available|availability|freelance|contract|work with)\b/i,
		answer: () => [
			line("Email is the quickest way to reach him.", "happy", [
				{ kind: "perch", target: "contact-email", path: "/" },
			]),
			line("That's the address. I'm the dot.", "neutral"),
		],
	},
	{
		test: /\b(resume|résumé|cv|experience|skills?|stack)\b/i,
		answer: () => [
			line("His résumé has the whole picture. This way.", "proud", [
				{ kind: "navigate", href: "/resume" },
			]),
		],
	},
	{
		test: /\b(story|background|who is|who's|about him|start(ed)? coding|journey)\b/i,
		answer: () => [
			line("There's a good story for that. Follow me.", "happy", [
				{ kind: "navigate", href: "/story" },
			]),
		],
	},
	{
		test: /\b(projects?|work|built|build|case stud(y|ies)|portfolio|best)\b/i,
		answer: (_match, path) =>
			path === "/work"
				? [line("These are all his projects. Pick one. I'll come along.", "curious")]
				: [line("His projects live over here.", "proud", [{ kind: "navigate", href: "/work" }])],
	},
	{
		test: /\b(links?|github|linkedin|social|online)\b/i,
		answer: () => [
			line("Everywhere he is online, in one place.", "happy", [
				{ kind: "navigate", href: "/links" },
			]),
		],
	},
	{
		test: /\b(hi|hello|hey|yo|howdy)\b/i,
		answer: () => [
			line(
				"Hello. My thinking's asleep, but I can still take you to his work, his story, or his email.",
				"happy",
			),
		],
	},
];

/**
 * The notes have nothing on it. Said only when no brain answered either, so it
 * stays honest without blaming a missing brain, and offers what Wisp can do.
 */
const DEFAULT: FallbackLine[] = [
	line("Hmm, that one's past what I know by heart right now.", "curious"),
	line("Ask me about his work, his story, or how to reach him, and I'll show you.", "happy"),
];

/**
 * The first rule's answer. A rule whose action the CMS switched off answers
 * nothing ("lights off" would promise what can't happen), and no later rule
 * reads that request another way: "play hide and seek" must never hide Wisp.
 */
function firstMatch(
	rules: readonly Rule[],
	question: string,
	path: string,
	allow: ActionAllowance | undefined,
): FallbackLine[] | undefined {
	const blocked = (action: WispAction) => !!allow && !actionAllowed(action, allow);
	for (const rule of rules) {
		const match = question.match(rule.test);
		if (!match) continue;
		const lines = rule.answer(match, path);
		return lines.some((item) => item.actions.some(blocked)) ? undefined : lines;
	}
	return undefined;
}

/**
 * A request to play, scroll, hide, change the theme or accent, or tell a joke,
 * if the question is one (and `allow`, from the CMS, lets Wisp do it).
 */
export function commandAnswer(
	question: string,
	path: string,
	allow?: ActionAllowance,
): FallbackLine[] | undefined {
	return firstMatch(COMMANDS, question, path, allow);
}

/** Answers from the offline notes, doing only what `allow` permits. Always returns at least one line. */
export function fallbackAnswer(
	question: string,
	path: string,
	allow?: ActionAllowance,
): FallbackLine[] {
	return (
		firstMatch(COMMANDS, question, path, allow) ??
		firstMatch(TOPICS, question, path, allow) ??
		DEFAULT
	);
}
