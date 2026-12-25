import { INITIAL_PORTFOLIO_CONTENT as content } from "../../../src/content/initial";
import type { CreatureFace } from "../../../src/lib/wisp/creature";

export type Layer = "now" | "2026" | "2025" | "2024" | "2023" | "2022" | "2021" | "2020";

export interface Link {
	label: string;
	href: string;
}

export interface Memory {
	id: string;
	title: string;
	when: string;
	layer: Layer;
	weight: number;
	hue: number;
	face: CreatureFace;
	lines: string[];
	facts: string[];
	tags: string[];
	links: Link[];
	words: string[];
	deep?: boolean;
}

export interface Stratum {
	layer: Layer;
	label: string;
	caption: string;
}

export const STRATA: readonly Stratum[] = [
	{ layer: "now", label: "Now", caption: "The surface. Where he is today." },
	{ layer: "2026", label: "2026", caption: "Leading a B2B platform." },
	{ layer: "2025", label: "2025", caption: "From the app into the whole platform." },
	{ layer: "2024", label: "2024", caption: "Open source, in the open." },
	{ layer: "2023", label: "2023", caption: "In through the mobile app." },
	{ layer: "2022", label: "2022", caption: "A client's word for it." },
	{ layer: "2021", label: "2021", caption: "The first real codebase." },
	{ layer: "2020", label: "2020", caption: "The seabed. Where it started." },
];

const project = (id: string) => {
	const found = content.projects.find((p) => p.id === id);
	if (!found) throw new Error(`Missing project ${id}`);
	return found;
};

const role = (id: string) => {
	const found = content.experience.find((e) => e.id === id);
	if (!found) throw new Error(`Missing role ${id}`);
	return found;
};

const chapter = (id: string) => {
	const found = content.story.chapters.find((c) => c.id === id);
	if (!found) throw new Error(`Missing chapter ${id}`);
	return { ...found, artifact: found.artifact ?? "" };
};

const linksOf = (p: { href?: string; repository?: string }): Link[] => [
	...(p.href ? [{ label: hostLabel(p.href), href: p.href }] : []),
	...(p.repository ? [{ label: "Source", href: p.repository }] : []),
];

const HOST_LABELS: Record<string, string> = {
	"www.npmjs.com": "npm",
	"sohelislamimran.com": "Live site",
};

function hostLabel(href: string): string {
	return HOST_LABELS[new URL(href).hostname] ?? "Website";
}

const kuno = project("kuno");
const expo = project("expo-in-app-updates");
const tilleli = project("tilleli");
const site = project("portfolio");
const sdm = project("sdm");
const gphotos = project("gphotos");
const ghost = project("ghosttime");
const tailsync = project("tailsync");
const amd = project("android-mac-display");
const importCost = project("expo-import-cost");
const lead = role("kuno-lead");
const fullStack = role("kuno-full-stack");
const mobile = role("kuno-mobile");
const bugfixers = role("bugfixers");
const quote = content.testimonials[0];
const metric = (label: string) => content.hero.metrics.find((m) => m.label.includes(label));
const downloads = metric("npm downloads");
const stars = metric("GitHub stars");
const reach = metric("Stack Overflow");

export const EMAIL = content.contact.email;

