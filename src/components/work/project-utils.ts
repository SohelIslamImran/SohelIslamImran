import { PROJECT_CATEGORIES, type ProjectCategory, type ProjectContent } from "../../types/content";

export const workGroups = ["all", ...PROJECT_CATEGORIES] as const;
export type WorkGroup = (typeof workGroups)[number];

export const workGroupLabels: Record<WorkGroup, string> = {
	all: "All work",
	product: "Products",
	"open-source": "Open source",
	experiment: "Experiments",
};

export const workGroupDescriptions: Record<WorkGroup, string> = {
	all: "Everything I can show, from a B2B platform to a terminal animation.",
	product: "Products built for real users, shipped and in progress.",
	"open-source":
		"Code anyone can read: an Expo module other teams install, plus apps and a site I build in my own time.",
	experiment: "Small projects where I try an idea.",
};

export const categoryLabels: Record<ProjectCategory, string> = {
	product: "Product",
	"open-source": "Open source",
	experiment: "Experiment",
};

export function orderProjects(projects: readonly ProjectContent[]): ProjectContent[] {
	return PROJECT_CATEGORIES.flatMap((category) =>
		projects.filter((project) => project.category === category),
	);
}

export function projectSlug(project: ProjectContent): string {
	return project.slug.trim();
}

export function linkableProjects(projects: readonly ProjectContent[]): ProjectContent[] {
	const seen = new Set<string>();
	return orderProjects(projects).filter((project) => {
		const slug = projectSlug(project);
		if (!slug || !project.title.trim() || seen.has(slug)) return false;
		seen.add(slug);
		return true;
	});
}

export function findProjectBySlug(
	projects: readonly ProjectContent[],
	slug: string,
): ProjectContent | undefined {
	const wanted = slug.trim();
	if (!wanted) return undefined;
	return linkableProjects(projects).find((project) => projectSlug(project) === wanted);
}

export function projectsInGroup(
	projects: readonly ProjectContent[],
	slug: string,
	group: WorkGroup = "all",
): ProjectContent[] {
	const list = linkableProjects(projects);
	if (group === "all") return list;
	const scoped = list.filter((project) => project.category === group);
	return scoped.some((project) => projectSlug(project) === slug.trim()) ? scoped : list;
}

export function adjacentProjects(
	projects: readonly ProjectContent[],
	slug: string,
	group: WorkGroup = "all",
): { previous?: ProjectContent; next?: ProjectContent } {
	const list = projectsInGroup(projects, slug, group);
	const index = list.findIndex((project) => projectSlug(project) === slug.trim());
	if (index === -1 || list.length < 2) return {};
	return {
		previous: list[(index - 1 + list.length) % list.length],
		next: list[(index + 1) % list.length],
	};
}

const cautionaryStatus =
	/\b(?:archived|deprecated|discontinued|draft|experimental|inactive|in development|prototype|unmaintained|unstable)\b/i;
const liveStatus = /\b(?:current|live|active|maintained|shipped|released|production)\b/i;

const endedStatus = /\b(?:closed|retired|shut down)\b/i;

export type StatusTone = "neutral" | "signal" | "success";

export function statusTone(status: string): StatusTone {
	if (endedStatus.test(status)) return "neutral";
	if (cautionaryStatus.test(status)) return "signal";
	if (liveStatus.test(status)) return "success";
	return "neutral";
}

export interface ProjectLink {
	kind: "site" | "package" | "source";
	label: string;
	href: string;
	external: boolean;
}

function isWebHref(href: string) {
	return /^(?:https?:)?\/\//i.test(href);
}

function isSafeHref(href: string) {
	return (
		isWebHref(href) || (href.startsWith("/") && !href.startsWith("//")) || /^mailto:/i.test(href)
	);
}

const packageHosts = /(?:^|\.)(?:npmjs\.com|npmjs\.org|jsr\.io|pypi\.org|crates\.io|pub\.dev)$/i;

function hostOf(href: string) {
	try {
		return new URL(href, "https://example.invalid").hostname;
	} catch {
		return "";
	}
}

export function projectLinks(project: ProjectContent): ProjectLink[] {
	const links: ProjectLink[] = [];
	const href = project.href?.trim();
	if (href && isSafeHref(href)) {
		const isPackage = packageHosts.test(hostOf(href));
		links.push({
			kind: isPackage ? "package" : "site",
			label: isPackage ? "Open package" : "Visit site",
			href,
			external: isWebHref(href),
		});
	}
	const repository = project.repository?.trim();
	if (repository && isSafeHref(repository) && repository !== href) {
		links.push({
			kind: "source",
			label: "View source",
			href: repository,
			external: isWebHref(repository),
		});
	}
	return links;
}

export function projectLinkName(link: ProjectLink, title: string) {
	return `${link.label} for ${title.trim() || "this project"}${link.external ? " (opens in a new tab)" : ""}`;
}

export function nonEmpty(values: readonly string[] | undefined): string[] {
	return (values ?? []).map((value) => value.trim()).filter(Boolean);
}

export function projectMetrics(project: ProjectContent) {
	return (project.metrics ?? [])
		.map((metric) => ({ ...metric, value: metric.value.trim(), label: metric.label.trim() }))
		.filter((metric) => metric.value && metric.label);
}

export function hashString(value: string): number {
	let hash = 0x811c9dc5;
	for (let index = 0; index < value.length; index += 1) {
		hash ^= value.charCodeAt(index);
		hash = Math.imul(hash, 0x01000193);
	}
	return hash >>> 0;
}

export function seededRandom(seed: number): () => number {
	let state = seed >>> 0;
	return () => {
		state = (state + 0x6d2b79f5) >>> 0;
		let t = state;
		t = Math.imul(t ^ (t >>> 15), t | 1);
		t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
}

export function monogram(title: string): string {
	const words = title
		.replace(/[^\p{Letter}\p{Number}]+/gu, " ")
		.trim()
		.split(/\s+/)
		.filter(Boolean);
	if (words.length === 0) return "··";
	if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
	return `${words[0][0]}${words[1][0]}`.toUpperCase();
}
