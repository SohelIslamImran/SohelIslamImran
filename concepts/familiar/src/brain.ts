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

function closest(text: string): Memory | undefined {
	const ws = words(text).filter((w) => w.length > 3);
	let best: Memory | undefined;
	let score = 0;
	for (const m of MEMORIES) {
		const hay = normalize([m.title, ...m.lines, ...m.tags, ...m.words].join(" "));
		let s = 0;
		for (const w of ws) if (hay.includes(w.slice(0, Math.max(4, w.length - 2)))) s += 1;
		s += m.weight * 0.05;
		if (s > score) {
			score = s;
			best = m;
		}
	}
	return score >= 1 ? best : undefined;
}

const memory = (id: string) => MEMORIES.find((m) => m.id === id);

function reply(m: Memory): Reply {
	return { lines: m.lines, face: m.face, memory: m };
}

type Rule = { test: RegExp; reply: () => Reply };

const STACK_LINES = [
	"TypeScript, React and PostgreSQL with Redis, on AWS with Terraform and Docker, shipped through GitHub Actions and tested with Playwright and API-contract tests.",
	"React Native and Expo for apps on both stores. Kotlin and Swift where the platforms differ, and SwiftUI for Apple-only apps.",
];

const tech = (t: string) =>
	normalize(t)
		.replaceAll(/[^\p{L}\p{N}]+/gu, " ")
		.trim();

const KNOWN = new Map<string, string>([
	...CONTENT.capabilities.flatMap((c) =>
		c.tools.map((t) => [tech(t), `It's on his résumé, under \u201c${c.title}\u201d.`] as const),
	),
	...CONTENT.experience
		.slice()
		.reverse()
		.flatMap((e) =>
			(e.technologies ?? []).map(
				(t) => [tech(t), `He used it as ${e.role} at ${e.company}.`] as const,
			),
		),
]);

