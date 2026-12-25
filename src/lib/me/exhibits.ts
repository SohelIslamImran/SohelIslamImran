import type { PortfolioContent, ProjectContent } from "../../types/content";
import type { WispAction } from "../wisp/protocol";

export interface ExhibitLink {
	label: string;
	href: string;
	external?: boolean;
}

export interface Exhibit {
	id: string;
	word?: string;
	title: string;
	meta?: string;
	text?: string;
	items?: { label: string; note?: string; ask?: string }[];
	links: ExhibitLink[];
	copy?: string;
}

function isThisSite(href: string): boolean {
	const origin = "https://sohelislamimran.com";
	return new URL(href, origin).origin === origin;
}

function projectExhibit(project: ProjectContent): Exhibit {
	return {
		id: `project:${project.slug}`,
		word: project.title,
		title: project.title,
		meta: [project.role, project.year].filter(Boolean).join(" · "),
		text: project.summary,
		links: [
			{ label: "Case study", href: `/work/${project.slug}` },
			...(project.repository
				? [{ label: "Source", href: project.repository, external: true }]
				: project.href && !isThisSite(project.href)
					? [{ label: "Visit", href: project.href, external: true }]
					: []),
		],
	};
}

function contactExhibit(content: PortfolioContent): Exhibit {
	const email = content.contact.email || content.identity.email;
	return {
		id: "contact",
		title: "Get in touch",
		meta: content.identity.availability,
		text: "Email reaches the real me.",
		copy: email,
		links: [
			{ label: email, href: `mailto:${email}`, external: true },
			...content.contact.links.map(({ label, href }) => ({ label, href, external: true })),
		],
	};
}

const BUILDERS: Record<string, (content: PortfolioContent, name?: string) => Exhibit | undefined> =
	{
		contact: contactExhibit,
		"contact-email": contactExhibit,
		work: (content) => ({
			id: "work",
			title: "Things I've built",
			items: content.projects
				.slice(0, 6)
				.map((project) => ({ label: project.title, ask: `Tell me about ${project.title}` })),
			links: [{ label: "All projects", href: "/work" }],
		}),
		experience: (content) => ({
			id: "experience",
			title: "Where I've worked",
			items: content.experience
				.slice(0, 5)
				.map((job) => ({ label: `${job.role}, ${job.company}`, note: job.period })),
			links: [{ label: "Résumé", href: "/resume" }],
		}),
		background: (content) => ({
			id: "background",
			title: content.story.title || "How I started",
			text: content.story.quote,
			links: [{ label: "The long version", href: "/story" }],
		}),
		"how-i-work": (content) => ({
			id: "how-i-work",
			title: "What I work with",
			items: content.capabilities.slice(0, 6).map((item) => ({ label: item.title })),
			links: [{ label: "How I work", href: "/#how-i-work" }],
		}),
		resume: (content) => ({
			id: "resume",
			title: content.resume.label,
			text: content.resume.summary,
			links: [{ label: "Open the résumé", href: "/resume" }],
		}),
		"me-remote": (content) => ({
			id: "me-remote",
			title: "Remote since 2021",
			text: content.about.paragraphs.at(-1),
			links: [{ label: "The long version", href: "/story" }],
		}),
		"me-praise": (content) => {
			const said = content.testimonials[0];
			return said
				? {
						id: "me-praise",
						title: `“${said.quote}”`,
						meta: `${said.author}, ${said.role}`,
						links: said.href ? [{ label: "On LinkedIn", href: said.href, external: true }] : [],
					}
				: undefined;
		},
		"me-name": (_content, name) =>
			name ? { id: "me-name", word: name, title: `Hello, ${name}`, links: [] } : undefined,
	};

const SAME_AS: Record<string, string> = {
	hero: "experience",
	"at-a-glance": "work",
	"stack-trace": "how-i-work",
};

const PAGES: Record<string, string> = {
	"/work": "work",
	"/story": "background",
	"/resume": "resume",
	"/links": "contact",
};

export function exhibitFor(
	action: WispAction,
	content: PortfolioContent,
	name?: string,
): Exhibit | undefined {
	let target: string;
	if (action.kind === "navigate") {
		const slug = /^\/work\/([a-z0-9-]+)$/.exec(action.href)?.[1];
		target = slug ? `project:${slug}` : (PAGES[action.href] ?? "");
	} else if (action.kind === "show" || action.kind === "perch") target = action.target;
	else return undefined;
	const slug = /^project:(.+)$/.exec(target)?.[1];
	if (slug) {
		const project = content.projects.find((item) => item.slug === slug);
		return project && projectExhibit(project);
	}
	return BUILDERS[SAME_AS[target] ?? target]?.(content, name);
}
