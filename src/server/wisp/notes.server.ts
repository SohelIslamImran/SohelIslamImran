import {
	linkableProjects,
	projectLinks,
	projectMetrics,
	projectSlug,
} from "../../components/work/project-utils";
import { caseDemo, caseMomentTarget } from "../../components/work/case-moments";
import { allowanceFrom } from "../../lib/wisp/commands";
import {
	commandAnswer,
	fallbackAnswer,
	privacyAnswer,
	type FallbackLine,
} from "../../lib/wisp/fallback";
import {
	actionAllowed,
	type ActionAllowance,
	type WispAction,
	type WispMood,
} from "../../lib/wisp/protocol";
import type { WispSettings } from "../../lib/wisp/settings";
import type { PortfolioContent, ProjectContent } from "../../types/content";

const STOP = new Set(
	`a an and are as at be been but by can could did do does for from get give got had has have he her his him how i if in into is it its just me more most my of on or our out please she should so some tell than that the their them then there these they this to too us was we were what when where which who whom why will with would you your about any ever really much many also wisp`.split(
		" ",
	),
);

export function significantWords(text: string, names: ReadonlySet<string> = new Set()): string[] {
	return text
		.toLowerCase()
		.normalize("NFKD")
		.replace(/[̀-ͯ]/g, "")
		.replace(/[^a-z0-9+#.\s-]/g, " ")
		.split(/\s+/)
		.flatMap((word) => word.split(/[-_/]+/))
		.map((word) => word.replace(/^[.]+|[.]+$/g, "").replace(/'s$/, ""))
		.filter((word) => word.length > 1 && !STOP.has(word) && !names.has(word));
}

const line = (text: string, mood: WispMood, actions: WispAction[] = []): FallbackLine => ({
	text,
	mood,
	actions,
});

const clean = (value: string | undefined) => (value ?? "").replace(/\s+/g, " ").trim();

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

function firstSentence(text: string | undefined): string {
	const value = clean(text);
	return value.match(/^.+?[.!?](?=\s|$)/)?.[0] ?? value;
}

function sentence(text: string): string {
	const value = clean(text);
	return /[.!?…]$/.test(value) ? value : `${value}.`;
}

function speakable(text: string, mood: WispMood, max = 3): FallbackLine[] {
	const sentences = clean(text).match(/[^.!?]+[.!?]*/g) ?? [];
	return sentences
		.map((sentence) => sentence.trim())
		.filter(Boolean)
		.slice(0, max)
		.map((sentence, index) => line(sentence, index === 0 ? mood : "neutral"));
}

function mentions(question: string, phrase: string): boolean {
	const value = clean(phrase).toLowerCase();
	if (value.length < 2) return false;
	const escaped = value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
	return new RegExp(`(^|[^a-z0-9])${escaped}($|[^a-z0-9])`, "i").test(question);
}

export interface NotesContinuity {
	section?: string | undefined;
	title?: string | undefined;
	targets?: readonly string[] | undefined;
	history?: readonly { role?: "visitor" | "wisp"; text: string }[] | undefined;
}

function projectAt(content: PortfolioContent, path: string): ProjectContent | undefined {
	const match = /^\/work\/([a-z0-9-]+)$/.exec(path.trim().toLowerCase());
	return match
		? linkableProjects(content.projects).find(
				(item) => projectSlug(item).toLowerCase() === match[1],
			)
		: undefined;
}

function relativeProjectQuestion(question: string): boolean {
	if (/\b(?:this|that|the current) (?:project|one|app|tool|case study|product)\b/i.test(question))
		return true;
	return (
		/\b(?:it|here)\b/i.test(question) &&
		/\b(?:what is|what does|how does|how is|more|overview|summary|details?|work(?:s|ing)?|built|project|app|tool|poster|cover|numbers?|metrics?|stats?|links?|source|repo|repository|package|anatomy|architecture|demo|try|next|another)\b/i.test(
			question,
		)
	);
}

function projectNamesInQuestion(content: PortfolioContent, question: string): ProjectContent[] {
	const spaced = question.replace(/-/g, " ");
	return linkableProjects(content.projects).filter((project) => {
		const title = clean(project.title);
		const slug = projectSlug(project);
		return (
			mentions(question, title) ||
			mentions(spaced, slug.replace(/-/g, " ")) ||
			mentions(question, slug)
		);
	});
}

function projectFromHistory(
	content: PortfolioContent,
	history: NotesContinuity["history"],
): ProjectContent | undefined {
	if (!history?.length) return undefined;
	const projects = linkableProjects(content.projects);
	for (const item of [...history].reverse()) {
		const text = clean(item.text);
		const project = projects.find(
			(candidate) =>
				mentions(text, candidate.title) ||
				mentions(text, projectSlug(candidate).replace(/-/g, " ")) ||
				mentions(text, projectSlug(candidate)),
		);
		if (project) return project;
	}
	return undefined;
}

const PROJECT_PART_QUERIES: readonly { target: string; test: RegExp }[] = [
	{
		target: "project-numbers",
		test: /\b(number|numbers|metric|metrics|stat|stats|statistics|star|stars|download|downloads|reach|usage)\b/i,
	},
	{
		target: "project-links",
		test: /\b(link|links|source|repo|repository|package|site|website|npm|github)\b/i,
	},
	{
		target: "project-try-it",
		test: /\b(try|play|interact|interactive|demo)\b/i,
	},
	{
		target: "project-how-it-works",
		test: /\bhow(?: does| is| do)?\b.*\bwork(?:s|ing)?\b|\bunder the hood\b|\bimplementation\b|\barchitecture\b|\bmechanic(?:s)?\b/i,
	},
	{
		target: "project-anatomy",
		test: /\banatomy\b|\blayer(?:s)?\b|\binternal(?:s)?\b|\bsecurity\b|\bpermission(?:s)?\b|\bflow\b|\bbehind\b|\bdetails?\b/i,
	},
	{
		target: "project-poster",
		test: /\bposter\b|\bcover\b|\bimage\b|\bvisual\b|\bartwork\b|\bscreenshot\b|\bphoto\b/i,
	},
	{
		target: "project-facts",
		test: /\bfacts?\b|\bquick facts?\b|\bstatus\b|\byear\b|\bcategory\b|\brole\b/i,
	},
	{
		target: "project-overview",
		test: /\boverview\b|\bsummary\b|\bdescribe\b|\bwhat is\b|\bwhat does\b/i,
	},
	{
		target: "project-next",
		test: /\bnext\b|\banother\b|\bmore work\b|\bwhat else\b|\bcontinue\b/i,
	},
];

function projectParts(project: ProjectContent, others: number): Set<string> {
	const parts = new Set(["project-title", "project-poster", "project-facts", "project-anatomy"]);
	if (projectLinks(project).length) parts.add("project-links");
	if (clean(project.description)) parts.add("project-overview");
	if (projectMetrics(project).length > 1) parts.add("project-numbers");
	if (others > 0) parts.add("project-next");
	const demo = caseDemo(project);
	if (demo) parts.add(caseMomentTarget(demo));
	return parts;
}

function projectPartAnswer(
	content: PortfolioContent,
	question: string,
	path: string,
	named: ProjectContent | undefined,
): FallbackLine[] | undefined {
	const projects = linkableProjects(content.projects);
	const current = projectAt(content, path);
	if (!current || (named && named !== current)) return undefined;
	const target = PROJECT_PART_QUERIES.find((item) => item.test.test(question))?.target;
	if (!target) return undefined;
	const local = relativeProjectQuestion(question);
	const projectWords =
		/\b(?:project|app|tool|case study|poster|cover|numbers?|metrics?|stats?|links?|source|repo|repository|package|overview|summary|anatomy|architecture|under the hood|demo|try|next|another|what else)\b/i.test(
			question,
		);
	const showVerb = /\b(?:show|see|look|point|highlight|open|take me)\b/i.test(question);
	if (!showVerb && (target === "project-anatomy" || target === "project-try-it")) return undefined;
	if (!local && !projectWords && !showVerb) return undefined;
	if (
		target === "project-how-it-works" &&
		!/\b(?:show|see|look|take me|point|highlight|open|where|section|demo)\b/i.test(question)
	)
		return undefined;
	const parts = projectParts(current, projects.length - 1);
	if (!parts.has(target)) {
		if (target === "project-how-it-works" || target === "project-try-it") {
			const demo = ["project-how-it-works", "project-try-it"].find((part) => parts.has(part));
			if (demo) {
				return [
					line(`The working demo for ${clean(current.title)} is below.`, "curious", [
						{ kind: "show", target: demo },
					]),
				];
			}
		}
		if (target === "project-how-it-works" && parts.has("project-anatomy")) {
			return [
				line(`The anatomy of ${clean(current.title)} is below.`, "curious", [
					{ kind: "show", target: "project-anatomy" },
				]),
			];
		}
		if (target === "project-try-it" && parts.has("project-anatomy")) {
			return [
				line(`The working parts of ${clean(current.title)} are below.`, "curious", [
					{ kind: "show", target: "project-anatomy" },
				]),
			];
		}
		return undefined;
	}
	if (target === "project-next") {
		const next = projects[(projects.indexOf(current) + 1) % projects.length];
		if (!next || next === current) return undefined;
		return [
			line(`Next in the work is ${clean(next.title)}.`, "curious", [
				{ kind: "navigate", href: `/work/${projectSlug(next)}` },
			]),
		];
	}
	if (target === "project-numbers") {
		const metrics = projectMetrics(current);
		return [
			line(
				sentence(
					`${clean(current.title)} has ${metrics
						.slice(0, 3)
						.map((metric) => `${metric.value} ${metric.label}`)
						.join(", ")}`,
				),
				"proud",
				[{ kind: "show", target }],
			),
		];
	}
	if (target === "project-facts") {
		const facts = [
			clean(current.category),
			clean(current.year),
			clean(current.status),
			clean(current.role),
		].filter(Boolean);
		return [
			line(
				facts.length
					? sentence(`${clean(current.title)} is ${facts.join(", ")}`)
					: `${clean(current.title)} is one of his projects.`,
				"proud",
				[{ kind: "show", target }],
			),
		];
	}
	if (target === "project-overview") {
		return [
			line(
				`${clean(current.title)}: ${sentence(brief(current.description || current.summary))}`,
				"proud",
				[{ kind: "show", target }],
			),
		];
	}
	if (target === "project-links") {
		return [
			line(`The links for ${clean(current.title)} are below.`, "curious", [
				{ kind: "show", target },
			]),
		];
	}
	if (target === "project-poster") {
		return [
			line(`The poster for ${clean(current.title)} is right there.`, "curious", [
				{ kind: "show", target },
			]),
		];
	}
	const label = target === "project-anatomy" ? "how it fits together" : "the interactive demo";
	return [line(`Here's ${label}.`, "curious", [{ kind: "show", target }])];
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

function namedProject(content: PortfolioContent, question: string) {
	return linkableProjects(content.projects).find((project) => {
		const slug = projectSlug(project);
		const title = clean(project.title);
		const titleWords = significantWords(title);
		return (
			mentions(question, title) ||
			mentions(question, slug.replace(/-/g, " ")) ||
			mentions(question, slug) ||
			(titleWords.length === 1 && titleWords[0]!.length >= 5 && mentions(question, titleWords[0]!))
		);
	});
}

function projectAnswer(
	content: PortfolioContent,
	question: string,
	path: string,
	named: ProjectContent | undefined,
	continuity?: NotesContinuity,
): FallbackLine[] | undefined {
	const current = projectAt(content, path);
	const local = relativeProjectQuestion(question);
	const listQuestion = /\b(?:all|other|which|projects|portfolio)\b/i.test(question);
	const followUp =
		/^(?:and )?(?:tell me more(?: about it)?|what else|go on|and then|why|what did he build|how does it work|what is it|what was his role|what did he (?:actually )?do|one more detail|one more thing|more about it)(?: there)?[?.! ]*$/i.test(
			question,
		);
	const contextual =
		named ??
		(!listQuestion && (local || followUp)
			? (current ?? projectFromHistory(content, continuity?.history))
			: undefined);
	if (contextual) {
		const slug = projectSlug(contextual);
		const title = clean(contextual.title);
		const href = `/work/${slug}`;
		const summary = brief(contextual.summary || contextual.description);
		const role = clean(contextual.role);
		if (role && /\b(?:his role|his part|what did he (?:actually )?do)\b/i.test(question)) {
			const first = contextual.highlights[0];
			return [
				line(sentence(`${title}. His part was ${role}`), "proud"),
				...(first ? [line(`One concrete piece: ${brief(first)}`, "curious")] : []),
			];
		}
		const previous =
			continuity?.history
				?.filter((item) => item.role === "wisp")
				.map((item) => item.text)
				.join(" ") ?? "";
		const repeated = summary && previous.includes(summary);
		const lines = [
			line(
				summary ? `${title}: ${summary}` : `${title} is one of his projects.`,
				"proud",
				path === href ? [] : [{ kind: "navigate", href }],
			),
		];
		const words = new Set(significantWords(question));
		const related =
			/\b(?:security|secure|permissions?|private|access|safe|data|auth(?:entication|orization)?)\b/i.test(
				question,
			)
				? new Set([
						"security",
						"secure",
						"permission",
						"permissions",
						"private",
						"access",
						"server",
						"auth",
						"authentication",
						"authorization",
						"webhook",
						"records",
						"data",
					])
				: undefined;
		const match = contextual.highlights
			.map((highlight) => ({
				highlight,
				count:
					overlap(words, significantWords(highlight)).shared +
					(related ? significantWords(highlight).filter((word) => related.has(word)).length : 0),
			}))
			.filter(({ count }) => count > 0)
			.sort((a, b) => b.count - a.count)[0];
		if (match && !(followUp && previous.includes(brief(match.highlight))))
			lines.push(line(`He writes, “${brief(match.highlight)}”`, "curious"));
		else if (followUp) {
			const next = contextual.highlights.find((highlight) => !previous.includes(brief(highlight)));
			if (next) lines.push(line(`One useful detail: ${brief(next)}`, "curious"));
			else if (role) lines.push(line(`His part: ${role}.`, "neutral"));
		} else if (role) lines.push(line(`His part: ${role}.`, "neutral"));
		return repeated && lines.length > 1 && !named ? lines.slice(1) : lines;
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
		const usable = value.length >= 3 || /[^a-z]/i.test(value);
		if (usable && !terms.has(value.toLowerCase())) terms.set(value.toLowerCase(), value);
	};
	for (const capability of content.capabilities) capability.tools.forEach(add);
	for (const job of content.experience) job.technologies.forEach(add);
	for (const project of content.projects) project.tags.forEach(add);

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

function profileAnswer(content: PortfolioContent, question: string): FallbackLine[] | undefined {
	const { availability, role } = content.identity;
	const email = clean(content.contact.email || content.identity.email);
	const contact: WispAction[] = email
		? [{ kind: "perch", target: "contact-email", path: "/" }]
		: [];
	if (
		email &&
		/\b(?:e-?mail|contact him|reach him|get in touch|how (?:can|do) (?:i|we) hire)\b/i.test(
			question,
		)
	)
		return [line(`You can reach him at ${email}.`, "happy", contact)];
	if (/\b(?:why (?:should|would) (?:i|we) hire)\b/i.test(question)) {
		const summary = brief(clean(content.resume.summary));
		if (summary) return [line(`Here's his own take. “${summary}”`, "proud", contact)];
	}
	if (/\bwhat makes him different\b/i.test(question)) {
		const capability = content.capabilities.find((item) =>
			/feature|security|release/i.test(item.title),
		);
		if (capability)
			return [
				line(`He works where the layers meet. ${firstSentence(capability.description)}`, "proud"),
			];
	}
	if (
		availability &&
		/\b(?:is he available|availability|open to (?:work|offers|roles|opportunities)|looking for (?:work|a job))\b/i.test(
			question,
		)
	)
		return [
			line(sentence(`${role}. His current status is “${clean(availability)}”`), "happy", contact),
		];
	if (
		/\b(?:how long|how many years|when did he start|since when)\b/i.test(question) &&
		/\b(?:experience|career|work(?:ed|ing)?|software|professionally)\b/i.test(question)
	) {
		const metric = content.hero.metrics.find(
			(item) =>
				/^since \d{4}$/i.test(clean(item.value)) &&
				/software|engineer|develop|working/i.test(item.label),
		);
		if (metric)
			return [
				line(
					sentence(`He's been ${clean(metric.label)} ${clean(metric.value).toLowerCase()}`),
					"proud",
					[{ kind: "show", target: "experience", path: "/" }],
				),
			];
	}
	if (
		/\b(?:his story|his background|how did he (?:start|get started|learn)|first computer)\b/i.test(
			question,
		)
	) {
		const story = brief(content.about.paragraphs[0] || content.story.intro);
		if (story)
			return [
				line(`Here's how he tells it. “${story}”`, "curious", [
					{ kind: "navigate", href: "/story" },
				]),
			];
	}
	if (/\bopen[- ]?source\b/i.test(question)) {
		const names = linkableProjects(content.projects)
			.filter((p) => p.category === "open-source")
			.map((p) => clean(p.title));
		if (names.length)
			return [
				line(`His open source work includes ${joinList(names.slice(0, 4))}.`, "proud", [
					{ kind: "navigate", href: "/work" },
				]),
			];
	}
	if (
		/\b(?:mobile|ios|android|react native|phone|app store|play store)\b/i.test(question) &&
		/\b(?:experience|built|worked|work|do|does|know)\b/i.test(question)
	) {
		if (/\b(?:react native|ios|android|swift|swiftui|expo)\b/i.test(question)) return undefined;
		const mobile = linkableProjects(content.projects)
			.filter((project) =>
				project.tags.some((tag) => /react native|swift|swiftui|ios|android/i.test(tag)),
			)
			.map((project) => clean(project.title));
		if (mobile.length) {
			return [
				line(`His mobile work includes ${joinList(mobile.slice(0, 4))}.`, "proud", [
					{ kind: "show", target: "experience", path: "/" },
				]),
			];
		}
	}
	return undefined;
}

function capabilityAnswer(content: PortfolioContent, question: string): FallbackLine[] | undefined {
	if (
		/r[eé]sum[eé]|\bcv\b|\bwhich projects\b|\b(?:latest|newest|recent) releases?\b/i.test(question)
	)
		return undefined;
	const topics = [
		[/\b(?:ai|artificial intelligence|models?|machine learning)\b/i, /\bAI\b|machine learning/i],
		[
			/\b(?:security|secure|permissions?|private|privacy|access|records|sign[- ](?:in|on)|authentication|auth|secrets)\b/i,
			/security|permissions?|secrets/i,
		],
		[
			/\b(?:rollback|roll back|deployments?|releases?|ci cd|infrastructure)\b/i,
			/release|rollback/i,
		],
		[/\b(?:databases?|caching|migrations?|schemas?|background jobs?)\b/i, /data|schema|migration/i],
		[/\b(?:architecture|layers?|under the hood|how does he build)\b/i, /feature|architecture/i],
	] as const;
	const topic = topics.find(([match]) => match.test(question))?.[1];
	if (!topic) return undefined;
	const capability =
		content.capabilities.find((item) => topic.test(item.title)) ??
		content.capabilities.find((item) => topic.test(item.description));
	if (!capability) return undefined;
	const detail = brief(capability.description, 255);
	return detail
		? [line(clean(capability.title) + ". He puts it this way. “" + detail + "”", "proud")]
		: undefined;
}

function evidenceAnswer(
	content: PortfolioContent,
	question: string,
	continuity?: NotesContinuity,
): FallbackLine[] | undefined {
	const ignored = new Set([
		"explain",
		"examples",
		"example",
		"work",
		"software",
		"projects",
		"project",
		"details",
		"about",
		"built",
		"build",
		"use",
		"uses",
		"using",
		"give",
		"like",
		"describe",
		"does",
		"know",
		"tell",
	]);
	const terms = (text: string) =>
		new Set(
			significantWords(text)
				.filter((w) => w.length > 2 && !ignored.has(w))
				.map((w) => w.replace(/s$/, "")),
		);
	const query = terms(question);
	if (!query.size) return undefined;
	const previous =
		continuity?.history
			?.filter((t) => t.role === "wisp")
			.map((t) => t.text)
			.join(" ") ?? "";
	let best: { label: string; detail: string; score: number } | undefined;
	const consider = (label: string, detail: string) => {
		const words = terms(detail);
		const count = [...query].filter((term) => words.has(term)).length;
		if (count < 2 && !(query.size === 1 && count === 1 && [...query][0]!.length >= 7)) return;
		const excerpt = brief(detail);
		const score = (count / Math.sqrt(6 + words.size)) * (previous.includes(excerpt) ? 0.25 : 1);
		if (!best || best.score < score) best = { label, detail: excerpt, score };
	};
	for (const p of linkableProjects(content.projects)) {
		for (const h of p.highlights) consider(p.title, h);
		consider(p.title, p.description);
	}
	for (const j of content.experience) consider(j.company, clean(j.summary));
	for (const chapter of content.story.chapters)
		for (const paragraph of chapter.paragraphs) consider(chapter.title, paragraph);
	if (!best) return undefined;
	return [line(sentence(best.label) + " Here's what he wrote. “" + best.detail + "”", "curious")];
}

function comparisonAnswer(content: PortfolioContent, question: string): FallbackLine[] | undefined {
	const projects = projectNamesInQuestion(content, question);
	if (
		projects.length < 2 ||
		!/\b(?:difference|different|between|compare|explain|versus|vs\.?|contrast)\b/i.test(question)
	)
		return undefined;
	const [first, second] = projects;
	const firstRole = clean(first.role);
	const secondRole = clean(second.role);
	const firstSummary = sentence(
		firstSentence(first.summary || first.description) || "one of his projects",
	);
	const secondSummary = sentence(
		firstSentence(second.summary || second.description) || "one of his projects",
	);
	return [
		line(
			`${clean(first.title)} is ${lowerFirst(firstSummary)}${firstRole ? ` His part was ${firstRole.toLowerCase()}.` : ""}`,
			"curious",
		),
		line(
			`${clean(second.title)} is ${lowerFirst(secondSummary)}${secondRole ? ` His part was ${secondRole.toLowerCase()}.` : ""}`,
			"proud",
		),
	];
}

function pageAnswer(
	content: PortfolioContent,
	question: string,
	path: string,
	continuity?: NotesContinuity,
): FallbackLine[] | undefined {
	if (
		!/\b(?:what(?:'s| is) (?:on|here)|what can i see|where am i|this page|look at next|what should i see next)\b/i.test(
			question,
		)
	)
		return undefined;
	const current = projectAt(content, path);
	if (current)
		return [
			line(
				`${clean(current.title)} is a ${clean(current.category)} case study. ${firstSentence(current.summary || current.description)}`,
				"curious",
			),
		];
	if (/\b(?:next|look at next|see next)\b/i.test(question) && continuity?.history?.length) {
		const previous = projectFromHistory(content, continuity.history);
		const next = linkableProjects(content.projects).find((project) => project !== previous);
		if (next)
			return [
				line(
					`Next, look at ${clean(next.title)}. ${firstSentence(next.summary || next.description)}`,
					"curious",
					[{ kind: "navigate", href: `/work/${projectSlug(next)}` }],
				),
			];
	}
	if (path === "/" || path === "")
		return [line("This is the home page. " + sentence(content.hero.eyebrow), "curious")];
	if (path === "/work")
		return [
			line("This is the work index, with products, open-source tools, and experiments.", "curious"),
		];
	if (path === "/story")
		return [line("This is his story. “" + brief(content.story.intro) + "”", "curious")];
	if (path === "/resume")
		return [
			line(
				clean(content.resume.summary) ||
					"This is the résumé, with the full career timeline and credentials.",
				"proud",
			),
		];
	return undefined;
}

function workAnswer(content: PortfolioContent, question: string): FallbackLine[] | undefined {
	if (
		!/\b(?:short version|kind(?:s)? of products?|what (?:kind|kinds|type|types) of (?:products?|software)|what does he build|what does he make|his work in a nutshell|what is his work)\b/i.test(
			question,
		)
	)
		return undefined;
	const summary = brief(clean(content.resume.summary));
	if (summary) return [line(`In his words, “${summary}”`, "proud")];
	const categories = new Set(linkableProjects(content.projects).map((project) => project.category));
	const kinds = [
		categories.has("product") ? "products" : "",
		categories.has("open-source") ? "open-source tools" : "",
		categories.has("experiment") ? "small experiments" : "",
	].filter(Boolean);
	return kinds.length ? [line(`He builds ${joinList(kinds)}.`, "proud")] : undefined;
}

function publicAnswer(content: PortfolioContent, question: string): FallbackLine[] | undefined {
	if (
		/\b(?:where (?:does|is) (?:he|sohel) (?:live|based|from)|where is (?:he|sohel) based|location|city|time ?zone)\b/i.test(
			question,
		)
	) {
		const location = clean(content.identity.location);
		const timezone = clean(content.identity.timezone);
		if (location || timezone) {
			return [
				line(
					`He's in ${[location, timezone && `the ${timezone} time zone`].filter(Boolean).join(", ")}.`,
					"neutral",
				),
			];
		}
	}
	if (
		/\b(?:writ(?:e|es|ing|ten)|writing|articles?|posts?|essays?|blog|read what he)\b/i.test(
			question,
		)
	) {
		const writing = content.writing.filter((item) => clean(item.title));
		if (writing.length) {
			const first = writing[0]!;
			return [
				line(
					`He writes about ${joinList(writing.slice(0, 3).map((item) => `“${clean(item.title)}”`))}.`,
					"curious",
					first.href.startsWith("/") && !first.href.startsWith("//")
						? [{ kind: "navigate", href: first.href }]
						: [],
				),
			];
		}
	}
	if (/\b(?:field notes|travel|trips?|places?|countries|visited)\b/i.test(question)) {
		const places = content.travel.entries.filter((entry) => entry.visibility === "public");
		if (places.length) {
			return [
				line(
					`His field notes include ${joinList(places.slice(0, 4).map((entry) => clean(entry.place)))}.`,
					"curious",
					[{ kind: "navigate", href: "/field-notes" }],
				),
			];
		}
	}
	if (/\b(?:credentials?|certificates?|degrees?|education|qualifications?)\b/i.test(question)) {
		const credentials = content.credentials.filter((item) => clean(item.title));
		if (credentials.length) {
			return [
				line(
					`His credentials include ${joinList(
						credentials
							.slice(0, 3)
							.map((item) => `${clean(item.title)} from ${clean(item.issuer)}`),
					)}.`,
					"proud",
				),
			];
		}
	}
	if (
		/\b(?:testimonials?|recommendations?|references?|feedback|what do people think)\b/i.test(
			question,
		)
	) {
		const testimonial = content.testimonials.find((item) => clean(item.quote));
		if (testimonial) {
			return [
				line(`${clean(testimonial.author)} says, “${brief(testimonial.quote, 180)}”`, "happy"),
			];
		}
	}
	return undefined;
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
	if (
		new RegExp(
			`\\b(who is|who's|introduce|about (${him})|tell me about (${him})|what does (he|${him}) do)\\b`,
			"i",
		).test(question)
	) {
		const role = clean(content.identity.role);
		const story = clean(content.hero.title);
		const lines = [
			line(
				role
					? `${name || "He"} is ${/^[aeiou]/i.test(role) ? "an" : "a"} ${role}.`
					: `${name || "He"} builds software.`,
				"proud",
				[{ kind: "show", target: "hero", path: "/" }],
			),
		];
		if (story) lines.push(line(`In his words, “${story}”`, "happy"));
		return lines;
	}
	return undefined;
}

function allowed(lines: FallbackLine[], allow: ActionAllowance): FallbackLine[] {
	return lines.map((item) => ({
		...item,
		actions: item.actions.filter((action) => actionAllowed(action, allow)),
	}));
}

function ownerNames(content: PortfolioContent): Set<string> {
	return new Set(significantWords(content.identity.name));
}

export function notesAnswer(
	content: PortfolioContent,
	settings: WispSettings,
	question: string,
	path: string,
	continuity?: NotesContinuity,
): FallbackLine[] {
	const words = new Set(significantWords(question, ownerNames(content)));
	const allow = allowanceFrom(settings);
	const named = namedProject(content, question);
	const lines =
		commandAnswer(question, path, allow) ??
		avoidAnswer(settings, words) ??
		preparedAnswer(settings, words) ??
		privacyAnswer(question) ??
		comparisonAnswer(content, question) ??
		(!named ? profileAnswer(content, question) : undefined) ??
		(!named ? workAnswer(content, question) : undefined) ??
		(!named ? pageAnswer(content, question, path, continuity) : undefined) ??
		(!named ? capabilityAnswer(content, question) : undefined) ??
		projectPartAnswer(content, question, path, named) ??
		projectAnswer(content, question, path, named, continuity) ??
		employerAnswer(content, question) ??
		factAnswer(settings, words) ??
		technologyAnswer(content, question) ??
		publicAnswer(content, question) ??
		evidenceAnswer(content, question, continuity) ??
		broadAnswer(content, question) ??
		fallbackAnswer(question, path, allow);
	return allowed(lines, allow);
}
