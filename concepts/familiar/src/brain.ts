import type { CreatureFace } from "../../../src/lib/wisp/creature";
import { CONTENT, EMAIL, MEMORIES, STRATA, type Layer, type Memory } from "./memories";

export type Action =
	| { kind: "resume" }
	| { kind: "contact" }
	| { kind: "dive"; layer: Layer }
	| { kind: "hide" }
	| { kind: "sleep" }
	| { kind: "voice"; on: boolean }
	| { kind: "name"; name: string }
	| { kind: "goodbye" }
	| { kind: "tour" };

export interface Reply {
	lines: string[];
	face: CreatureFace;
	memory?: Memory;
	action?: Action;
	ideas?: string[];
}

const STOP = new Set(
	"a an the is are was were be to of and or in on at for with about me tell what whats how his he him can could would you your i im it this that show give any some more please hey wisp sohel sohels".split(
		" ",
	),
);

const JOKES = [
	"I'm a full stop. I don't write scripts, I end them.",
	"There are two hard things in computing. I'm one of them, apparently.",
	"I asked for a raise. They gave me a higher z-index.",
];

export const IDEAS = {
	what: "What does he do?",
	best: "Show me his best work",
	start: "How did he start?",
	resume: "Résumé, please",
	reach: "How do I reach him?",
	stack: "What's his stack?",
} as const;

export const OPENING_IDEAS = [IDEAS.what, IDEAS.best, IDEAS.start, IDEAS.resume];

const ROLE = `${CONTENT.identity.role} at Kuno`;

