import { linkableProjects, projectSlug } from "../../components/work/project-utils";
import { commandAnswer, fallbackAnswer, type FallbackLine } from "../../lib/wisp/fallback";
import type { WispAction, WispMood } from "../../lib/wisp/protocol";
import type { WispSettings } from "../../lib/wisp/settings";
import type { PortfolioContent } from "../../types/content";
import { canPlay } from "./prompt.server";

/**
 * Wisp's notes: answers that cost no AI at all. When the day's Workers AI
 * allowance is spent (Wisp's own budget, or Cloudflare's daily free
 * allocation), typed and tapped questions are answered here from the same
 * published content and CMS knowledge the model reads, by plain word
 * matching. The answers are shorter and plainer than the model's, but true,
 * and they still open pages and light things up.
 *
 * Order: commands (play, scroll, hide, theme, accent, joke), topics the owner
 * asked Wisp to steer away from, the owner's prepared answers,
 * a named project, a named employer, the owner's extra facts, a named
 * technology, broad questions about experience or skills, then the browser's
 * offline notes (contact, résumé, story, work, links, hello, a pointer).
 */

const STOP = new Set(
	`a an and are as at be been but by can could did do does for from get give got had has have he her his him how i if in into is it its just me more most my of on or our out please she should so some tell than that the their them then there these they this to too us was we were what when where which who whom why will with would you your about any ever really much many also wisp`.split(
		" ",
	),
);

