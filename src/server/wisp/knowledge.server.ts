import {
	linkableProjects,
	projectLinks,
	projectMetrics,
	projectSlug,
} from "../../components/work/project-utils";
import { namesFrom } from "../../lib/wisp/names";
import type { ProjectContent } from "../../types/content";
import type { PortfolioContent } from "../../types/content";

/**
 * Wisp's knowledge is generated from the published portfolio document, the
 * same data the pages render. Editing content in the CMS updates what Wisp
 * knows; nothing is maintained twice. Drafts never reach this module.
 */

export interface WispKnowledge {
	sheet: string;
	/** Paths Wisp may open. */
	paths: Set<string>;
	/** Section ids on the home page Wisp may show. */
	sections: Set<string>;
	/** Project slugs (cards on /work, case studies at /work/<slug>). */
	projects: Set<string>;
}

const PAGES: Record<string, string> = {
	"/": "home",
	"/work": "all projects",
	"/story": "Sohel's story, how he started",
	"/resume": "résumé",
	"/links": "profiles and links",
	"/field-notes": "travel field notes",
};

const HOME_SECTIONS: Record<string, string> = {
	"at-a-glance": "what he's doing now, numbers, and a live team-invite demo",
	work: "his three featured projects as cards",
	experience: "career timeline",
	"how-i-work": "how he works, his capabilities and tools",
	background: "background and quick facts",
	contact: "how to reach him, with his email and profiles",
};

/** The parts of a case study page, as `data-wisp-target` names (see `src/routes/work_.$slug.tsx`). */
function projectParts(project: ProjectContent): string[] {
	const parts = ["project-title", "project-poster", "project-facts"];
	if (projectLinks(project).length) parts.push("project-links");
	if (project.description.trim()) parts.push("project-overview");
	parts.push(
		project.id === "ghosttime"
			? "project-try-it"
			: project.id === "expo-in-app-updates"
				? "project-how-it-works"
				: "project-anatomy",
	);
	if (projectMetrics(project).length) parts.push("project-numbers");
	return parts;
}

const clean = (value: string | undefined) => (value ?? "").replace(/\s+/g, " ").trim();
const list = (items: readonly (string | undefined)[]) =>
	items.map(clean).filter(Boolean).join("; ");

