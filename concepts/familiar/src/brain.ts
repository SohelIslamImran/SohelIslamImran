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
	"a an the is are was were be to of and or in on at for with about me tell what whats what's how his he him does do did can could would you your i i'm im it this that show give any some more please hey wisp sohel's".split(
		" ",
	),
);

const JOKES = [
	"I'm a full stop. I don't write scripts, I end them.",
	"Why did the developer go broke? He used up all his cache. Sohel uses Redis for that now.",
	"There are two hard things in computing. I'm one of them, apparently.",
	"I asked for a raise. They gave me a higher z-index.",
];

export const OPENING_IDEAS = [
	"What does he do?",
	"Show me his best work",
	"How did he start?",
	"Résumé, please",
];

function words(text: string): string[] {
	return text
		.toLowerCase()
		.replaceAll(/[^\p{L}\p{N}\s-]/gu, " ")
		.split(/[\s-]+/u)
		.filter((w) => w && !STOP.has(w));
}

function has(text: string, pattern: RegExp) {
	return pattern.test(text.toLowerCase());
}

function pick<T>(list: readonly T[]): T {
	return list[Math.floor(Math.random() * list.length)]!;
}

function bestMemory(text: string, seen: ReadonlySet<string>): Memory | undefined {
	const ws = words(text);
	if (!ws.length) return undefined;
	let best: Memory | undefined;
	let score = 0;
	for (const m of MEMORIES) {
		const titleWords = new Set(words(m.title));
		const keys = new Set(m.words);
		let s = 0;
		for (const w of ws) {
			if (keys.has(w)) s += 2;
			else if (titleWords.has(w)) s += 2.5;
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

export function think(input: string, seen: ReadonlySet<string>, name?: string): Reply {
	const text = input.trim();
	const lower = text.toLowerCase();
	if (!text) return { lines: ["Go on. I'm listening."], face: "curious" };

	const named = /\b(?:my name is|i am|i'm|im|call me)\s+([\p{L}][\p{L}'-]{1,24})\b/iu.exec(text);
	if (named && !/\b(hiring|recruit|looking|from|a|an|the|just)\b/iu.test(named[1] ?? "")) {
		const n = named[1]!.charAt(0).toUpperCase() + named[1]!.slice(1);
		return {
			lines: [`${n}. I'll remember that. Only on this device, though. I'm discreet.`],
			face: "happy",
			action: { kind: "name", name: n },
			ideas: ["What does he do?", "How did he start?"],
		};
	}

	if (
		has(
			lower,
			/\b(r[eé]sum[eé]|cv|hire|hiring|recruit|recruiter|tl;?dr|short version|in short|summary|overview)\b/u,
		)
	) {
		return {
			lines: ["Straight to it, then. Here's all of him on one page."],
			face: "proud",
			action: { kind: "resume" },
		};
	}
	if (
		has(
			lower,
			/\b(contact|email|e-mail|reach|get in touch|talk to (him|sohel)|message him|linkedin)\b/u,
		)
	) {
		return {
			lines: [CONTENT.contact.title, `Write to ${EMAIL}. He reads it himself.`],
			face: "happy",
			action: { kind: "contact" },
		};
	}
	if (has(lower, /\b(are you|r u)\b.*\b(ai|a bot|bot|real|human|alive|chatgpt|llm|model)\b/u)) {
		return {
			lines: [
				"Yes, an AI of sorts. A small one.",
				"I answer from what Sohel has published, matched right here on your device. No server, no bill.",
			],
			face: "shy",
		};
	}
	if (has(lower, /\b(who|what) are you\b|\byour name\b/u)) {
		return {
			lines: [
				"I'm Wisp. I used to be the full stop at the end of his headline.",
				"Now I keep his memories. Ask, or tap a light, and I'll go and get one.",
			],
			face: "happy",
			ideas: OPENING_IDEAS,
		};
	}
	if (has(lower, /^(hi|hello|hey|yo|salam|assalamu|good (morning|evening|afternoon))\b/u)) {
		return {
			lines: [name ? `Hello again, ${name}.` : "Hello. Nice of you to drop in. Literally."],
			face: "happy",
			ideas: OPENING_IDEAS,
		};
	}
	if (has(lower, /\b(thanks|thank you|thx|cheers)\b/u)) {
		return { lines: [pick(["Anytime.", "That's what I'm for.", "Glad to."])], face: "shy" };
	}
	if (has(lower, /\b(joke|funny|laugh)\b/u)) {
		return { lines: [pick(JOKES)], face: "laugh" };
	}
	if (has(lower, /\b(bye|goodbye|see you|later)\b/u)) {
		return {
			lines: ["Right. Back to being a full stop."],
			face: "sleepy",
			action: { kind: "goodbye" },
		};
	}
	if (has(lower, /\b(hide|seek|hide and seek)\b/u)) {
		return { lines: ["Count to ten. No peeking."], face: "laugh", action: { kind: "hide" } };
	}
	if (has(lower, /\b(sleep|nap|good ?night|rest)\b/u)) {
		return { lines: ["Just resting my eyes."], face: "sleepy", action: { kind: "sleep" } };
	}
	if (has(lower, /\b(be quiet|quiet|mute|silence|stop talking|shh)\b/u)) {
		return { lines: ["Words only, then."], face: "shy", action: { kind: "voice", on: false } };
	}
	if (has(lower, /\b(speak|out loud|aloud|voice|talk to me|say it)\b/u)) {
		return {
			lines: ["Out loud it is. My voice is your browser's, so be kind."],
			face: "happy",
			action: { kind: "voice", on: true },
		};
	}
	if (has(lower, /\b(tour|show me around|guide|everything|best work|highlights|best)\b/u)) {
		return {
			lines: ["The short tour. Three memories, the ones he'd pick. Follow me."],
			face: "excited",
			action: { kind: "tour" },
		};
	}
	if (
		has(lower, /\b(surface|top|up|now|present)\b/u) &&
		has(lower, /\b(go|swim|back|take|to)\b/u)
	) {
		return { lines: ["Up we go."], face: "happy", action: { kind: "dive", layer: "now" } };
	}
	if (
		has(lower, /\b(bottom|seabed|deep|deepest|beginning|start)\b/u) &&
		has(lower, /\b(go|swim|dive|take|to)\b/u)
	) {
		return {
			lines: ["Hold your breath."],
			face: "curious",
			action: { kind: "dive", layer: "2020" },
		};
	}
	const year = /\b(20(2[0-6]))\b/u.exec(lower)?.[1] as Layer | undefined;
	if (year && STRATA.some((s) => s.layer === year) && !bestMemory(text.replace(year, ""), seen)) {
		const stratum = STRATA.find((s) => s.layer === year)!;
		return {
			lines: [`${year}. ${stratum.caption}`],
			face: "curious",
			action: { kind: "dive", layer: year },
		};
	}
	if (has(lower, /\b(skills?|stack|tech|technolog|languages?|tools?|good at|strengths?)\b/u)) {
		const caps = CONTENT.capabilities.map((c) => c.title.toLowerCase());
		return {
			lines: [
				"What he's good at, in his words:",
				`${caps.slice(0, 3).join(". ")}.`,
				`${caps.slice(3).join(". ")}.`,
				"TypeScript, React, PostgreSQL and AWS by day. React Native, Kotlin and Swift for the apps.",
			],
			face: "proud",
			ideas: ["Security at every layer", "His open source", "Résumé, please"],
		};
	}
	if (has(lower, /\b(where|location|based|live|timezone|time zone|remote)\b/u)) {
		return {
			lines: [
				`${CONTENT.identity.location}. UTC+6.`,
				"He's worked remotely since 2021, with teams in New Jersey and beyond. He writes things down.",
			],
			face: "neutral",
		};
	}
	if (
		has(lower, /\b(available|availability|open to|looking for|job|role|opportunit)\b/u) &&
		!bestMemory(text, seen)
	) {
		return {
			lines: [`${CONTENT.identity.availability}.`, CONTENT.contact.intro],
			face: "happy",
			action: { kind: "contact" },
		};
	}
	if (has(lower, /\b(how long|years|experience|since when|senior)\b/u)) {
		return {
			lines: [
				"Production software since 2021. Mobile first, then the whole platform behind it.",
				"Lead Full Stack Engineer since March 2026.",
			],
			face: "proud",
			ideas: ["How did he start?", "What's Kuno?"],
		};
	}
	if (has(lower, /\b(ai|agents?|llm|machine learning|gpt|claude)\b/u)) {
		return {
			lines: [
				"He builds products around AI services, and keeps private details out of their logs.",
				"He also builds with AI coding agents, and reviews their work like his own. He doesn't train models.",
			],
			face: "thinking",
			ideas: ["Tell me about SDM", "What's Kuno?"],
		};
	}

	const memory = bestMemory(text, seen);
	if (memory) return { lines: memory.lines, face: memory.face, memory };

	return {
		lines: [
			pick([
				"That one's not in my memories. I only know what he's published.",
				"Hm. Nothing down here about that.",
				"I'd be making it up, and I don't do that.",
			]),
			"Try his work, how he started, or just ask for the résumé.",
		],
		face: "thinking",
		ideas: ["What does he do?", "Open source", "How did he start?", "How do I reach him?"],
	};
}

export const TOUR = ["kuno", "expo-in-app-updates", "sdm"] as const;