/** Lower-case words worth matching on, without punctuation, filler, or the `names` (the owner's). */
export function significantWords(text: string, names: ReadonlySet<string> = new Set()): string[] {
	return text
		.toLowerCase()
		.normalize("NFKD")
		.replace(/[̀-ͯ]/g, "")
		.replace(/[^a-z0-9+#.\s-]/g, " ")
		.split(/\s+/)
		.map((word) => word.replace(/^[.-]+|[.-]+$/g, "").replace(/'s$/, ""))
		.filter((word) => word.length > 1 && !STOP.has(word) && !names.has(word));
}

const line = (text: string, mood: WispMood, actions: WispAction[] = []): FallbackLine => ({
	text,
	mood,
	actions,
});

const clean = (value: string | undefined) => (value ?? "").replace(/\s+/g, " ").trim();

/** The first sentence or two, at most about `max` characters. */
function brief(text: string, max = 200): string {
	const value = clean(text);
	if (value.length <= max) return value;
	const sentences = value.match(/[^.!?]+[.!?]+/g) ?? [value];
	let out = "";
	for (const sentence of sentences) {
		if (out && (out + sentence).length > max) break;
		out += sentence;
	}
	out = out.trim();
	if (out && out.length <= max + 40) return out;
	return `${value.slice(0, max).replace(/\s+\S*$/, "")}…`;
}

/** Splits an owner's answer into a few speakable lines. */
function speakable(text: string, mood: WispMood, max = 3): FallbackLine[] {
	const sentences = clean(text).match(/[^.!?]+[.!?]*/g) ?? [];
	return sentences
		.map((sentence) => sentence.trim())
		.filter(Boolean)
		.slice(0, max)
		.map((sentence, index) => line(sentence, index === 0 ? mood : "neutral"));
}

/** Whether `phrase` appears in `question` as whole words. */
function mentions(question: string, phrase: string): boolean {
	const value = clean(phrase).toLowerCase();
	if (value.length < 2) return false;
	const escaped = value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
	return new RegExp(`(^|[^a-z0-9])${escaped}($|[^a-z0-9])`, "i").test(question);
}

function overlap(question: Set<string>, words: string[]): { shared: number; share: number } {
	const unique = [...new Set(words)];
	const shared = unique.filter((word) => question.has(word)).length;
	return { shared, share: unique.length ? shared / unique.length : 0 };
}

function avoidAnswer(settings: WispSettings, words: Set<string>): FallbackLine[] | undefined {
	const hit = settings.knowledge.avoid.some((topic) => {
		const { shared, share } = overlap(words, significantWords(topic));
		return shared >= 1 && share >= 0.6;
	});
	return hit
		? [
				line("That one stays in my pocket.", "shy"),
				line("His projects, his story, or his email, though: ask away.", "neutral"),
			]
		: undefined;
}

function preparedAnswer(settings: WispSettings, words: Set<string>): FallbackLine[] | undefined {
	let best: { answer: string; score: number } | undefined;
	for (const item of settings.knowledge.answers) {
		const { shared, share } = overlap(words, significantWords(item.question));
		if (!(shared >= 2 || (shared >= 1 && share >= 0.6))) continue;
		const score = shared + share;
		if (!best || score > best.score) best = { answer: item.answer, score };
	}
	return best ? speakable(best.answer, "happy") : undefined;
}

function projectAnswer(
	content: PortfolioContent,
	question: string,
	path: string,
): FallbackLine[] | undefined {
	for (const project of linkableProjects(content.projects)) {
		const slug = projectSlug(project);
		const title = clean(project.title);
		const titleWords = significantWords(title);
		const named =
			mentions(question, title) ||
			mentions(question, slug.replace(/-/g, " ")) ||
			mentions(question, slug) ||
			(titleWords.length === 1 && titleWords[0]!.length >= 5 && mentions(question, titleWords[0]!));
		if (!named) continue;
		const href = `/work/${slug}`;
		const summary = brief(project.summary || project.description);
		const role = clean(project.role);
		const lines = [
			line(
				summary ? `${title}: ${summary}` : `${title} is one of his projects.`,
				"proud",
				path === href ? [] : [{ kind: "navigate", href }],
			),
		];
		if (role) lines.push(line(`His part: ${role}.`, "neutral"));
		return lines;
	}
	return undefined;
}

function employerAnswer(content: PortfolioContent, question: string): FallbackLine[] | undefined {
	for (const job of content.experience) {
		if (!clean(job.company) || !mentions(question, job.company)) continue;
		const when = job.current ? "Right now he's" : `From ${clean(job.period)}, he was`;
		const lines = [
			line(`${when} ${clean(job.role)} at ${clean(job.company)}.`, "proud", [
				{ kind: "show", target: "experience", path: "/" },
			]),
		];
		const summary = brief(job.summary, 180);
		if (summary) lines.push(line(summary, "neutral"));
		return lines;
	}
	return undefined;
}

function factAnswer(settings: WispSettings, words: Set<string>): FallbackLine[] | undefined {
	let best: { fact: string; shared: number } | undefined;
	for (const fact of settings.knowledge.facts) {
		const { shared } = overlap(words, significantWords(fact));
		if (shared >= 2 && (!best || shared > best.shared)) best = { fact, shared };
	}
	return best ? speakable(best.fact, "happy", 2) : undefined;
}

function technologyAnswer(content: PortfolioContent, question: string): FallbackLine[] | undefined {
	const terms = new Map<string, string>();
	const add = (term: string) => {
		const value = clean(term);
		// Two-letter names ("Go") collide with ordinary words; keep them only with symbols ("C#").
		const usable = value.length >= 3 || /[^a-z]/i.test(value);
		if (usable && !terms.has(value.toLowerCase())) terms.set(value.toLowerCase(), value);
	};
	for (const capability of content.capabilities) capability.tools.forEach(add);
	for (const job of content.experience) job.technologies.forEach(add);
	for (const project of content.projects) project.tags.forEach(add);

	// Longest names first, so "React Native" wins over "React".
	const term = [...terms.entries()]
		.sort((a, b) => b[0].length - a[0].length)
		.find(([key]) => mentions(question, key));
	if (!term) return undefined;
	const [key, name] = term;
	const projects = linkableProjects(content.projects).filter((project) =>
		project.tags.some((tag) => tag.toLowerCase() === key),
	);
	const jobs = content.experience.filter((job) =>
		job.technologies.some((tech) => tech.toLowerCase() === key),
	);
	const titles = new Set(projects.slice(0, 2).map((project) => clean(project.title).toLowerCase()));
	const companies = [...new Set(jobs.map((job) => clean(job.company)))]
		// "Kuno and his work at Kuno" says the same thing twice.
		.filter((company) => !titles.has(company.toLowerCase()))
		.slice(0, 2);
	const places = [
		...projects.slice(0, 2).map((project) => clean(project.title)),
		...companies.map((company) => `his work at ${company}`),
	].slice(0, 3);
	const first = projects[0];
	const where = places.length
		? `${name} is part of his toolkit. It shows up in ${joinList(places)}.`
		: `${name} is part of his toolkit.`;
	return [
		line(
			where,
			"proud",
			first
				? [{ kind: "navigate", href: `/work/${projectSlug(first)}` }]
				: [{ kind: "show", target: "how-i-work", path: "/" }],
		),
	];
}

function joinList(items: string[]): string {
	if (items.length <= 1) return items.join("");
	return `${items.slice(0, -1).join(", ")} and ${items.at(-1)}`;
}

const lowerFirst = (text: string) => text.charAt(0).toLowerCase() + text.slice(1);

const escapeRegExp = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

function broadAnswer(content: PortfolioContent, question: string): FallbackLine[] | undefined {
	const name = clean(content.identity.name).split(" ")[0] ?? "";
	const him = name ? `him|${escapeRegExp(name.toLowerCase())}` : "him";
	if (
		/\b(experience|career|worked|work history|jobs?|companies|employers?|roles?)\b/i.test(question)
	) {
		const [current, ...earlier] = content.experience;
		if (!current) return undefined;
		const lines = [
			line(
				`${current.current ? "Right now he's" : "Most recently he was"} ${clean(current.role)} at ${clean(current.company)}.`,
				"proud",
				[{ kind: "show", target: "experience", path: "/" }],
			),
		];
		const before = [...new Set(earlier.map((job) => clean(job.company)).filter(Boolean))]
			.filter((company) => company !== clean(current.company))
			.slice(0, 3);
		if (before.length) lines.push(line(`Before that: ${joinList(before)}.`, "neutral"));
		return lines;
	}
	if (
		/\b(skills?|stack|tech|technolog(y|ies)|tools?|languages?|good at|speciali[sz]e)\b/i.test(
			question,
		)
	) {
		// Titles without commas read cleanly in a list.
		const areas = content.capabilities
			.map((capability) => clean(capability.title))
			.filter((title) => title && !title.includes(","))
			.map(lowerFirst);
		const tools = [...new Set(content.capabilities.flatMap((capability) => capability.tools))]
			.slice(0, 5)
			.map(clean);
		if (!areas.length && !tools.length) return undefined;
		const lines = [];
		if (areas.length) {
			lines.push(
				line(`He works across ${joinList(areas.slice(0, 3))}.`, "proud", [
					{ kind: "show", target: "how-i-work", path: "/" },
				]),
			);
		}
		if (tools.length) lines.push(line(`Day to day: ${joinList(tools)}.`, "neutral"));
		return lines;
	}
	// The general introduction comes last: "tell me about Sohel's experience" is about experience.
	if (
		new RegExp(
			`\\b(who is|who's|introduce|about (${him})|tell me about (${him})|what does (he|${him}) do)\\b`,
			"i",
		).test(question)
	) {
		const role = clean(content.identity.role);
		const story = clean(content.about.title);
		const lines = [
			line(
				role
					? `${name || "He"} is ${/^[aeiou]/i.test(role) ? "an" : "a"} ${role}.`
					: `${name || "He"} builds software.`,
				"proud",
				[{ kind: "show", target: "hero", path: "/" }],
			),
		];
		// The intro is written in his voice ("I'm Sohel…"); keep only what reads in Wisp's.
		if (story) lines.push(line(story, "happy"));
		lines.push(line("His story's a good one, if you want it.", "curious"));
		return lines;
	}
	return undefined;
}

/** Drops actions the CMS has switched off. */
function allowed(lines: FallbackLine[], settings: WispSettings): FallbackLine[] {
	const { actions, themeControl } = settings.features;
	const play = canPlay(settings);
	return lines.map((item) => ({
		...item,
		actions: item.actions.filter((action) => {
			switch (action.kind) {
				case "navigate":
				case "show":
				case "perch":
				case "scroll":
					return actions;
				case "theme":
				case "accent":
					return themeControl;
				case "play":
					return play;
				default:
					return true;
			}
		}),
	}));
}

/** The owner's names, which say nothing about what a question is after. */
function ownerNames(content: PortfolioContent): Set<string> {
	return new Set(significantWords(content.identity.name));
}

/** Answers `question` without any AI. Always returns at least one line. */
export function notesAnswer(
	content: PortfolioContent,
	settings: WispSettings,
	question: string,
	path: string,
): FallbackLine[] {
	const words = new Set(significantWords(question, ownerNames(content)));
	const lines =
		commandAnswer(question, path) ??
		avoidAnswer(settings, words) ??
		preparedAnswer(settings, words) ??
		projectAnswer(content, question, path) ??
		employerAnswer(content, question) ??
		factAnswer(settings, words) ??
		technologyAnswer(content, question) ??
		broadAnswer(content, question) ??
		fallbackAnswer(question, path);
	return allowed(lines, settings);
}
