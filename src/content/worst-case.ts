/**
 * Dev-only stress fixtures for the public pages. Each one starts from the demo
 * content and swaps in the worst realistic value for a field, kept inside the
 * limits in `src/lib/validation.ts`. Served instead of D1 when the dev server
 * sees `?data=worst|one|empty|huge` (see `src/server/dev-fixtures.server.ts`).
 */
import type { PortfolioContent } from "../types/content";
import { INITIAL_PORTFOLIO_CONTENT } from "./initial";

export const DEV_DATASETS = ["demo", "worst", "one", "empty", "huge"] as const;
export type DevDataset = (typeof DEV_DATASETS)[number];

const LONG_EMAIL = "bartholomew.fitzgerald@northwind-industries-holdings.example.com";
const LONG_URL =
	"https://example.com/workspaces/northwind/projects/q3-launch/docs/9f8e7d6c5b4a?tab=comments&filter=unresolved";
const LONG_PACKAGE = "@northwind-industries/react-native-background-geolocation-tracker";

function clone(): PortfolioContent {
	return structuredClone(INITIAL_PORTFOLIO_CONTENT);
}

export function worstCaseContent(): PortfolioContent {
	const c = clone();
	c.identity.name = "Aleksandra Wiśniewska-Kowalczyk";
	c.identity.role = "Senior Product Design Engineer, Platform Infrastructure";
	c.identity.email = LONG_EMAIL;
	c.identity.availability =
		"Open to thoughtful collaborations, part-time advisory, and the occasional weekend hackathon";
	c.identity.location = "Đà Nẵng, Việt Nam";
	c.hero.eyebrow = "Senior Product Design Engineer, Platform Infrastructure";
	c.hero.title =
		"Ich baue Benachrichtigungseinstellungen, Zugriffsberechtigungen und Datenbankmigrationen für jede Produktschicht.";
	c.hero.actions = [
		{ label: "Paramètres de confidentialité et de sécurité", href: "/work" },
		{ label: "Email me", href: `mailto:${LONG_EMAIL}`, external: true },
	];
	c.hero.metrics = [
		{ value: "1", label: "year shipping production software" },
		{ value: "12,345,678", label: "npm downloads of " + LONG_PACKAGE + " · Oct 19–25, 2026" },
		{ value: "0", label: "GitHub stars" },
		{ value: "1.2M", label: "people reached by my Stack Overflow answers · Sep 3, 2026" },
	];
	c.about.facts = [{ value: "2020", label: "first line of code" }];

	c.experience[0]!.company = "Northwind Industries Holdings International GmbH & Co. KG";
	c.experience[0]!.role = "Senior Product Design Engineer, Platform Infrastructure";
	c.experience[0]!.period = "Mar 2026 — present";
	c.experience[0]!.technologies = [
		...c.experience[0]!.technologies,
		"Benachrichtigungseinstellungen",
		"customer-feedback-from-enterprise-onboarding",
		"Kubernetes",
		"OpenTelemetry",
		"Cloudflare Durable Objects",
	];
	c.experience[1]!.company = "J";
	c.experience[1]!.role = "Jo";
	c.experience[1]!.highlights = [];
	c.experience[1]!.technologies = [];
	c.experience[2]!.summary = "I built features for the iOS and Android app. ".repeat(12).trim();

	const [first, second, third, ...rest] = c.projects;
	first!.title = LONG_PACKAGE;
	first!.slug = "northwind-background-geolocation";
	first!.status = "Invitation expired 12 days ago";
	first!.role = "Senior Product Design Engineer, Platform Infrastructure";
	first!.tags = [
		"design",
		"frontend",
		"q3",
		"urgent",
		"needs-review",
		"customer-feedback-from-enterprise-onboarding",
		"TypeScript",
		"React Native",
		"Kotlin",
		"Swift",
		"Benachrichtigungseinstellungen",
		"PostgreSQL",
	];
	first!.metrics = [
		{ value: "12,345,678", label: "npm downloads · Oct 19–25, 2026" },
		{ value: "1", label: "GitHub star · Oct 27, 2026" },
	];
	first!.href = LONG_URL;
	first!.repository = `https://github.com/northwind-industries/${LONG_PACKAGE.split("/")[1]}`;
	second!.title = "Jo";
	second!.summary = "Ok.";
	second!.description = "Ok.";
	second!.tags = [];
	second!.highlights = [];
	second!.metrics = undefined;
	second!.href = undefined;
	second!.repository = undefined;
	third!.title = "Đặng Thị Ngọc Hân — 王秀英 — نور الهدى عبد الرحمن";
	third!.summary = "A 2,000-character pasted description. ".repeat(15).trim();
	third!.highlights = Array.from({ length: 9 }, (_, i) => `Highlight ${i + 1}: ${LONG_URL}`);
	c.projects = [first!, second!, third!, ...rest];

	c.testimonials = [
		{
			id: "long",
			quote:
				"The most creative and capable developer we had. ".repeat(20).trim() +
				" <script>alert(1)</script> &amp; **bold**",
			author: "Christopher Alexander Montgomery III",
			role: "Senior Product Design Engineer, Platform Infrastructure, Northwind Industries Holdings",
			date: "Invitation expired 12 days ago",
			href: LONG_URL,
		},
		{ id: "short", quote: "Ok.", author: "Jo", role: "J" },
	];

	c.capabilities = c.capabilities.map((capability, index) =>
		index === 0
			? {
					...capability,
					title: "Benachrichtigungseinstellungen und Zugriffsberechtigungen",
					tools: [...capability.tools, ...first!.tags],
				}
			: index === 1
				? { ...capability, title: "J", description: "Ok.", tools: [] }
				: capability,
	);

	c.writing = [
		{
			...c.writing[0]!,
			title: "Q3 Board Deck — FINAL (revised) v12 [approved by legal]: what we learned shipping it",
			excerpt: "A 2,000-character pasted description. ".repeat(20).trim(),
			readingTime: "1,284 min",
			tags: first!.tags,
		},
		{ ...c.writing[0]!, id: "short", title: "J", excerpt: "Ok.", readingTime: undefined, tags: [] },
	];

	c.profileLinks = c.profileLinks.map((link, index) => {
		if (index === 0)
			return {
				...link,
				label: LONG_EMAIL,
				handle: "thisisaverylongusernamethatisallowedbythebackend",
				href: LONG_URL,
				description: "A 2,000-character pasted description. ".repeat(8).trim(),
			};
		if (index === 1) return { ...link, label: "J", handle: "a", description: undefined };
		if (index === 2) return { ...link, label: "Benachrichtigungseinstellungen" };
		return link;
	});
	c.contact.email = LONG_EMAIL;

	c.resume.summary = "A 2,000-character pasted description. ".repeat(10).trim();
	c.story.title =
		"Ich baue Benachrichtigungseinstellungen für jede Produktschicht, Schritt für Schritt.";
	c.story.chapters = c.story.chapters.map((chapter, index) =>
		index === 0
			? {
					...chapter,
					eyebrow: "Senior Product Design Engineer, Platform Infrastructure",
					title: "Benachrichtigungseinstellungen und Zugriffsberechtigungen.",
					artifact: undefined,
				}
			: index === 1
				? { ...chapter, title: "J", paragraphs: ["Ok."] }
				: chapter,
	);
	return c;
}

