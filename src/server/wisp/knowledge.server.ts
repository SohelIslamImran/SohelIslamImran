import { caseDemo, caseMomentTarget } from "../../components/work/case-moments";
import {
	linkableProjects,
	projectLinks,
	projectMetrics,
	projectSlug,
} from "../../components/work/project-utils";
import { namesFrom } from "../../lib/wisp/names";
import type { WispContext } from "../../lib/wisp/protocol";
import type { PortfolioContent, ProfileLinkContent, ProjectContent } from "../../types/content";

/**
 * Wisp's knowledge is generated from the published portfolio document, the
 * same data the pages render. Editing content in the CMS updates what Wisp
 * knows; nothing is maintained twice. Drafts never reach this module.
 *
 * It comes in two layers, to keep every turn small:
 *   - `index`: everything on the site by name, a line or so each (who, roles,
 *     projects, pages, what can be shown). It sits in the stable system
 *     prompt, the same on every turn.
 *   - `entries`: the full detail of each thing (a project's story and links, a
 *     job's highlights, a chapter of the story). `detailsFor` picks the few a
 *     turn touches, by plain word matching on the question, the recent
 *     conversation and the page the visitor is on, and they ride on that
 *     turn's message.
 *
 * The content is written by the owner in the first person; Wisp speaks about
 * them in the third. The index says so.
 */

export interface KnowledgeEntry {
	id: string;
	/** Proper names that point straight at it (a project, a company, a platform), normalised. */
	names: string[];
	/** Technologies it involves, normalised: a question naming one may want it. */
	tech: string[];
	/** Broader words that point at it. */
	topic?: RegExp;
	/** Where the visitor is looking at it: a path, or a home section as `/#id`. */
	places: string[];
	/** The full detail. */
	text: string;
	/** Runs of related entries (story chapters) are capped per turn. */
	group?: string;
}

export interface WispProjectInfo {
	slug: string;
	title: string;
	summary: string;
	featured: boolean;
}

export interface WispKnowledge {
	/** The owner, as the rules and examples name them. */
	owner: { name: string; first: string; email: string; role: string; availability: string };
	/** Everything on the site by name: the stable part of the prompt. */
	index: string;
	/** Full details, picked per turn by `detailsFor`. */
	entries: KnowledgeEntry[];
	/** Paths Wisp may open. */
	paths: Set<string>;
	/** Section ids on the home page Wisp may show. */
	sections: Set<string>;
	/** Project slugs (cards on /work, case studies at /work/<slug>). */
	projects: Set<string>;
	/** Each project's case study parts, as `data-wisp-target` names. */
	parts: Map<string, string[]>;
	/** Linkable projects, in index order. */
	projectList: WispProjectInfo[];
	/** Names a visitor may say aloud (the owner's, employers', projects'), for `names.ts`. */
	names: string[];
	/** The owner's, employers' and projects' names, whole, as the site spells them. */
	properNames: string[];
	/** Names and terms speech recognition should expect: `properNames`, then the main technologies. */
	vocabulary: string[];
}

/** At most this much detail rides on one turn. */
export const DETAILS_CHARS = 3_000;
/** At most this many story chapters per turn. */
const GROUP_MAX = 3;

const HOME_SECTIONS: Record<string, string | ((content: PortfolioContent) => string)> = {
	"at-a-glance": "what he's doing now, numbers, a live demo",
	work: (content) => {
		const featured = linkableProjects(content.projects).filter((project) => project.featured);
		return featured.length ? `${featured.length} featured project cards` : "featured project cards";
	},
	experience: "career timeline",
	"how-i-work": "capabilities and tools",
	background: "background and quick facts",
	contact: "email and profiles",
};

/** Whether the route shows a case study's part: see `src/routes/work_.$slug.tsx`. */
function projectParts(project: ProjectContent, others: number): string[] {
	const parts = ["project-title", "project-poster", "project-facts"];
	if (projectLinks(project).length) parts.push("project-links");
	if (project.description.trim()) parts.push("project-overview");
	// The interactive middle: the project's own demo where it has one, else the stack diagram.
	parts.push(caseMomentTarget(caseDemo(project) ?? "anatomy"));
	if (projectMetrics(project).length) parts.push("project-numbers");
	if (others > 0) parts.push("project-next");
	return parts;
}