export const MEMORIES: readonly Memory[] = [
	{
		id: "now",
		title: "Who he is now",
		when: "Today",
		layer: "now",
		weight: 1.25,
		hue: 42,
		face: "proud",
		lines: [
			`${content.identity.role} at Kuno. He builds B2B platforms and mobile apps end to end, with security at every layer.`,
			"Remote since 2021, from Dhaka, UTC+6. Open to new roles.",
			"Five years from unpaid intern to running a client's app, then the platform behind a B2B product, then leading its full-stack work.",
		],
		facts: content.about.paragraphs,
		tags: ["TypeScript", "React", "React Native", "PostgreSQL", "AWS", "Swift"],
		links: [
			{ label: "LinkedIn", href: "https://www.linkedin.com/in/sohelislamimran/" },
			{ label: "GitHub", href: "https://github.com/SohelIslamImran" },
		],
		words: ["now", "today", "himself", "intro", "introduce", "currently"],
	},
	{
		id: "stack-overflow",
		title: "Answers for strangers",
		when: reach ? (reach.label.split("·")[1]?.trim() ?? "Stack Overflow") : "Stack Overflow",
		layer: "now",
		weight: 0.6,
		hue: 25,
		face: "happy",
		lines: [
			"He answers questions on Stack Overflow: React Native, Firebase, Expo.",
			reach
				? `Five answers, an estimated ${reach.value} people reached, as of ${reach.label.split("·")[1]?.trim()}.`
				: "",
			"Answering other learners taught him to read code he hadn't written.",
		].filter(Boolean),
		facts: [],
		tags: ["React Native", "Firebase", "Expo"],
		links: reach?.href ? [{ label: "Stack Overflow", href: reach.href }] : [],
		words: ["overflow", "answers", "community", "help", "helping"],
	},
	{
		id: "kuno",
		title: "Kuno",
		when: lead.period,
		layer: "2026",
		weight: 1.4,
		hue: 205,
		face: "proud",
		lines: [
			`Kuno: ${kuno.summary.charAt(0).toLowerCase()}${kuno.summary.slice(1)}`,
			"He joined on the mobile app in late 2023. Since March 2026 he leads full-stack work and helps set how the team builds, tests and ships.",
			"His rule: a hidden button means nothing if the API still accepts the request.",
			"So permissions live on the server, services verify each other, and he helped give releases a rollback path.",
		],
		facts: kuno.highlights,
		tags: kuno.tags,
		links: linksOf(kuno),
		words: [
			"kuno",
			"job",
			"work",
			"works",
			"current",
			"lead",
			"leads",
			"leading",
			"b2b",
			"platform",
			"company",
			"employer",
			"learning",
		],
	},
	{
		id: "security",
		title: "Security at every layer",
		when: "Kuno, 2025 to now",
		layer: "2026",
		weight: 0.95,
		hue: 160,
		face: "thinking",
		lines: [
			"Most of his attention goes to where the layers meet. That's where products break and data leaks.",
			"Company sign-in tied to roles. Permissions checked on the server. Each company's records kept apart.",
			"Webhooks verified, calls between services authenticated, secrets kept out of the code.",
		],
		facts: content.capabilities.find((c) => c.id === "access")?.tools ?? [],
		tags: ["OIDC / SSO", "RBAC", "Multi-tenant isolation", "Service auth"],
		links: [],
		words: [
			"security",
			"secure",
			"auth",
			"authentication",
			"authorization",
			"permission",
			"permissions",
			"sso",
			"oidc",
			"rbac",
			"tenant",
			"privacy",
			"access",
		],
	},
	{
		id: "native",
		title: "Apps for iPhone and Mac",
		when: "2026 · his own",
		layer: "2026",
		weight: 1,
		hue: 190,
		face: "excited",
		lines: [
			`Outside Kuno he builds native apps in Swift. SDM: ${sdm.summary.charAt(0).toLowerCase()}${sdm.summary.slice(1)}`,
			"iOS can suspend an app at any moment, so SDM writes crash-safe journals and resumes from the last saved byte.",
			"GPhotos backs up photos to Google Photos. A backup tool holds things people can't get back, so it's careful before it's clever.",
			"He builds SDM with AI coding agents working in parallel, and reviews their work like his own.",
		],
		facts: [...sdm.highlights.slice(0, 3), ...gphotos.highlights.slice(0, 2)],
		tags: ["Swift", "SwiftUI", "iOS", "macOS"],
		links: [
			...(sdm.repository ? [{ label: "SDM source", href: sdm.repository }] : []),
			...(gphotos.repository ? [{ label: "GPhotos source", href: gphotos.repository }] : []),
		],
		words: [
			"sdm",
			"download",
			"downloader",
			"gphotos",
			"photos",
			"backup",
			"swift",
			"swiftui",
			"ios",
			"iphone",
			"mac",
			"macos",
			"native",
			"rizq",
			"agents",
		],
	},
	{
		id: "portfolio",
		title: "Me, and the site I live on",
		when: site.year,
		layer: "2026",
		weight: 0.8,
		hue: 265,
		face: "laugh",
		lines: [
			"He built me. Technically I'm a fragment shader with opinions.",
			"My usual home is his site: pages rendered on Cloudflare Workers, and an owner-only editor behind its own access checks.",
			"I answer only from what he's published, and I'm built to cost about nothing.",
		],
		facts: site.highlights,
		tags: site.tags,
		links: linksOf(site),
		words: ["wisp", "you", "yourself", "portfolio", "site", "website", "cloudflare", "workers"],
	},
	{
		id: "kuno-full-stack",
		title: "Into the whole platform",
		when: fullStack.period,
		layer: "2025",
		weight: 1,
		hue: 215,
		face: "curious",
		lines: [
			"January 2025. He moved off the mobile app and onto the B2B platform: web, API and data.",
			"Onboarding, learning paths and peer matching, in English and French.",
			"Then single sign-on, account linking and per-company roles, and AI services in assessments with private details kept out of error reports.",
		],
		facts: fullStack.highlights,
		tags: fullStack.technologies,
		links: [],
		words: [
			"full",
			"stack",
			"fullstack",
			"backend",
			"api",
			"database",
			"postgres",
			"postgresql",
			"data",
			"redis",
		],
	},
	{
		id: "experiments",
		title: "Small experiments",
		when: "2024 to 2026",
		layer: "2025",
		weight: 0.7,
		hue: 280,
		face: "laugh",
		lines: [
			`ghosttime, the ghost from ghostty.org in any terminal. ${ghost.metrics?.[0] ? `${ghost.metrics[0].value} stars, ${ghost.metrics[0].label.split("·")[1]?.trim()}.` : ""} It pauses when the terminal loses focus. Polite ghost.`,
			"TailSync sends files between his own devices over Tailscale. Android Mac Display mirrors a Mac's screen to an Android phone over USB.",
			"Practice pieces, and he labels them that way.",
		],
		facts: [ghost.summary, tailsync.summary, amd.summary, importCost.summary],
		tags: ["TypeScript", "Swift", "Kotlin", "CLI"],
		links: [
			...(ghost.repository ? [{ label: "ghosttime", href: ghost.repository }] : []),
			...(tailsync.repository ? [{ label: "TailSync", href: tailsync.repository }] : []),
			...(amd.repository ? [{ label: "Android Mac Display", href: amd.repository }] : []),
		],
		words: [
			"ghosttime",
			"ghost",
			"ghostty",
			"terminal",
			"cli",
			"tailsync",
			"tailscale",
			"android",
			"display",
			"experiment",
			"experiments",
			"side",
			"hobby",
		],
	},
	{
		id: "expo-in-app-updates",
		title: expo.title,
		when: expo.year,
		layer: "2024",
		weight: 1.3,
		hue: 50,
		face: "proud",
		lines: [
			downloads
				? `${downloads.value} npm downloads in one week, ${downloads.label.split("·")[1]?.trim()}. His open-source Expo module.`
				: "His open-source Expo module.",
			"Old app versions keep old bugs alive. It gives apps one TypeScript API to prompt for updates on Android and iOS.",
			"Android can prompt inside the app; iOS can't. He wrote the Kotlin and Swift sides and still maintains both.",
			stars ? `${stars.value} GitHub stars, ${stars.label.split("·")[1]?.trim()}.` : "",
		].filter(Boolean),
		facts: expo.highlights,
		tags: expo.tags,
		links: linksOf(expo),
		words: [
			"expo",
			"updates",
			"update",
			"open",
			"source",
			"opensource",
			"npm",
			"library",
			"package",
			"module",
			"kotlin",
		],
	},
	{
		id: "kuno-mobile",
		title: "Kuno, through the app",
		when: mobile.period,
		layer: "2023",
		weight: 0.85,
		hue: 200,
		face: "happy",
		lines: [
			"December 2023. He joined Kuno to build features for its iOS and Android app.",
			"Store releases, over-the-air updates, and the services the app talked to.",
			"The app was the way in. He kept following the requests to see where they went.",
		],
		facts: mobile.highlights,
		tags: mobile.technologies,
		links: [],
		words: ["mobile", "react", "native", "app", "apps", "expo"],
	},
	{
		id: "trust",
		title: "A client's word for it",
		when: quote?.date ?? "2022",
		layer: "2022",
		weight: 0.9,
		hue: 330,
		face: "shy",
		lines: [
			`“${quote?.quote ?? ""}”`,
			`${quote?.author ?? ""}, his client at Tilleli, ${quote?.date ?? ""}.`,
			"He'd started there as an unpaid intern the year before.",
		],
		facts: [],
		tags: [],
		links: quote?.href ? [{ label: "Recommendation", href: quote.href }] : [],
		words: ["recommendation", "testimonial", "client", "review", "reference", "references", "said"],
	},
	{
		id: "tilleli",
		title: tilleli.title,
		when: tilleli.year,
		layer: "2021",
		weight: 1.1,
		hue: 15,
		face: "happy",
		lines: [
			`Tilleli: ${tilleli.summary.charAt(0).toLowerCase()}${tilleli.summary.slice(1)}`,
			"He joined in 2021 as an unpaid intern, working remotely with the team in New Jersey.",
			"By the time he left in January 2024 he was responsible for the app and its releases to both stores: sign-in, payments, search, maps and chat.",
		],
		facts: tilleli.highlights,
		tags: tilleli.tags,
		links: linksOf(tilleli),
		words: ["tilleli", "events", "tickets", "firebase", "stripe", "intern", "internship", "first"],
	},
	{
		id: "bugfixers",
		title: "A paid side door",
		when: bugfixers.period,
		layer: "2021",
		weight: 0.55,
		hue: 60,
		face: "neutral",
		lines: [
			"The internship was unpaid, so from July to September 2021 he also took a paid frontend role at Bugfixers.",
			bugfixers.summary.replace(/^I built/u, "He built"),
		],
		facts: [],
		tags: bugfixers.technologies,
		links: [],
		words: ["bugfixers", "frontend", "contract"],
	},
	{
		id: "practice",
		title: chapter("02").title,
		when: chapter("02").eyebrow,
		layer: "2021",
		weight: 0.75,
		hue: 85,
		face: "thinking",
		lines: [
			"He'd never written code. He redid each lesson with his own examples until it stuck.",
			`He says: \u201c${content.story.quote}\u201d`,
			`In his words: \u201c${chapter("02").artifact}\u201d`,
		],
		facts: chapter("02").paragraphs,
		tags: content.credentials.map((c) => `${c.title} · ${c.issuedAt}`),
		links: [],
		words: [
			"learn",
			"learned",
			"learning",
			"course",
			"self",
			"taught",
			"study",
			"education",
			"degree",
		],
		deep: true,
	},
	{
		id: "computer",
		title: chapter("01").title,
		when: "November 2020",
		layer: "2020",
		weight: 1,
		hue: 38,
		face: "shy",
		lines: [
			"November 2020. His family spent its savings on their first computer.",
			"He chose web development, and enrolled that December.",
			`In his words: \u201c${chapter("01").artifact}\u201d`,
		],
		facts: chapter("01").paragraphs,
		tags: [],
		links: [],
		words: ["computer", "family", "savings", "begin", "beginning", "start", "started", "story"],
		deep: true,
	},
	{
		id: "phone",
		title: chapter("00").title,
		when: "2020",
		layer: "2020",
		weight: 0.8,
		hue: 220,
		face: "sad",
		lines: [
			"Before any of it: a phone in Dhaka, after his school exams, reading about freelancing.",
			"No computer. A vague plan. He didn't know yet what he'd build.",
			`In his words: \u201c${chapter("00").artifact}\u201d`,
		],
		facts: chapter("00").paragraphs,
		tags: [],
		links: [{ label: "The longer story", href: "https://sohelislamimran.com/story" }],
		words: ["phone", "origin", "2020", "dhaka", "bangladesh", "childhood", "background"],
		deep: true,
	},
];

export const CONTACT = {
	title: content.contact.title,
	intro: content.contact.intro,
	email: content.contact.email,
};

export const CONTENT = content;