export function oneItemContent(): PortfolioContent {
	const c = clone();
	c.hero.metrics = c.hero.metrics.slice(0, 1).map((metric) => ({ ...metric, value: "1 year" }));
	c.experience = c.experience.slice(0, 1);
	c.projects = c.projects.slice(0, 1).map((project) => ({
		...project,
		tags: project.tags.slice(0, 1),
		highlights: project.highlights.slice(0, 1),
		metrics: [{ value: "1", label: "GitHub star" }],
	}));
	c.capabilities = c.capabilities.slice(0, 1);
	c.testimonials = c.testimonials.slice(0, 1);
	c.credentials = c.credentials.slice(0, 1);
	c.writing = c.writing.slice(0, 1);
	c.profileLinks = c.profileLinks.slice(0, 1);
	c.social = c.social.slice(0, 1);
	c.story.chapters = c.story.chapters.slice(0, 1);
	return c;
}

export function emptyContent(): PortfolioContent {
	const c = clone();
	c.hero.metrics = [];
	c.hero.actions = [];
	c.about.facts = [];
	c.experience = [];
	c.projects = [];
	c.capabilities = [];
	c.testimonials = [];
	c.credentials = [];
	c.writing = [];
	c.social = [];
	c.profileLinks = [];
	c.contact.links = [];
	c.story.chapters = [];
	return c;
}

/** Every collection at the schema limit (`MAX_COLLECTION_ITEMS`, 100). */
export function hugeContent(): PortfolioContent {
	const c = clone();
	const fill = <T extends { id: string }>(rows: T[], extra?: (row: T, i: number) => Partial<T>) =>
		Array.from({ length: 100 }, (_, i) => {
			const row = rows[i % rows.length]!;
			return { ...row, id: `${row.id}-${i}`, ...extra?.(row, i) };
		});
	c.projects = fill(c.projects, (row, i) => ({
		slug: `${row.slug}-${i}`,
		title: `${row.title} ${i + 1}`,
		featured: i < 3,
	}));
	c.profileLinks = fill(c.profileLinks, (row, i) => ({
		featured: i < 4,
		label: `${row.label} ${i}`,
	}));
	c.writing = fill(c.writing, (row, i) => ({ title: `${row.title} (${i + 1})` }));
	c.experience = fill(c.experience);
	c.testimonials = fill(c.testimonials);
	return c;
}

export function devDataset(name: DevDataset): PortfolioContent | null {
	switch (name) {
		case "worst":
			return worstCaseContent();
		case "one":
			return oneItemContent();
		case "empty":
			return emptyContent();
		case "huge":
			return hugeContent();
		default:
			return null;
	}
}