const clean = (value: string | undefined) => (value ?? "").replace(/\s+/g, " ").trim();
/** Items joined with semicolons, each without its own full stop ("a; b", never "a.; b."). */
const list = (items: readonly (string | undefined)[]) =>
	items
		.map((item) => clean(item).replace(/(?<!\.)\.$/, ""))
		.filter(Boolean)
		.join("; ");

/** One sentence: a stop added only when the text has none ("Title. Intro", never "Title.. Intro"). */
function sentence(text: string | undefined): string {
	const value = clean(text);
	if (!value) return "";
	return /[.!?…:]["'”’)]*$/.test(value) ? value : `${value}.`;
}
const sentences = (...parts: (string | undefined)[]) =>
	parts.map(sentence).filter(Boolean).join(" ");

/** The first sentence of a text. */
function firstSentence(text: string | undefined): string {
	const value = clean(text);
	return value.match(/^.+?[.!?](?=\s|$)/)?.[0] ?? value;
}

/** A URL without its scheme, `www.` or trailing slash, as a compact reference. */
function shortUrl(href: string): string {
	return href
		.trim()
		.replace(/^mailto:/i, "")
		.replace(/^https?:\/\//i, "")
		.replace(/^www\./i, "")
		.replace(/\/$/, "");
}

/** Lower case, accents gone, words separated by single spaces (keeps `+ # .` inside words). */
export function normalise(text: string): string {
	return ` ${text
		.toLowerCase()
		.normalize("NFKD")
		.replace(/[̀-ͯ]/g, "")
		.replace(/[^a-z0-9+#.\s-]/g, " ")
		.replace(/(^|\s)[.-]+|[.-]+(?=\s|$)/g, " ")
		.replace(/-/g, " ")
		.replace(/\s+/g, " ")
		.trim()} `;
}

/** A name or term as matched: normalised, without the padding. */
const term = (text: string) => normalise(text).trim();

/** Whether a normalised text says this normalised phrase as whole words. */
function says(text: string, phrase: string): boolean {
	return phrase.length > 1 && text.includes(` ${phrase} `);
}

/** Technology names worth matching: two-letter ones ("Go") collide with words unless they carry symbols ("C#"). */
function techTerms(items: readonly string[]): string[] {
	return [
		...new Set(
			items
				.map(clean)
				.filter((value) => value.length >= 3 || /[^a-z]/i.test(value))
				.flatMap((value) => [
					term(value),
					...value
						.split(/\s*\/\s*/)
						.slice(1)
						.map(term),
				]),
		),
	].filter((value) => value.length > 1);
}

export function buildKnowledge(content: PortfolioContent): WispKnowledge {
	const { identity } = content;
	const name = clean(identity.name) || "the owner";
	const first = name.split(" ")[0]!;
	const email = clean(identity.email || content.contact.email);
	const role = clean(identity.role);
	const availability = clean(identity.availability);
	const entries: KnowledgeEntry[] = [];
	const index: string[] = [];
	const projects = linkableProjects(content.projects);

	// ── Who ──────────────────────────────────────────────────────────────
	index.push(
		`Written by ${first} in the first person: "I" means ${first}. This is an index; DETAILS sent with a question add more.`,
	);
	index.push(
		sentences(
			`${name}: ${role || "builds software"}`,
			availability && `Availability: ${availability}`,
			email && `Email: ${email}`,
			clean(identity.location) &&
				`Lives in ${clean(identity.location)}${identity.timezone ? ` (time zone ${clean(identity.timezone)})` : ""}`,
		),
	);
	if (clean(content.hero.title)) index.push(`In one line: ${sentence(content.hero.title)}`);
	if (content.hero.metrics.length) {
		index.push(`Numbers: ${list(content.hero.metrics.map((m) => `${m.label}: ${m.value}`))}.`);
	}
	const facts = content.about.facts.map((f) => `${clean(f.label)}: ${clean(f.value)}`);
	if (clean(content.about.title) || facts.length) {
		index.push(`About: ${sentences(content.about.title, facts.length ? list(facts) : "")}`);
	}
	entries.push({
		id: "about",
		names: [],
		tech: [],
		topic:
			/\b(about|who is|who's|introduce|yourself|himself|self taught|values|philosophy|approach|care about|cares|believe|personality|what kind|how does he (think|work)|hero|tagline)\b/,
		places: ["/#background", "/#at-a-glance"],
		text: `About ${first}: ${sentences(content.hero.title, content.hero.intro, ...content.about.paragraphs)}`,
	});

	// ── Experience, one entry per employer ──────────────────────────────
	if (content.experience.length) {
		index.push(
			`Experience (newest first): ${list(
				content.experience.map(
					(job) =>
						`${clean(job.role)}, ${clean(job.company)}, ${clean(job.period)}${job.current ? " (current)" : ""}`,
				),
			)}.`,
		);
	}
	const employers = [
		...new Set(content.experience.map((job) => clean(job.company)).filter(Boolean)),
	];
	for (const company of employers) {
		const jobs = content.experience.filter((job) => clean(job.company) === company);
		entries.push({
			id: `job:${term(company)}`,
			names: [term(company)],
			tech: techTerms(jobs.flatMap((job) => job.technologies)),
			topic: jobs.some((job) => job.current)
				? /\b(experience|career|worked|work history|jobs?|employ\w*|compan(y|ies)|roles?|positions?|currently|right now|nowadays|day job|lead\w*|promot\w*|team)\b/
				: /\b(experience|career|worked|work history|jobs?|employ\w*|compan(y|ies)|before|earlier|first job|previous\w*)\b/,
			places: ["/#experience", "/resume"],
			text: jobs
				.map(
					(job) =>
						`${clean(job.role)} at ${company}, ${clean(job.period)}${job.current ? " (current)" : ""}: ${sentences(
							job.summary,
							job.highlights.length ? `Highlights: ${list(job.highlights)}` : "",
							job.technologies.length ? `Tech: ${list(job.technologies)}` : "",
						)}`,
				)
				.join("\n"),
		});
	}

	// ── Projects ────────────────────────────────────────────────────────
	const paths = new Set(["/", "/work", "/story", "/resume", "/links", "/field-notes"]);
	const slugs = new Set<string>();
	const parts = new Map<string, string[]>();
	const projectList: WispProjectInfo[] = [];
	if (projects.length) index.push("Projects [page · card]:");
	for (const project of projects) {
		const slug = projectSlug(project);
		const path = `/work/${slug}`;
		const title = clean(project.title);
		paths.add(path);
		slugs.add(slug);
		parts.set(slug, projectParts(project, projects.length - 1));
		const summary = clean(project.summary) || firstSentence(project.description);
		projectList.push({ slug, title, summary, featured: !!project.featured });
		index.push(
			`- ${title} [${path} · project:${slug}] ${project.category}, ${clean(project.year)}${clean(project.status) ? `, ${clean(project.status)}` : ""}${project.featured ? ", featured" : ""}: ${sentence(summary)}`,
		);
		const links = projectLinks(project).map((link) => `${link.kind} ${shortUrl(link.href)}`);
		const metrics = projectMetrics(project).map((m) => `${m.label}: ${m.value}`);
		const titleWords = title.split(/\s+/);
		entries.push({
			id: `project:${slug}`,
			names: [
				...new Set(
					[
						term(title),
						term(slug),
						// A one-word title is matched alone ("Kuno"); a long one also by its distinctive words.
						...(titleWords.length > 1 ? [] : [term(title.replace(/\.[a-z]+$/i, ""))]),
					].filter((value) => value.length >= 3),
				),
			],
			tech: techTerms(project.tags),
			places: [path],
			text: [
				`${title} [${path}]: ${sentences(
					`${project.category}, ${clean(project.year)}${clean(project.status) ? `, ${clean(project.status)}` : ""}`,
					clean(project.role) && `His role: ${clean(project.role)}`,
					project.summary,
					project.description,
				)}`,
				project.highlights.length ? `Highlights: ${list(project.highlights)}.` : "",
				metrics.length ? `Numbers: ${list(metrics)}.` : "",
				project.tags.length ? `Stack: ${list(project.tags)}.` : "",
				links.length ? `Links: ${list(links)}.` : "",
				`Page parts: ${parts.get(slug)!.join(", ")}.`,
			]
				.filter(Boolean)
				.join("\n"),
		});
	}

	// ── How he works ────────────────────────────────────────────────────
	if (content.capabilities.length) {
		index.push(`How he works: ${list(content.capabilities.map((c) => c.title))}.`);
	}
	for (const [n, capability] of content.capabilities.entries()) {
		entries.push({
			id: `capability:${n}`,
			names: [],
			tech: techTerms(capability.tools),
			topic: new RegExp(
				`\\b(skills?|stack|tech\\w*|tools?|languages?|frameworks?|good at|strengths?|speciali[sz]\\w*|expert\\w*|how (does )?he work${titleTopics(capability.title)})\\b`,
			),
			places: ["/#how-i-work"],
			text: `${clean(capability.title)}: ${sentences(capability.description, `Tools: ${list(capability.tools)}`)}`,
		});
	}

	// ── Story ───────────────────────────────────────────────────────────
	const story = content.story;
	if (story.chapters.length || clean(story.title)) {
		index.push(
			`Story (/story): ${sentences(story.title, story.chapters.length ? `Chapters: ${list(story.chapters.map((c) => `${clean(c.eyebrow)}, ${clean(c.title).replace(/\.$/, "")}`))}` : "")}`,
		);
	}
	const storyTopic =
		/\b(story|start\w*|began|begin\w*|learn\w*|first (code|computer|job|line)|journey|how did he|school|exams?|family|phone|grew|grow\w*|path|became|self taught|origin\w*)\b/;
	/** The employers a line of the story names. */
	const employersIn = (line: string) => employers.filter((company) => line.includes(company));
	for (const [n, chapter] of story.chapters.entries()) {
		entries.push({
			id: `story:${n}`,
			names: employersIn(clean(chapter.eyebrow)).map(term),
			tech: [],
			topic:
				n === 0
					? storyTopic
					: new RegExp(`${storyTopic.source}|\\b(${yearsIn(chapter.eyebrow)})\\b`),
			places: ["/story"],
			group: "story",
			text: `Story, ${clean(chapter.eyebrow)}: ${sentences(chapter.title, ...chapter.paragraphs)}`,
		});
	}

	// ── What people said, credentials, writing, field notes ─────────────
	const testimonials = content.testimonials.filter((t) => clean(t.quote));
	if (testimonials.length) {
		index.push(
			`Said about him: ${list(testimonials.map((t) => `${clean(t.author)}, ${clean(t.role)}`))} (quotes in DETAILS).`,
		);
		entries.push({
			id: "testimonials",
			names: testimonials.flatMap((t) => [term(t.author)]).filter((value) => value.length >= 3),
			tech: [],
			topic:
				/\b(said|says|testimonials?|recommend\w*|reviews?|feedback|reputation|people think|colleagues?|clients?|references?|vouch|praise)\b/,
			places: [],
			text: `What people said: ${testimonials.map((t) => `"${clean(t.quote)}" (${clean(t.author)}, ${clean(t.role)})`).join(" ")}`,
		});
	}
	if (content.credentials.length) {
		index.push(
			`Credentials: ${list(content.credentials.map((c) => `${clean(c.title)} (${clean(c.issuer)}, ${clean(c.issuedAt)})`))}.`,
		);
	}
	if (content.writing.length) {
		index.push(
			`Writing: ${list(content.writing.map((w) => `"${clean(w.title)}" (${clean(w.publishedAt)})`))}.`,
		);
		entries.push({
			id: "writing",
			names: content.writing.map((w) => term(w.title)),
			tech: [],
			topic: /\b(writ(e|es|ing|ten)|wrote|blog\w*|articles?|posts?|essays?|read)\b/,
			places: [],
			text: `Writing: ${content.writing.map((w) => `"${clean(w.title)}" (${clean(w.publishedAt)}${w.readingTime ? `, ${clean(w.readingTime)}` : ""}): ${sentence(w.excerpt)}`).join(" ")}`,
		});
	}
	const places = content.travel.entries.filter((e) => e.visibility === "public");
	index.push(
		places.length
			? `Field notes (/field-notes): ${list(places.map((e) => `${clean(e.place)}, ${clean(e.region)}`))}.`
			: "Field notes (/field-notes): none published yet.",
	);
	if (places.length) {
		entries.push({
			id: "travel",
			names: places.map((e) => term(e.place)),
			tech: [],
			topic: /\b(travel\w*|field notes|places?|visited|trips?|countr(y|ies)|been to)\b/,
			places: ["/field-notes"],
			text: `Field notes: ${places.map((e) => `${clean(e.place)}, ${clean(e.region)} (${clean(e.season)}): ${sentence(e.summary)}`).join(" ")}`,
		});
	}

	// ── Contact and profiles ────────────────────────────────────────────
	const profiles = (
		content.profileLinks.length
			? content.profileLinks
			: content.social.map((link, n): ProfileLinkContent => ({
					...link,
					id: `social-${n}`,
					kind: "social",
				}))
	).filter((link) => clean(link.href) && link.kind !== "story" && link.kind !== "contact");
	if (profiles.length) {
		index.push(`Profiles (/links): ${list(profiles.map((link) => link.platform || link.label))}.`);
		entries.push({
			id: "profiles",
			// X is still called Twitter out loud.
			names: profiles.flatMap((link) =>
				term(link.platform) === "x" ? ["x", "twitter"] : [term(link.platform)],
			),
			tech: [],
			topic: /\b(profiles?|social|online|links?|follow|accounts?|handle|username)\b/,
			places: ["/links", "/#contact"],
			text: `Profiles: ${profiles
				.map((link) => {
					const handle = clean(link.handle) || clean(link.label);
					return `${clean(link.platform) || handle}${handle && handle !== clean(link.platform) ? ` (${handle})` : ""}${link.description ? `: ${sentence(link.description)}` : "."}`;
				})
				.join(" ")}`,
		});
	}
	entries.push({
		id: "contact",
		names: [],
		tech: [],
		topic:
			/\b(contact\w*|e ?mail|reach|get in touch|message|hire|hiring|availab\w*|freelanc\w*|consult\w*|work with|collaborat\w*|respon\w*)\b/,
		places: ["/#contact"],
		text: `Contact: ${sentences(
			email && `Email ${email}`,
			availability && `Availability: ${availability}`,
			content.contact.title,
			content.contact.intro,
			content.contact.responseTime,
			content.resume.summary && `Résumé summary: ${clean(content.resume.summary)}`,
		)}`,
	});

	// ── Where things are ────────────────────────────────────────────────
	const pageLabels: Record<string, string> = {
		"/": "home",
		"/work": "all projects",
		"/story": "his story",
		"/resume": "résumé",
		"/links": "profiles and links",
		"/field-notes": "field notes",
	};
	index.push(
		`PAGES for [[open:...]]: ${list(Object.entries(pageLabels).map(([path, label]) => `${path} ${label}`))}; and each project's page.`,
	);
	index.push(
		`SHOW OR PERCH names: home sections ${list(
			Object.entries(HOME_SECTIONS).map(
				([id, label]) => `${id} (${typeof label === "function" ? label(content) : label})`,
			),
		)}; hero (headline, portrait); stack-trace (the "one request, six layers" demo); contact-email (his email address); project:<slug> (a card on /work). On a project page only: project-title, project-poster, project-facts, project-links, project-overview, project-demo (its interactive part), project-numbers, project-next.`,
	);

	const names = namesFrom([
		identity.name,
		...content.experience.map((job) => job.company),
		...projects.map((project) => project.title),
	]);
	const properNames = [
		...new Set(
			[name, first, ...employers, ...projects.map((project) => clean(project.title))].filter(
				Boolean,
			),
		),
	];
	return {
		owner: { name, first, email, role, availability },
		index: index.filter(Boolean).join("\n"),
		entries,
		paths,
		sections: new Set(Object.keys(HOME_SECTIONS)),
		projects: slugs,
		parts,
		projectList,
		names,
		properNames,
		vocabulary: [...new Set([...properNames, ...topTech(content)])],
	};
}

/** Distinctive words of a capability title as extra topic words ("Mobile apps, down to native code" → mobile|apps|native|code). */
function titleTopics(title: string): string {
	const words = term(title)
		.split(" ")
		.filter((word) => word.length >= 4 && !/^(and|with|down|from|into|that|have)$/.test(word));
	return words.length ? `|${words.map(escapeRegExp).join("|")}` : "";
}

/** Text as a literal inside a regular expression: every character the syntax gives a meaning is escaped. */
function escapeRegExp(text: string): string {
	return text.replace(/[\\^$.*+?()[\]{}|]/g, "\\$&");
}

/** The years in a chapter's eyebrow ("2021 — Jan 2024 · Tilleli" → 2021|2024), or a word that never matches. */
function yearsIn(eyebrow: string): string {
	const years = eyebrow.match(/\b(19|20)\d{2}\b/g);
	return years?.length ? years.join("|") : "\\u0000";
}

/** The technologies the content names most often, most first. */
function topTech(content: PortfolioContent, max = 12): string[] {
	const counts = new Map<string, { name: string; count: number }>();
	const add = (value: string) => {
		const name = clean(value);
		if (name.length < 3 || name.includes(" ")) return;
		const key = name.toLowerCase();
		const seen = counts.get(key) ?? { name, count: 0 };
		seen.count++;
		counts.set(key, seen);
	};
	for (const job of content.experience) job.technologies.forEach(add);
	for (const project of content.projects) project.tags.forEach(add);
	for (const capability of content.capabilities) capability.tools.forEach(add);
	return [...counts.values()]
		.sort((a, b) => b.count - a.count)
		.slice(0, max)
		.map(({ name }) => name);
}

const cache = new WeakMap<object, WispKnowledge>();

/** Content objects are cached per revision by the storage layer; memoise per object. */
export function knowledgeFor(content: PortfolioContent): WispKnowledge {
	let knowledge = cache.get(content);
	if (!knowledge) {
		knowledge = buildKnowledge(content);
		cache.set(content, knowledge);
	}
	return knowledge;
}

/** Names a visitor may say aloud, for putting misheard ones right (`names.ts`). */
export function spokenNames(content: PortfolioContent): string[] {
	return knowledgeFor(content).names;
}

/** Questions that come from someone hiring: Wisp answers in its concise mode. */
export const HIRING =
	/\b(hire|hiring|recruit\w*|candidate|opening|vacanc\w*|salary|rates?|availab\w*|notice period|start date|interview\w*|contract\w*|freelanc\w*|full[- ]time|part[- ]time|relocat\w*|visa|for hire|good fit|open to (work|offers|roles|new)|looking for (a )?(job|work|role))\b/i;

/** Questions after the best of something: the favourite project answers them. */
const FAVORITE =
	/\b(best|favou?rites?|proudest|coolest|top|most (impressive|interesting|proud)|recommend|should i (see|look))\b/i;

export interface DetailsRequest {
	question: string;
	/** Wisp's favourite project's slug: a question about the best or favourite work gets its details. */
	favorite?: string | undefined;
	/** Recent conversation, newest last. */
	history: readonly { text: string }[];
	context: Pick<WispContext, "path" | "section">;
}

/**
 * The details a turn needs, by plain word matching (no embeddings): what the
 * question names (a project, an employer, a platform, a technology) or asks
 * about (experience, skills, the story, contact), what the last few lines of
 * the conversation named ("tell me more"), and what the visitor is looking
 * at. Best first, within `DETAILS_CHARS`.
 */
export function detailsFor(knowledge: WispKnowledge, request: DetailsRequest): string {
	const question = normalise(request.question);
	const recent = normalise(
		request.history
			.slice(-4)
			.map((item) => item.text)
			.join(" \n "),
	);
	const { path, section } = request.context;
	const here = new Set([path, ...(path === "/" && section ? [`/#${section}`] : [])]);
	const hiring = HIRING.test(request.question);
	const favorite = !!request.favorite && FAVORITE.test(request.question);
	const scored = knowledge.entries
		.map((entry, order) => {
			let score = 0;
			if (entry.names.some((name) => says(question, name))) score += 6;
			if (entry.topic?.test(question)) score += 4;
			const tech = entry.tech.filter((name) => says(question, name)).length;
			if (tech) score += 2 + Math.min(tech, 2);
			if (entry.places.some((place) => here.has(place))) score += 3;
			if (entry.names.some((name) => says(recent, name))) score += 2;
			if (hiring && (entry.id === "contact" || entry.id === "testimonials")) score += 4;
			if (hiring && entry.id.startsWith("job:") && entry.topic?.source.includes("currently"))
				score += 4;
			if (favorite && entry.id === `project:${request.favorite}`) score += 4;
			return { entry, order, score };
		})
		.filter(({ score }) => score >= 2)
		.sort((a, b) => b.score - a.score || a.order - b.order);

	const out: string[] = [];
	const groups = new Map<string, number>();
	let used = 0;
	for (const { entry } of scored) {
		if (entry.group) {
			const count = groups.get(entry.group) ?? 0;
			if (count >= GROUP_MAX) continue;
			groups.set(entry.group, count + 1);
		}
		if (used + entry.text.length > DETAILS_CHARS) continue;
		used += entry.text.length + 1;
		out.push(entry.text);
	}
	return out.join("\n");
}