export function normalize(text: string): string {
	return text
		.normalize("NFD")
		.replaceAll(/\p{M}/gu, "")
		.toLowerCase()
		.replaceAll(/[’']/gu, "")
		.trim();
}

function words(text: string): string[] {
	return normalize(text)
		.replaceAll(/[^\p{L}\p{N}\s-]/gu, " ")
		.split(/[\s-]+/u)
		.filter((w) => w && !STOP.has(w));
}

function pick<T>(list: readonly T[]): T {
	return list[Math.floor(Math.random() * list.length)]!;
}

const INDEX = MEMORIES.map((m) => ({
	m,
	keys: new Set(m.words),
	title: new Set(words(m.title)),
	tags: new Set(m.tags.flatMap((t) => words(t))),
}));

export function bestMemory(
	text: string,
	seen: ReadonlySet<string> = new Set(),
): Memory | undefined {
	const ws = words(text);
	if (!ws.length) return undefined;
	let best: Memory | undefined;
	let score = 0;
	for (const { m, keys, title, tags } of INDEX) {
		let s = 0;
		for (const w of ws) {
			if (keys.has(w)) s += 3;
			else if (title.has(w)) s += 2;
			else if (tags.has(w)) s += 1.2;
			else if (
				m.words.some((k) => k.length > 4 && w.length > 4 && (k.startsWith(w) || w.startsWith(k)))
			)
				s += 1;
		}
		s += m.weight * 0.1 - (seen.has(m.id) ? 0.05 : 0);
		if (s > score) {
			score = s;
			best = m;
		}
	}
	return score >= 1.9 ? best : undefined;
}

const memory = (id: string) => MEMORIES.find((m) => m.id === id);

function reply(m: Memory): Reply {
	return { lines: m.lines, face: m.face, memory: m };
}

type Rule = { test: RegExp; reply: () => Reply };

const STACK_LINES = [
	"TypeScript, React and PostgreSQL, on AWS with Terraform, tested with Playwright and API-contract tests.",
	"React Native and Expo for apps on both stores. Kotlin and Swift where the platforms differ, and SwiftUI for Apple-only apps.",
];

const RULES: Rule[] = [
	{
		test: /\b(resume|cv|curriculum|tl ?dr|short version|in short|one page)\b/u,
		reply: () => ({
			lines: ["Straight to it, then. All of him on one page."],
			face: "proud",
			action: { kind: "resume" },
		}),
	},
	{
		test: /\bwhy (should|would|hire)|\bwhy him\b|\bconvince\b|\bgood fit\b/u,
		reply: () => ({
			lines: [
				"He follows a feature through every layer: the screen, the API, the data, the permission check, the test and the release.",
				"He's been trusted with more each year: unpaid intern in 2021, responsible for a client's app, lead engineer at Kuno by 2026.",
				"And other teams ship his open-source module. Here's the page, if you want the detail.",
			],
			face: "proud",
			action: { kind: "resume" },
		}),
	},
	{
		test: /\b(hire|hiring|recruit|recruiter|recruiting)\b/u,
		reply: () => ({
			lines: [
				`Good. ${ROLE}, open to new roles, remote from Dhaka.`,
				`Email ${EMAIL}. Here's the one-page version.`,
			],
			face: "happy",
			action: { kind: "resume" },
		}),
	},
	{
		test: /\b(contact|email|e mail|mail|reach|get in touch|talk to (him|sohel)|message him|linkedin)\b/u,
		reply: () => ({
			lines: [`${EMAIL}. He reads it himself.`],
			face: "happy",
			action: { kind: "contact" },
		}),
	},
	{
		test: /\b(salary|rate|rates|pay|compensation|ctc)\b/u,
		reply: () => ({
			lines: ["That's a conversation for him, not me.", `Email ${EMAIL}.`],
			face: "shy",
			action: { kind: "contact" },
		}),
	},
	{
		test: /\b(visa|relocat\w*|sponsor\w*|work permit|citizenship)\b/u,
		reply: () => ({
			lines: [
				"He's worked remotely from Dhaka since 2021, with teams in other time zones. UTC+6.",
				`Visas or relocation are his to answer: ${EMAIL}.`,
			],
			face: "thinking",
			action: { kind: "contact" },
		}),
	},
	{
		test: /\b(notice|start date|when can he start|availability|available|open to work)\b/u,
		reply: () => ({
			lines: [`${CONTENT.identity.availability}. For dates, ask him: ${EMAIL}.`],
			face: "happy",
			action: { kind: "contact" },
		}),
	},
	{
		test: /\b(manage|manager|management|mentor\w*|team lead|leadership|can he lead|does he lead|lead a team)\b/u,
		reply: () => ({
			lines: [
				"At Kuno he leads full-stack work and helps set how the team builds, tests and ships: CI checks, contract and end-to-end tests, guidance for AI agents.",
				"He learned by answering other learners' questions, and still answers strangers' on Stack Overflow.",
				"He hasn't published anything about managing people, so I won't claim it.",
			],
			face: "thinking",
			ideas: [IDEAS.what, IDEAS.resume],
		}),
	},
	{
		test: /\b(are you|r u)\b.*\b(ai|a bot|bot|real|human|alive|chatgpt|llm|model)\b/u,
		reply: () => ({
			lines: [
				"Yes, an AI of sorts. A small one.",
				"I answer from what Sohel has published, matched right here on your device. No server, no bill.",
			],
			face: "shy",
		}),
	},
	{
		test: /\b(who|what) are you\b|\byour name\b/u,
		reply: () => ({
			lines: [
				"I'm Wisp. I used to be the full stop at the end of his headline.",
				"Now I keep his memories. Ask, or tap a light, and I'll go and get one.",
			],
			face: "happy",
			ideas: OPENING_IDEAS,
		}),
	},
	{
		test: /\b(what (does|do) (he|sohel) do|who is (he|sohel)|tell me about (him|sohel)|about (him|sohel)|his (job|role)|what does he work on|summary|overview|introduce)\b/u,
		reply: () => ({
			lines: [
				`${ROLE}. He builds B2B platforms and mobile apps end to end, with security at every layer.`,
				"Five years in: unpaid intern, then responsible for a client's app, then the platform behind Kuno's, then leading it.",
				"Remote from Dhaka since 2021. Open to new roles.",
			],
			face: "proud",
			ideas: [IDEAS.best, IDEAS.stack, IDEAS.resume],
		}),
	},
	{
		test: /\b(where does he work|current (job|company|employer|role)|who does he work for|works? at|employer|company)\b/u,
		reply: () => {
			const kuno = memory("kuno");
			return kuno ? reply(kuno) : { lines: [ROLE], face: "proud" };
		},
	},
	{
		test: /\b(stack|tech|technolog\w*|languages?|tools?|skills?|good at|strengths?|typescript|node|aws|terraform|playwright|testing|tests|ci|devops|infrastructure)\b/u,
		reply: () => ({
			lines: STACK_LINES,
			face: "proud",
			ideas: ["Security at every layer", IDEAS.resume],
		}),
	},
	{
		test: /\b(senior|how long|years|experience|since when)\b/u,
		reply: () => ({
			lines: [
				"Production software since 2021. Mobile first, then the platform behind it.",
				`${CONTENT.identity.role} since March 2026.`,
			],
			face: "proud",
			ideas: [IDEAS.start, "What's Kuno?"],
		}),
	},
	{
		test: /\b(where|location|based|live|lives|timezone|time zone|remote)\b/u,
		reply: () => ({
			lines: [
				`${CONTENT.identity.location}, UTC+6. Remote since 2021, with teams in other time zones.`,
			],
			face: "neutral",
		}),
	},
	{
		test: /\b(ai|agents?|llm|machine learning|gpt|claude)\b/u,
		reply: () => ({
			lines: [
				"He builds AI services into products, and keeps customers' private details out of their logs.",
				"He also builds with AI coding agents and reviews their work like his own. He doesn't train models.",
			],
			face: "thinking",
			ideas: ["Apps for iPhone and Mac", "What's Kuno?"],
		}),
	},
	{
		test: /\b(start|started|begin|began|beginning|story|journey|background)\b/u,
		reply: () => {
			const m = memory("computer");
			return m ? reply(m) : { lines: ["2020, on a phone."], face: "shy" };
		},
	},
	{
		test: /^(hi|hello|hey|yo|salam|assalamu|good (morning|evening|afternoon))\b/u,
		reply: () => ({
			lines: ["Hello. Nice of you to drop in."],
			face: "happy",
			ideas: OPENING_IDEAS,
		}),
	},
	{
		test: /\b(thanks|thank you|thx|cheers)\b/u,
		reply: () => ({ lines: [pick(["Anytime.", "Glad to."])], face: "shy" }),
	},
	{ test: /\b(joke|funny|laugh)\b/u, reply: () => ({ lines: [pick(JOKES)], face: "laugh" }) },
	{
		test: /\b(bye|goodbye|see you)\b/u,
		reply: () => ({
			lines: ["Right. Back to being a full stop."],
			face: "sleepy",
			action: { kind: "goodbye" },
		}),
	},
	{
		test: /\bhide\b|\bseek\b/u,
		reply: () => ({
			lines: ["Count to ten. No peeking."],
			face: "laugh",
			action: { kind: "hide" },
		}),
	},
	{
		test: /\b(sleep|nap|good ?night)\b/u,
		reply: () => ({ lines: ["Just resting my eyes."], face: "sleepy", action: { kind: "sleep" } }),
	},
	{
		test: /\b(be quiet|quiet|mute|silence|stop talking|shh)\b/u,
		reply: () => ({
			lines: ["Words only, then."],
			face: "shy",
			action: { kind: "voice", on: false },
		}),
	},
	{
		test: /\b(speak|out loud|aloud|voice|talk to me|say it)\b/u,
		reply: () => ({
			lines: ["Out loud it is. My voice is your browser's, so be kind."],
			face: "happy",
			action: { kind: "voice", on: true },
		}),
	},
	{
		test: /\b(tour|show me around|guide|best work|highlights|best|impressive|proud)\b/u,
		reply: () => ({
			lines: ["The short tour: three memories, the ones that matter most. Follow me."],
			face: "excited",
			action: { kind: "tour" },
		}),
	},
];

const TOOLISH = /\b(stack|tech|technolog\w*|skills?|tools?|typescript|node|aws|testing|tests)\b/u;

export function think(input: string, seen: ReadonlySet<string> = new Set(), name?: string): Reply {
	const text = normalize(input);
	if (!text) return { lines: ["Go on. I'm listening."], face: "curious" };

	const named = /\b(?:my name is|call me)\s+([\p{L}][\p{L}-]{1,24})/iu.exec(input);
	if (named?.[1]) {
		const n = named[1].charAt(0).toUpperCase() + named[1].slice(1);
		return {
			lines: [`${n}. I'll remember that, on this device only.`],
			face: "happy",
			action: { kind: "name", name: n },
			ideas: [IDEAS.what, IDEAS.start],
		};
	}
	if (/^(hi|hello|hey)\b/u.test(text) && name) {
		return { lines: [`Hello again, ${name}.`], face: "happy", ideas: OPENING_IDEAS };
	}
	if (/\bkuno\b/u.test(text)) {
		const m = memory(/\b(mobile|app)\b/u.test(text) ? "kuno-mobile" : "kuno");
		if (m) return reply(m);
	}
	const direct = bestMemory(text, seen);
	for (const rule of RULES) {
		if (!rule.test.test(text)) continue;
		if (direct && TOOLISH.test(text) && rule.test.source.includes("stack")) {
			const specific = direct.words.some(
				(w) => w.length > 3 && new RegExp(`\\b${w}\\b`, "u").test(text),
			);
			if (specific && direct.id !== "now") return reply(direct);
		}
		return rule.reply();
	}
	if (/\b(surface|top|now|present)\b/u.test(text) && /\b(go|swim|back|take|to)\b/u.test(text)) {
		return { lines: ["Up we go."], face: "happy", action: { kind: "dive", layer: "now" } };
	}
	if (/\b(bottom|seabed|deep|deepest)\b/u.test(text)) {
		return {
			lines: ["Hold your breath."],
			face: "curious",
			action: { kind: "dive", layer: "2020" },
		};
	}
	const year = /\b(20(2[0-6]))\b/u.exec(text)?.[1] as Layer | undefined;
	if (year && STRATA.some((s) => s.layer === year) && !bestMemory(text.replace(year, ""), seen)) {
		const stratum = STRATA.find((s) => s.layer === year);
		return {
			lines: [`${year}. ${stratum?.caption ?? ""}`],
			face: "curious",
			action: { kind: "dive", layer: year },
		};
	}
	if (direct) return reply(direct);

	return {
		lines: [
			pick([
				"That one's not in my memories. I only know what he's published.",
				"Nothing down here about that, and I'd rather not make it up.",
			]),
			"Try his work, how he started, or ask for the résumé.",
		],
		face: "thinking",
		ideas: [IDEAS.what, IDEAS.best, IDEAS.reach, IDEAS.resume],
	};
}

export const TOUR = ["kuno", "expo-in-app-updates", "tilleli"] as const;