export function buildKnowledge(content: PortfolioContent): WispKnowledge {
	const lines: string[] = [];
	const push = (line: string) => {
		if (clean(line)) lines.push(line);
	};
	const { identity } = content;

	push(`# ${clean(identity.name) || "Sohel Islam Imran"}`);
	push(`Role: ${clean(identity.role)}`);
	push(`Availability: ${clean(identity.availability) || "not stated"}`);
	push(`Lives in: ${clean(identity.location)} (time zone ${clean(identity.timezone)})`);
	push(`Email: ${clean(identity.email || content.contact.email)}`);
	push(`Hero: ${clean(content.hero.title)} ${clean(content.hero.intro)}`);
	if (content.hero.metrics.length) {
		push(`Numbers: ${list(content.hero.metrics.map((m) => `${m.label}: ${m.value}`))}`);
	}

	push("\n## About");
	push(clean(content.about.title));
	for (const paragraph of content.about.paragraphs) push(clean(paragraph));
	if (content.about.facts.length) {
		push(`Facts: ${list(content.about.facts.map((f) => `${f.label}: ${f.value}`))}`);
	}

	push("\n## Experience (newest first)");
	for (const job of content.experience) {
		push(
			`- ${clean(job.role)} at ${clean(job.company)}, ${clean(job.period)}${job.current ? " (current)" : ""}. ${clean(job.summary)}`,
		);
		if (job.highlights.length) push(`  Highlights: ${list(job.highlights)}`);
		if (job.technologies.length) push(`  Tech: ${list(job.technologies)}`);
	}

	push("\n## Projects (open with path)");
	const projects = linkableProjects(content.projects);
	const paths = new Set(Object.keys(PAGES));
	const slugs = new Set<string>();
	for (const project of projects) {
		const slug = projectSlug(project);
		const path = `/work/${slug}`;
		paths.add(path);
		slugs.add(slug);
		push(
			`- ${clean(project.title)} [${path}] ${project.category}, ${clean(project.year)}, ${clean(project.status)}. Role: ${clean(project.role)}. ${clean(project.summary)} ${clean(project.description)}`,
		);
		if (project.highlights.length) push(`  Highlights: ${list(project.highlights)}`);
		if (project.metrics?.length) {
			push(`  Metrics: ${list(project.metrics.map((m) => `${m.label}: ${m.value}`))}`);
		}
		if (project.tags.length) push(`  Tags: ${list(project.tags)}`);
		push(`  Card: project:${slug}. Page parts: ${projectParts(project).join(", ")}`);
	}

	if (content.capabilities.length) {
		push("\n## How he works");
		for (const capability of content.capabilities) {
			push(
				`- ${clean(capability.title)}: ${clean(capability.description)} Tools: ${list(capability.tools)}`,
			);
		}
	}

	const testimonials = content.testimonials.filter((t) => clean(t.quote));
	if (testimonials.length) {
		push("\n## What people said");
		for (const t of testimonials) {
			push(`- "${clean(t.quote)}" (${clean(t.author)}, ${clean(t.role)})`);
		}
	}

	if (content.credentials.length) {
		push("\n## Credentials");
		push(list(content.credentials.map((c) => `${c.title}, ${c.issuer}, ${c.issuedAt}`)));
	}

	if (content.writing.length) {
		push("\n## Writing");
		push(list(content.writing.map((w) => `${w.title} (${w.publishedAt})`)));
	}

	push("\n## Story");
	push(`${clean(content.story.title)}. ${clean(content.story.intro)}`);
	for (const chapter of content.story.chapters) {
		push(
			`- ${clean(chapter.eyebrow)}: ${clean(chapter.title)}. ${chapter.paragraphs.map(clean).join(" ")}`,
		);
	}

	const places = content.travel.entries.filter((e) => e.visibility === "public");
	if (places.length) {
		push("\n## Field notes (places visited)");
		push(list(places.map((e) => `${e.place}, ${e.region} (${e.season}): ${e.summary}`)));
	}

	push("\n## Contact and profiles");
	push(
		`${clean(content.contact.title)} ${clean(content.contact.intro)} ${clean(content.contact.responseTime)}`,
	);
	push(
		list(
			content.profileLinks
				.filter((l) => clean(l.href))
				.map((l) => `${clean(l.label || l.platform)}${l.handle ? ` (${clean(l.handle)})` : ""}`),
		),
	);
	if (clean(content.resume.summary)) push(`Résumé summary: ${clean(content.resume.summary)}`);

	push("\n## Pages you can open with [[open:path]]");
	push(list(Object.entries(PAGES).map(([path, label]) => `${path} = ${label}`)));
	push("\n## Things you can show with [[show:name]]");
	push(
		`Home page sections: ${list(Object.entries(HOME_SECTIONS).map(([id, label]) => `${id} = ${label}`))}`,
	);
	push(
		"Home page parts: hero = his opening headline and portrait; stack-trace = the interactive 'one request, six layers' demo in the hero; contact-email = his email address.",
	);
	push(
		"Project cards: project:<slug> (listed with each project above) glows that project's card on the work page.",
	);
	push(
		"Case study parts, on a project page only (open it first in the same reply): project-title, project-poster = the big tilting poster, project-facts = role, period, status, and stack, project-links = package, source, or site links, project-overview, project-try-it = ghosttime's playable replay, project-how-it-works = the expo-in-app-updates diagram, project-anatomy = where it sits in the six layers, project-numbers = stars and downloads, project-next = the next project.",
	);

	return {
		sheet: lines.join("\n"),
		paths,
		sections: new Set(Object.keys(HOME_SECTIONS)),
		projects: slugs,
	};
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
	return namesFrom([
		content.identity.name,
		...content.experience.map((job) => job.company),
		...linkableProjects(content.projects).map((project) => project.title),
	]);
}
