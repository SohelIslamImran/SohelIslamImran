import { refusalFor } from "./persona";
import {
	ACCENTS,
	actionAllowed,
	type ActionAllowance,
	type WispAccent,
	type WispAction,
	type WispMood,
} from "./protocol";

export interface FallbackLine {
	text: string;
	mood: WispMood;
	actions: WispAction[];
}

interface Rule {
	test: RegExp;
	answer: (match: RegExpMatchArray, path: string) => FallbackLine[];
	command?: boolean;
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

const COMMANDS: Rule[] = [
	{
		test: /\b(hide[\s-]+and[\s-]+(go[\s-]+)?seek|play hide|play a game|let'?s play)\b/i,
		command: true,
		answer: () => [line("Count to ten. No peeking.", "curious", [{ kind: "play", game: "hide" }])],
	},
	{
		test: /\b(?:scroll (down|up)|(?:back|go|scroll|jump|take me) to the (top|bottom)|back to top|(top|bottom) of the page)\b/i,
		command: true,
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
		test: /^\s*(?:(?:hey|hi|okay|ok|wisp)[,:\s]+)*(?:(?:please|can you|could you|would you|will you)\s+)?(?:bye|goodbye|see you|hide(?: yourself)?|go (?:away|hide)|close(?: yourself)?)(?:\s+please)?\s*[?.!]*$/i,
		command: true,
		answer: () => [
			line("Right. Back to being a full stop. Tap me when you need me.", "happy", [
				{ kind: "hide" },
			]),
		],
	},
	{
		test: /\b(dark|light)\s*(mode|theme)?\b/i,
		command: true,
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
		command: true,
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

const PRIVACY: Rule = {
	test: /\b(?:my|our) (?:data|voice|words|audio|microphone|mic|conversations?|privacy|questions?)\b|\b(?:do|are|can|will|did) you (?:always |still |secretly )?(?:record(?:ing)?|stor(?:e|ing)|sav(?:e|ing)|listen(?:ing)?|track(?:ing)?|spy(?:ing)?)\b/i,
	answer: () => [
		line("I keep no recording.", "neutral"),
		line("A speech service may turn your words into text for this site.", "neutral"),
		line("My rim lights up when the microphone is on.", "curious"),
	],
};

const SOCIAL: Rule[] = [
	PRIVACY,
	{
		test: /\b(?:who are you|what(?:'s| is) your name|what(?:'s| is) wisp|what are you|are you (?:an? )?(?:ai|bot|assistant)|are you (?:real|alive))\b/i,
		answer: () => [
			line("I'm Wisp. Yes, I'm an AI. I'm also the full stop that rolled away.", "curious"),
			line(
				"I know this portfolio and the notes it shares. The wider ocean is outside my pool.",
				"neutral",
			),
		],
	},
	{
		test: /\b(?:what do you know|what can you do|how do you work|how can you help|what(?:'s| is) your (?:job|purpose)|can you help)\b/i,
		answer: () => [
			line(
				"I know this portfolio and the notes it shares. Ask about his work, story, or how to reach him.",
				"happy",
			),
			line("Draw a loop near me and I can hum its shape back.", "curious"),
		],
	},
	{
		test: /\b(?:how are you|how're you|are you okay|what are you feeling|do you have feelings|are you happy|are you sad)\b/i,
		answer: () => [
			line("A little buoyant. I am curious and faintly damp.", "happy"),
			line("I found a very comfortable comma this morning.", "curious"),
		],
	},
	{
		test: /\b(?:do you have (?:a tail|fins|arms|legs)|what are you made of|are you made of water)\b/i,
		answer: () => [
			line("Just a drop of water with a face.", "proud"),
			line("And a questionable amount of glow.", "curious"),
		],
	},
	{
		test: /\b(?:can|could|will|do) you\b.*\b(?:hum|sing)\b|\b(?:hum|sing)\b.*\b(?:wisp|shape|loop)\b/i,
		answer: () => [
			line("A little hum, yes. I keep it watery and brief.", "happy"),
			line("Give me a loop in the light and I will hum its shape back.", "curious"),
		],
	},
	{
		test: /\b(?:can|could|will|do) you\b.*\b(?:trace|follow|draw|copy|scribble|loop|circle|shape)\b|\b(?:trace|follow|draw|copy)\b.*\b(?:loop|circle|scribble|shape)\b/i,
		answer: () => [
			line("Draw a loop near me, then pause. I'll trace it in light.", "curious"),
			line("With sound on, I'll hum it too.", "happy"),
		],
	},
	{
		test: /\b(?:thank(?:s| you)|nice to meet you|good job)\b/i,
		answer: () => [line("A small thank-you bubble. I caught it.", "happy")],
	},
	{
		test: /\b(?:cute|adorable|lovely|beautiful|love you)\b/i,
		answer: () => [line("Pretend you didn't see me turn pink.", "shy")],
	},
];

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
		test: /\br[eé]sum[eé](?![a-z])|\b(?:cv|experience|skills?|stack)\b/i,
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
			line("Hello. I’m Wisp. Ask me about his work, his story or how to reach him.", "happy"),
		],
	},
];

const DEFAULT: FallbackLine[] = [
	line("That one is outside my little pool.", "curious"),
	line(
		"I know this portfolio and the notes it shares. Ask about his work, his story, or how to reach him.",
		"neutral",
	),
];

function commandIntent(question: string): boolean {
	const value = question
		.trim()
		.replace(/\s+/g, " ")
		.replace(/[?.!]+$/, "");
	if (!value) return false;
	if (
		/\b(?:and|but|because|if|when|while|then|after|before|unless|without)\b/i.test(value) &&
		!/\bhide[\s-]+and[\s-]+(?:go[\s-]+)?seek\b/i.test(value)
	)
		return false;
	const addressed = value.replace(/^(?:(?:hey|hi|okay|ok|wisp)[,:\s]+)+/i, "");
	if (
		/^(?:what|why|when|where|which|who|whom|how|does|did|is|are|was|were|do|should)\b/i.test(
			addressed,
		)
	) {
		return false;
	}
	const request = addressed.replace(
		/^(?:(?:please|(?:can|could|would|will|shall) (?:you|we)|i(?: want|'d like|’d like| would like| prefer| need)(?: to)?|the|a)[,:\s]+)+/i,
		"",
	);
	return /^(?:scroll|(?:back|go|jump|take me)\s+to|switch|turn|make|change|set|use|paint|play|enable|activate|try|give me|put (?:it|this|the (?:page|site)) in|go (?:dark|light)|let'?s|hide|go hide|bye|goodbye|see you|close|dark|light|top|bottom)\b/i.test(
		request,
	);
}

function firstMatch(
	rules: readonly Rule[],
	question: string,
	path: string,
	allow: ActionAllowance | undefined,
): FallbackLine[] | undefined {
	const blocked = (action: WispAction) => !!allow && !actionAllowed(action, allow);
	for (const rule of rules) {
		if (rule.command && !commandIntent(question)) continue;
		const match = question.match(rule.test);
		if (!match) continue;
		const lines = rule.answer(match, path);
		const action = lines.flatMap((item) => item.actions).find(blocked);
		if (!action) return lines;
		if (action.kind === "perch" && action.target === "contact-email")
			return [line("You can reach him by email in the contact section.", "happy")];
		if (action.kind === "navigate") {
			const page = { "/work": "Work", "/links": "Links", "/story": "Story", "/resume": "Résumé" }[
				action.href
			];
			if (page) return [line(`You'll find that on the ${page} page.`, "happy")];
		}
		return [line(refusalFor(action), "shy")];
	}
	return undefined;
}

export function commandAnswer(
	question: string,
	path: string,
	allow?: ActionAllowance,
): FallbackLine[] | undefined {
	return firstMatch(COMMANDS, question, path, allow);
}

export function privacyAnswer(question: string): FallbackLine[] | undefined {
	return firstMatch([PRIVACY], question, "/", undefined);
}

export function fallbackAnswer(
	question: string,
	path: string,
	allow?: ActionAllowance,
): FallbackLine[] {
	return (
		firstMatch(COMMANDS, question, path, allow) ??
		firstMatch(SOCIAL, question, path, allow) ??
		firstMatch(TOPICS, question, path, allow) ??
		DEFAULT
	);
}