const UNKNOWN =
	/\b(kubernetes|k8s|graphql|python|django|flask|next\.?\s?js|nextjs|vue|angular|svelte|java|golang|rust|php|laravel|ruby|rails|c#|\.net|dotnet|mongo\w*|mysql|kafka|spark|azure|gcp|google cloud|flutter|dart|unity|blockchain|web3|solidity)\b/u;

const ask =
	/\b(know|knows|use|uses|used|work with|worked with|experience with|familiar with|any|can he|does he)\b/u;

const HOME: Record<string, string> = {
	sdm: "native",
	gphotos: "native",
	ghosttime: "experiments",
	tailsync: "experiments",
	"android-mac-display": "experiments",
	"expo-import-cost": "experiments",
};

const BUILT =
	/\b(built|build|made|make|projects?|apps?|shipped|written|wrote)\b.*\b(with|in|using|on)\b/u;

function builtWith(text: string): Reply | undefined {
	if (!BUILT.test(text)) return undefined;
	const flat = ` ${text.replaceAll(/[^\p{L}\p{N}]+/gu, " ")} `;
	const tags = [...new Set(CONTENT.projects.flatMap((p) => p.tags))]
		.map((t) => [t, tech(t)] as const)
		.filter(([, t]) => t.length > 1 && flat.includes(` ${t} `))
		.sort((a, b) => b[1].length - a[1].length);
	const tag = tags[0]?.[0];
	if (!tag) return undefined;
	const made = CONTENT.projects.filter((p) => p.id !== "rizq" && p.tags.includes(tag));
	if (!made.length) return undefined;
	const names = made.map((p) => p.title);
	const list =
		names.length > 1 ? `${names.slice(0, -1).join(", ")} and ${names.at(-1)}` : (names[0] ?? "");
	return {
		lines: [`With ${tag}: ${list}.`, "Ask about any of them and I'll fetch it."],
		face: "proud",
		ideas: [
			...new Set(
				made
					.map((p) =>
						p.id === "portfolio" ? "Tell me about this site" : memory(HOME[p.id] ?? p.id)?.title,
					)
					.filter((t): t is string => !!t),
			),
		].slice(0, 3),
	};
}

function skill(text: string): Reply | undefined {
	const built = builtWith(text);
	if (built) return built;
	const unknown = UNKNOWN.exec(text)?.[1];
	if (unknown && ask.test(text)) {
		return {
			lines: [
				`${unknown === "system design" ? "System design" : unknown.charAt(0).toUpperCase() + unknown.slice(1)} isn't in anything he's published, so I won't say yes.`,
				"What is on record: TypeScript, React, PostgreSQL, AWS and Terraform, React Native and Expo.",
			],
			face: "thinking",
			ideas: [IDEAS.stack, IDEAS.reach],
		};
	}
	if (!ask.test(text)) return undefined;
	const flat = ` ${text.replaceAll(/[^\p{L}\p{N}]+/gu, " ")} `;
	for (const [tool, where] of KNOWN) {
		if (tool.length < 3 || ["sql", "rbac"].includes(tool)) continue;
		if (flat.includes(` ${tool} `)) {
			return {
				lines: [`Yes. ${where}`, STACK_LINES[0]!],
				face: "proud",
				ideas: [IDEAS.best, IDEAS.resume],
			};
		}
	}
	return undefined;
}

const GENERIC = new Set([
	"stack",
	"full",
	"tech",
	"tools",
	"testing",
	"tests",
	"mobile",
	"app",
	"apps",
	"work",
]);

const capability = (id: string) => CONTENT.capabilities.find((c) => c.id === id);

const RULES: Rule[] = [
	{
		test: /\b(weakness\w*|weak spots?|shortcomings?|flaws?|improve on|areas? (to|for) (improve|growth))\b/u,
		reply: () => ({
			lines: [
				"He hasn't published one, and I won't invent one for him.",
				`That's a good one to ask him: ${EMAIL}. The résumé shows what he's strongest at.`,
			],
			face: "shy",
			action: { kind: "contact" },
			ideas: [IDEAS.resume],
		}),
	},
	{
		test: /\b(system design|architect\w*|scal(e|ing|ability|able)|distributed|design (a |the )?systems?)\b/u,
		reply: () => ({
			lines: [
				"Nothing he's published is labelled system design. What is on record is design work across a whole product.",
				"Company sign-in tied to roles, each company's data kept apart and checked on the server, schemas designed around how the business works, and infrastructure as code with a rollback path.",
			],
			face: "thinking",
			ideas: ["Security at every layer", IDEAS.resume],
		}),
	},
	{
		test: /\b(bugs?|debug\w*|crash\w*|incidents?|outages?|fire ?fight\w*)\b/u,
		reply: () => {
			const m = memory("native");
			return m
				? {
						lines: [
							"The one he tells: iOS can suspend an app at any moment, so his download manager writes crash-safe journals and resumes from the last saved byte.",
							"At Kuno the harder bugs are the quiet ones: a hidden button means nothing if the API still accepts the request.",
						],
						face: "thinking",
						ideas: ["Apps for iPhone and Mac", "Security at every layer", IDEAS.resume],
					}
				: {
						lines: ["Crash-safe downloads, and permissions checked on the server."],
						face: "thinking",
					};
		},
	},
	{
		test: /\b(interview|schedule|book (a )?(call|meeting|chat)|set up a call|hop on a call|meet him)\b/u,
		reply: () => ({
			lines: [`Email ${EMAIL} with a time or a link. He reads it himself.`],
			face: "happy",
			action: { kind: "contact" },
		}),
	},
	{
		test: /\b(leaving|why (is he |would he )?(leave|looking|move)|next role|looking for|ideal (role|job|team)|what kind of (role|team|company))\b/u,
		reply: () => ({
			lines: [
				"He's most useful where a product has to be trusted: B2B platforms that hold customer data, iOS and Android apps, and software that needs care long after launch.",
				"If you're hiring, he'd like to hear what the team will own and where it's stuck.",
				`Anything about why he'd move is his to say: ${EMAIL}.`,
			],
			face: "thinking",
			action: { kind: "contact" },
		}),
	},
	{
		test: /\b(test\w*|quality|code review\w*|reviews? code|ci ?\/? ?cd|ci|deploy\w*|releases?|rollbacks?|devops)\b/u,
		reply: () => ({
			lines: [
				`${capability("delivery")?.title ?? "Releases you can undo"}. He helps set up automated checks, infrastructure as code and a rollback path, so releasing is routine and a mistake doesn't have to stay live.`,
				`At Kuno that means API-contract and end-to-end tests with Playwright, CI checks, and reviewing AI agents' code like his own.`,
			],
			face: "thinking",
			ideas: [IDEAS.stack, IDEAS.resume],
		}),
	},
	{
		test: /\b(databases?|sql|postgres\w*|schema|migrations?|redis|data model\w*)\b/u,
		reply: () => ({
			lines: [
				"PostgreSQL and Redis. He designs schemas around how the business works, reviews each migration for its effect on live data, and adds caching or background jobs where a feature needs them.",
			],
			face: "thinking",
			ideas: ["Security at every layer", IDEAS.resume],
		}),
	},
	{
		test: /\b(front ?end|back ?end|full ?stack|apis?|server side|ui)\b.*\?|^(does|can|is) he (do |write |build )?(front ?end|back ?end|full ?stack)/u,
		reply: () => ({
			lines: [
				"Both ends. He builds a feature's screen, API, data change and tests together, so it can be reviewed in one place.",
				STACK_LINES[0]!,
			],
			face: "proud",
			ideas: [IDEAS.best, IDEAS.resume],
		}),
	},
	{
		test: /\b(communicat\w*|soft skills|english|explain\w*|teamwork|team player|collaborat\w*)\b/u,
		reply: () => ({
			lines: [
				"He learned to explain fixes in plain words answering other learners, and still answers strangers on Stack Overflow.",
				CONTENT.testimonials[0]
					? `His client at Tilleli put it this way: \u201c${CONTENT.testimonials[0].quote}\u201d`
					: "",
			].filter(Boolean),
			face: "proud",
			ideas: [IDEAS.best, IDEAS.resume],
		}),
	},
	{
		test: /\b(industr\w*|domains?|sectors?|startups?|kinds? of (companies|products))\b/u,
		reply: () => ({
			lines: [
				"B2B learning at Kuno, where each company's data stays its own. Events and ticketing at Tilleli, a US startup. Plus his own apps and open source.",
			],
			face: "neutral",
			ideas: ["What's Kuno?", "Tell me about Tilleli"],
		}),
	},
	{
		test: /\b(open to (new )?(roles?|work|offers|opportunit\w*)|looking for (a )?(job|role|work)|is he available|available for|full ?time|part ?time|freelanc\w*|contract work)\b/u,
		reply: () => ({
			lines: [
				`Yes: ${CONTENT.identity.availability.toLowerCase()}. Full-time is what he does now, remote from Dhaka.`,
				`Email ${EMAIL}, or take the one-page version.`,
			],
			face: "happy",
			action: { kind: "contact" },
			ideas: [IDEAS.resume],
		}),
	},
	{
		test: /\b(proof|impact|results?|numbers|metrics|achievements?|accomplishments?|track record|evidence)\b/u,
		reply: () => ({
			lines: [
				CONTENT.hero.metrics
					.filter((m) => /^\d/u.test(m.value))
					.map((m) => `${m.value} ${m.label.replace("·", "as of").replace("my ", "his ")}`)
					.join(". ")
					.concat("."),
				CONTENT.testimonials[0]
					? `And his client at ${CONTENT.testimonials[0].role.split(",").at(-1)?.trim() ?? "Tilleli"}: \u201c${CONTENT.testimonials[0].quote}\u201d`
					: "",
			].filter(Boolean),
			face: "proud",
			ideas: [IDEAS.best, IDEAS.resume],
		}),
	},
	{
		test: /\b(github|repos?|repositor\w*|source code|his code|see (his )?code|open source)\b/u,
		reply: () => ({
			lines: [
				"github.com/SohelIslamImran. Start with expo-in-app-updates, then SDM.",
				"Kuno's code is private, so that work lives in the memories instead.",
			],
			face: "happy",
			memory: memory("expo-in-app-updates"),
			ideas: ["Tell me about SDM", IDEAS.best],
		}),
	},
	{
		test: /\b(compan(y|ies)|employers|worked for|where has he worked|previous (jobs?|roles?)|work history|career)\b/u,
		reply: () => ({
			lines: [
				"Three: Kuno since 2023, now as lead engineer. Tilleli, a US events startup, 2021 to January 2024. And a short paid frontend role at Bugfixers in 2021.",
			],
			face: "proud",
			ideas: ["What's Kuno?", "Tell me about Tilleli", IDEAS.resume],
		}),
	},
	{
		test: /\b(degree|universit\w*|college|education|educated|studied|study|graduat\w*|cs degree|self taught|bootcamp|certific\w*)\b/u,
		reply: () => ({
			lines: [
				"He taught himself, starting on a phone in 2020. Programming Hero's web course, certificate in April 2021, then real work that summer.",
				`Anything formal beyond that is his to tell: ${EMAIL}.`,
			],
			face: "thinking",
			ideas: [IDEAS.start, IDEAS.resume],
		}),
	},
	{
		test: /\b(hardest|toughest|difficult|challeng\w*|complex|tricky)\b/u,
		reply: () => {
			const m = memory("security");
			return m
				? reply(m)
				: { lines: ["Keeping one company's records from another."], face: "thinking" };
		},
	},
	{
		test: /\b(us hours|overlap|time ?zones?|hours|eu hours|est|pst|cet)\b/u,
		reply: () => ({
			lines: [
				"UTC+6, in Dhaka. He's worked remotely with teams in other time zones since 2021.",
				`Overlap hours are his to agree: ${EMAIL}.`,
			],
			face: "neutral",
			action: { kind: "contact" },
		}),
	},
	{
		test: /\b(outside work|hobb\w*|free time|for fun|spare time|weekends?)\b/u,
		reply: () => ({
			lines: [
				"He hasn't published much about life outside work, so I'll keep his secrets.",
				"The deepest memories are personal, though: how he started, on a phone, in 2020.",
			],
			face: "shy",
			ideas: [IDEAS.start],
		}),
	},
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
				`And his open-source Expo module had ${CONTENT.hero.metrics.find((m) => m.label.includes("npm"))?.value ?? "tens of thousands of"} npm downloads in one week. Here's the page, if you want the detail.`,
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
		test: /\b(manag\w*|mentor\w*|coach\w*|team ?lead\w*|tech lead|leadership|lead(s|ing)? (a |the )?(team|people|engineers|developers)|led (a |the )?(team|people|engineers|developers|projects?)|(has|did) he (ever )?le(a)?d|team size|how big (was|is) (his|the) team|direct reports|reports to him|people manager|run (a |the )?team)\b/u,
		reply: () => ({
			lines: [
				"At Kuno he leads full-stack work and helps set how the team builds, tests and ships: CI checks, contract and end-to-end tests, guidance for AI agents.",
				"At Tilleli he went from intern to running the app and both store releases.",
				`Whether that includes managing people is his to answer: ${EMAIL}.`,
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
				"Five years in: unpaid intern, then responsible for a client's app, then Kuno's mobile app and the platform behind it, now leading full-stack work there.",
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
				`${CONTENT.identity.role} since March 2026, building software in production since 2021.`,
				"At Kuno he owns features from the screen to the database, built company sign-in and per-company permissions, and helps set how the team tests and ships.",
				"Before that, he took a client's app from internship to both app stores.",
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
		test: /\b(tour|show me around|guide|best work|highlights|best|impressive|proud\w*)\b/u,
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
	if (/\bkuno\b/u.test(text) && !/\b(leav\w*|why|quit)\b/u.test(text)) {
		const m = memory(/\b(mobile|app)\b/u.test(text) ? "kuno-mobile" : "kuno");
		if (m) return reply(m);
	}
	const known = skill(text);
	if (known) return known;
	const direct = bestMemory(text, seen);
	for (const rule of RULES) {
		if (!rule.test.test(text)) continue;
		if (direct && TOOLISH.test(text) && rule.test.source.includes("stack")) {
			const specific = direct.words.some(
				(w) => w.length > 3 && !GENERIC.has(w) && new RegExp(`\\b${w}\\b`, "u").test(text),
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

	const loose = closest(text);
	if (loose) {
		return {
			lines: [
				"I don't have that exactly. The nearest memory I keep is this one.",
				(loose.lines[0] ?? "").startsWith(loose.title)
					? (loose.lines[0] ?? "")
					: `${loose.title}: ${loose.lines[0] ?? ""}`,
				"The résumé has the rest, or ask him directly.",
			],
			face: "thinking",
			ideas: [`Tell me about ${loose.title}`, IDEAS.resume, IDEAS.reach],
		};
	}

	return {
		lines: [
			"I don't keep that one, and I'd rather not guess.",
			`Everything he's published is on the résumé, and he answers ${EMAIL} himself.`,
		],
		face: "thinking",
		ideas: [IDEAS.resume, IDEAS.what, IDEAS.best],
	};
}

export const TOUR = ["kuno", "expo-in-app-updates", "tilleli"] as const;
