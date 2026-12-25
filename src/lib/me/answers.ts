import type { PortfolioContent, ProjectContent } from "../../types/content";
import type { FallbackLine } from "../wisp/fallback";
import type { WispAction, WispHistoryItem, WispMood } from "../wisp/protocol";
import { learnName, nameWords } from "../wisp/soul";

const line = (text: string, mood: WispMood, ...actions: WispAction[]): FallbackLine => ({
	text: text.replace(/\s+/g, " ").trim(),
	mood,
	actions,
});

const contact: WispAction = { kind: "show", target: "contact-email", path: "/" };
const overview: WispAction = { kind: "show", target: "work", path: "/" };
const experience: WispAction = { kind: "show", target: "experience", path: "/" };
const skills: WispAction = { kind: "show", target: "how-i-work", path: "/" };
const story: WispAction = { kind: "show", target: "background", path: "/" };
const resume: WispAction = { kind: "navigate", href: "/resume" };
const remote: WispAction = { kind: "show", target: "me-remote", path: "/me" };
const praise: WispAction = { kind: "show", target: "me-praise", path: "/me" };
const show = (project: ProjectContent): WispAction => ({
	kind: "show",
	target: `project:${project.slug}`,
	path: "/work",
});

const sentences = (text: string): string[] =>
	text.match(/.+?[.!?](?=\s+[A-Z“"]|\s*$)/gsu)?.map((item) => item.trim()) ?? [text.trim()];

const lowerFirst = (text: string) =>
	/^[A-Z][a-z]/.test(text) ? text[0]!.toLowerCase() + text.slice(1) : text;

const did = (highlight: string) => `I ${lowerFirst(highlight)}`;

const list = (items: readonly string[]) =>
	items.length < 2 ? (items[0] ?? "") : `${items.slice(0, -1).join(", ")} and ${items.at(-1)}`;

const spoken = (text: string) =>
	text
		.toLowerCase()
		.replace(/['’]/g, "")
		.replace(/[^\p{L}\p{N}+#]+/gu, " ")
		.trim();

const ALIASES: Record<string, readonly string[]> = {
	"expo-in-app-updates": ["in app updates", "expo module", "expo package", "npm package"],
	portfolio: ["this site", "this website", "your site", "your website", "wisp"],
	gphotos: ["g photos", "google photos", "photo backup"],
	sdm: ["download manager"],
	rizq: ["zakat", "finance app"],
	ghosttime: ["ghost time", "ghost"],
	tilleli: ["tileli", "ticket app", "events app"],
	kuno: ["cuno", "kuno ai"],
};

export function projectIn(content: PortfolioContent, text: string): ProjectContent | undefined {
	const said = ` ${spoken(text)} `;
	return content.projects.find((project) =>
		[project.title, project.slug, ...(ALIASES[project.slug] ?? [])].some((name) =>
			said.includes(` ${spoken(name)} `),
		),
	);
}

function lastProject(content: PortfolioContent, history: readonly WispHistoryItem[]) {
	for (const item of [...history].reverse()) {
		const found = projectIn(content, item.text);
		if (found) return found;
	}
	return undefined;
}

function aboutProject(
	project: ProjectContent,
	question: string,
	history: readonly WispHistoryItem[],
): FallbackLine[] {
	const said = history.filter((item) => item.role === "wisp").map((item) => item.text);
	const fresh = (text: string) => !said.some((item) => item.includes(text.slice(0, 48)));
	const highlights = project.highlights.map(did).filter(fresh);
	if (/\b(tech|stack|built with|language|tools?|written in|made with)\b/i.test(question))
		return [
			line(`${project.title} is ${list(project.tags.slice(0, 5))}.`, "neutral", show(project)),
		];
	const secure = highlights.find((item) =>
		/permission|encrypt|secur|sign-on|access|token|private/i.test(item),
	);
	if (secure && /\b(secur\w*|safe\w*|priva\w*|permission\w*)\b/i.test(question))
		return [line(secure, "proud", show(project))];
	if (project.metrics?.length && /\b(star|download|popular|many|number|user)\w*/i.test(question))
		return project.metrics
			.slice(0, 2)
			.map((metric, index) =>
				line(
					`${metric.value} ${metric.label.replace(" · ", ", ")}.`,
					"proud",
					...(index ? [] : [show(project)]),
				),
			);
	const description = sentences(project.description).filter(fresh);
	const summary = `${project.title}. ${project.summary}`;
	if (fresh(summary)) {
		return [
			line(summary, "happy", show(project)),
			...(description[0] ? [line(description[0], "neutral")] : []),
		];
	}
	const more = [...highlights, ...description].slice(0, 2);
	if (!more.length)
		return [line(`That's most of what I've written down about ${project.title}.`, "shy", contact)];
	return more.map((text, index) =>
		line(text, index ? "neutral" : "curious", ...(index ? [] : [show(project)])),
	);
}

interface Topic {
	test: RegExp;
	takes?: readonly string[];
	answer: (content: PortfolioContent, question: string) => FallbackLine[];
}

const byEmail = "Email me, and I'll answer you myself.";

const EARLY: Topic[] = [
	{
		test: /\b(why (?:should|would|do) (?:i|we|you|someone|anyone)|why you|what makes you)\b/i,
		takes: ["why-me"],
		answer: () => [
			line(
				"I'm most useful where a product has to be trusted: customer data, mobile apps, things that need care long after launch.",
				"proud",
			),
			line(
				"Tell me what you're building, and I'll tell you if I'm the right person.",
				"happy",
				contact,
			),
		],
	},
	{
		test: /\b(are you|is this|am i talking to|you'?re)\b.*\b(real|human|ai|a\.i\.|bot|robot|recording|person|him|chatgpt|claude|fake|alive)\b/i,
		takes: ["real"],
		answer: () => [
			line("If you see me talking, that's real video of me.", "happy"),
			line(
				"Anything in writing comes from an AI, based on what I've published. My email reaches me directly.",
				"neutral",
				contact,
			),
		],
	},
	{
		test: /\b(how old|your age|married|girlfriend|boyfriend|wife|husband|single|kids|children|family|religio\w*|politic\w*|vote|home address|phone number|whatsapp)\b/i,
		takes: ["private"],
		answer: () => [line("I keep that one to myself, if that's okay.", "shy")],
	},
	{
		test: /\b(salary|rates?|charge|cost|price|pricing|budget|how much|pay|compensation|expensive)\b/i,
		takes: ["money"],
		answer: () => [
			line("Money depends on the work, so I'd rather talk about it properly.", "neutral"),
			line("Tell me what you have in mind by email.", "happy", contact),
		],
	},
	{
		test: /\b(hire|hiring|available|availability|open to|looking for (?:a )?(?:job|work|role)|freelance|join (?:us|our|my)|work (?:with|for) (?:me|us)|notice period|job offer|opportunit\w*)\b/i,
		takes: ["hiring"],
		answer: (content) => [
			line(
				`${content.identity.availability || "I'm always happy to hear about good work"}.`.replace(
					/^Open/,
					"Yes, I'm open",
				),
				"happy",
			),
			line(
				"I'm most useful where a product has to be trusted: customer data, mobile apps, things that need care long after launch.",
				"proud",
			),
			line("Email is the best way to start.", "happy", contact),
		],
	},
	{
		test: /\b(e-?mail|contact|reach (?:you|out)|get in touch|talk to (?:the real|you directly)|linkedin|git ?hub|social\w*|connect with|message you|hit you up)\b/i,
		takes: ["contact"],
		answer: () => [line("Here's the best way to get in touch with me.", "happy", contact)],
	},
	{
		test: /\b(?:cv|curriculum|(?:your|the|a|his) resume)\b|résum|^\s*resume\W*$/i,
		takes: ["resume"],
		answer: () => [line("My résumé's one page. Here you go.", "happy", resume)],
	},
	{
		test: /\b(reference|testimonial|recommend\w*|what do (?:people|clients|others)|review|worked with you|colleagues? say)\b/i,
		answer: (content) => {
			const said = content.testimonials[0];
			return said
				? [
						line("This still makes me a little shy.", "shy"),
						line(`${said.author} said: “${said.quote}”`, "happy", praise),
					]
				: [line("I don't have one to show you here.", "shy", contact)];
		},
	},
];

const LATE: Topic[] = [
	{
		test: /\b(best|favou?rite|proud\w*|coolest|biggest|most (?:interesting|impressive|popular))\b/i,
		takes: ["proud"],
		answer: (content) => {
			const project =
				content.projects.find((item) => item.featured && item.metrics?.length) ??
				content.projects[0];
			return project
				? [
						line(
							`Probably ${project.title}. People I'll never meet use it.`,
							"proud",
							show(project),
						),
						line(sentences(project.description)[0]!, "neutral"),
					]
				: [];
		},
	},
	{
		test: /\b(hard\w*|difficult\w*|challeng\w*|struggl\w*|tough\w*|fail\w*|mistake\w*|unpaid|intern\w*)\b/i,
		takes: ["start"],
		answer: (content) => {
			const chapter = content.story.chapters.find((item) =>
				/unpaid/i.test(item.paragraphs.join(" ")),
			);
			return chapter
				? [
						line("Probably the start.", "thinking", story),
						...chapter.paragraphs
							.flatMap(sentences)
							.filter((text) => /unpaid|first time/i.test(text))
							.slice(0, 2)
							.map((text) => line(text, "neutral")),
					]
				: [];
		},
	},
	{
		test: /\b(start\w*|learn\w*|began|begin\w*|story|background|grow\w* up|first (?:computer|code|line)|self[- ]taught|study|studied|university|college|degree|school|journey|how did you (?:get|become))\b/i,
		takes: ["start", "learning"],
		answer: (content) => {
			const chapter = content.story.chapters.find((item) => /first computer/i.test(item.title));
			return [
				line(sentences(content.story.intro)[0]!, "thinking", story),
				...(chapter ? sentences(chapter.paragraphs[0]!) : [])
					.slice(0, 1)
					.map((text) => line(text, "happy")),
				line(content.story.quote, "neutral"),
			];
		},
	},
	{
		test: /\b(remote\w*|where (?:are|do) you (?:live|based|from|work)|where you(?:'re| are)|based|located|location|time ?zone|country|city|relocat\w*)\b/i,
		takes: ["remote"],
		answer: (content) => [
			line(
				`I'm in ${content.identity.location.split(",")[0]}, and I've worked remotely since 2021.`,
				"happy",
				remote,
			),
			line("It taught me to write things down and keep changes small.", "neutral"),
		],
	},
	{
		test: /\b(ai|agents?|copilot|llms?|machine learning|models?)\b/i,
		takes: ["ai"],
		answer: (content) => {
			const ability = content.capabilities.find((item) => item.id === "ai");
			return [
				line("I give an AI agent's work the same review as my own.", "neutral", skills),
				...(ability ? [line(sentences(ability.description).at(-1)!, "happy")] : []),
			];
		},
	},
	{
		test: /\b(secur\w*|permission\w*|privacy|data leak\w*|auth\w*|sso)\b/i,
		takes: ["security"],
		answer: (content) => [
			line(
				sentences(content.about.paragraphs[1] ?? content.hero.title).at(-1)!,
				"thinking",
				skills,
			),
			line(
				"So I check permissions on the server, and keep each company's records apart.",
				"neutral",
			),
		],
	},
	{
		test: /\b(breaks?|broken?|broke|outages?|incidents?|bugs?|debug\w*|roll ?backs?)\b/i,
		takes: ["broken"],
		answer: (content) => {
			const ability = content.capabilities.find((item) => item.id === "delivery");
			return ability ? [line(ability.description, "neutral", skills)] : [];
		},
	},
	{
		test: /\b(skills?|stack|tech\w*|tools?|languages?|good at|strengths?|speciali[sz]e|know how|how do you work|approach|process|what can you)\b/i,
		takes: ["stack"],
		answer: (content) => [
			line(
				`Mostly ${list([...new Set(content.experience.flatMap((job) => job.technologies))].slice(0, 5))}.`,
				"neutral",
				skills,
			),
			line(
				"But the tools change. I care about where the layers meet, because that's where products break.",
				"proud",
			),
		],
	},
	{
		test: /\b(experience|career|years|work history|previous(?:ly)?|past (?:jobs?|roles?)|jobs?|companies|worked)\b/i,
		answer: (content) => {
			const [now, ...past] = content.experience;
			const before = [...new Set(past.map((job) => job.company))].filter(
				(company) => company !== now?.company,
			);
			return now
				? [
						line(`Right now I'm ${lowerFirst(now.role)} at ${now.company}.`, "happy", experience),
						line(`Before that, ${list(before)}. It started as an internship in 2021.`, "neutral"),
					]
				: [];
		},
	},
	{
		test: /\b(projects?|portfolio|your work|built|build|made|making|apps?|open[- ]source|case stud\w*|show me (?:something|stuff|what))\b/i,
		takes: ["look"],
		answer: (content) => {
			const names = content.projects.slice(0, 4).map((item) => item.title);
			return [
				line("Here, have a look. These are the ones I'd start with.", "happy", overview),
				line(`${list(names)}. Pick one and I'll tell you about it.`, "curious"),
			];
		},
	},
	{
		test: /\b(who are you|about (?:you|yourself)|introduce|what do you do|yourself|your (?:job|role)|what you do)\b/i,
		takes: ["what-i-do"],
		answer: (content) => [
			line(
				`I'm ${content.identity.name.split(" ")[0]}, ${lowerFirst(content.identity.role)} at ${content.experience[0]?.company ?? "work"}.`,
				"happy",
				experience,
			),
			line(content.hero.title, "proud"),
			line(sentences(content.about.paragraphs[1] ?? "")[0]!, "neutral"),
		],
	},
	{
		test: /\b(hobb\w*|free time|outside (?:of )?work|for fun|weekends?|music|movies?|games?|food|sports?|football|cricket|books?)\b/i,
		takes: ["outside-work"],
		answer: () => [
			line("I haven't written that part down here yet.", "laugh"),
			line(byEmail, "happy", contact),
		],
	},
	{
		test: /\b(write|code|solve|translate|calculate|weather|news|homework|essay|poem|recipe|capital of)\b/i,
		answer: () => [
			line("That's not really what I'm here for. Ask me about something I've built.", "laugh"),
		],
	},
	{
		test: /\b(joke|funny|make me laugh)\b/i,
		answer: () => [
			line("I asked my code for a joke. It returned null.", "laugh"),
			line("Sorry.", "shy"),
		],
	},
	{
		test: /\b(love (?:this|it|you)|cool|awesome|amazing|beautiful|nice|great|impressive|wow|handsome|good looking)\b/i,
		answer: () => [line("Thank you, that's kind.", "shy")],
	},
	{
		test: /\b(3d|avatar|splats?|face|look like|made of|how (?:does|do) (?:this|you) work)\b/i,
		takes: ["real"],
		answer: () => [
			line(
				"If I'm talking, it's real video of me, and the page picks the clip that fits.",
				"proud",
			),
			line("Everything else is written by an AI, from what I've published.", "happy", overview),
		],
	},
	{
		test: /^\s*(?:ok(?:ay)?[, ]+)?(?:bye|goodbye|see (?:you|ya)|good ?night|gotta go|take care)\b/i,
		takes: ["goodbye"],
		answer: () => [line("Good talking to you. Take care.", "happy")],
	},
	{
		test: /\b(thanks|thank you|cheers|appreciate)\b/i,
		answer: () => [line("Any time.", "happy")],
	},
	{
		test: /\bhow (?:are|r) (?:you|u)|how'?s it going|what'?s up|how do you do\b/i,
		answer: () => [line("I'm good, thanks. How about you?", "laugh")],
	},
	{
		test: /^\s*(?:hi|hey|hello|yo|salam|assalamu alaikum|good (?:morning|afternoon|evening))\b/i,
		takes: ["hello"],
		answer: () => [line("Hey. Good to meet you. What would you like to know?", "happy")],
	},
];

function technology(content: PortfolioContent, question: string): FallbackLine[] | undefined {
	const said = ` ${spoken(question)} `;
	const mentions = (tags: readonly string[]) =>
		tags.find((tag) =>
			tag.split("/").some((name) => spoken(name).length > 1 && said.includes(` ${spoken(name)} `)),
		);
	const named = mentions([
		...content.projects.flatMap((item) => item.tags),
		...content.experience.flatMap((item) => item.technologies),
		...content.capabilities.flatMap((item) => item.tools),
	]);
	if (!named) return undefined;
	const uses = content.projects.filter((item) => item.tags.includes(named)).slice(0, 3);
	const jobs = [
		...new Set(
			content.experience
				.filter((job) => job.technologies.includes(named))
				.map((job) => job.company),
		),
	];
	const places = [...new Set([...jobs, ...uses.map((item) => item.title)])].slice(0, 3);
	if (!places.length) return [line(`Yes, ${named} is something I use.`, "happy", skills)];
	return [
		line(
			`Yes. I've used ${named} at work and on my own things: ${list(places)}.`.replace(
				"at work and on my own things",
				jobs.length && uses.length
					? "in a few places"
					: jobs.length
						? "at work"
						: "on my own projects",
			),
			"happy",
			uses[0] ? show(uses[0]) : skills,
		),
		...(uses[0] ? [line(uses[0].summary, "neutral")] : []),
	];
}

const MORE =
	/^\s*(?:(?:ok|okay|yes|yeah|sure|cool|wow|nice|and|so|please)[,.!\s]+)*(?:tell me more|more|go on|continue|what else|why|how|how so|yes|yeah|sure|and|really|keep going|another one)\b.{0,24}$/i;

const REFERS = /\b(it|that|this|its|that one|this one)\b/i;

const LONGEST_FILMED = 14;

const PROJECT_TAKES: Record<string, string> = {
	kuno: "kuno",
	"expo-in-app-updates": "proud",
	tilleli: "tilleli",
	portfolio: "this-site",
	rizq: "rizq",
	sdm: "sdm",
	gphotos: "gphotos",
	ghosttime: "ghosttime",
};

const DETAIL =
	/\b(tech|stack|built with|tools?|secur\w*|safe\w*|priva\w*|permission\w*|stars?|downloads?|users?|how (?:did|do|does)|why)\b/i;

export interface MeReply {
	lines: FallbackLine[];
	takes?: readonly string[] | undefined;
}

export function meReply(
	content: PortfolioContent,
	question: string,
	history: readonly WispHistoryItem[] = [],
): MeReply {
	const name = learnName(question, nameWords(content.identity.name));
	const met = name
		? [
				line(`Good to meet you, ${name}. Let me write that down.`, "happy", {
					kind: "show",
					target: "me-name",
					path: "/me",
				}),
			]
		: [];
	const filmed = (takes?: readonly string[]) =>
		name || question.trim().split(/\s+/).length > LONGEST_FILMED ? undefined : takes;
	const answered = (topics: readonly Topic[]): MeReply | undefined => {
		for (const { test, takes, answer } of topics) {
			const lines = test.test(question) ? answer(content, question) : [];
			if (lines.length) return { lines: [...met, ...lines], takes: filmed(takes) };
		}
		return undefined;
	};
	const early = answered(EARLY);
	if (early) return early;
	const named = projectIn(content, question);
	if (named) {
		const take = PROJECT_TAKES[named.slug];
		return {
			lines: [...met, ...aboutProject(named, question, history)],
			takes: take && !DETAIL.test(question) ? filmed([take]) : undefined,
		};
	}
	const last = lastProject(content, history);
	if (last && (MORE.test(question) || REFERS.test(question)))
		return { lines: [...met, ...aboutProject(last, question, history)] };
	const tool = technology(content, question);
	if (tool) return { lines: [...met, ...tool] };
	const late = answered(LATE);
	if (late) return late;
	if (met.length) return { lines: [...met, line("What would you like to know?", "curious")] };
	if (MORE.test(question))
		return { lines: [line("Sure. About my work, or how I got here?", "curious", overview)] };
	return {
		lines: [
			line("I don't have a good answer to that, and I'd rather not make one up.", "thinking"),
			line(`Ask me about my work or how I started. Or, ${lowerFirst(byEmail)}`, "happy", contact),
		],
		takes: undefined,
	};
}

export function meAnswer(
	content: PortfolioContent,
	question: string,
	history: readonly WispHistoryItem[] = [],
): FallbackLine[] {
	return meReply(content, question, history).lines;
}
