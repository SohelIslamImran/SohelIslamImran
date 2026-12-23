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
	{ layer: "2026", label: "2026", caption: "Lead engineer, and a run of native apps." },
	{ layer: "2025", label: "2025", caption: "From the app into the whole platform." },
	{ layer: "2024", label: "2024", caption: "Open source other people depend on." },
	{ layer: "2023", label: "2023", caption: "Kuno, through the mobile app." },
	{ layer: "2022", label: "2022", caption: "Trusted with the whole app." },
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
const rizq = project("rizq");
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
			`${content.identity.name}. ${content.identity.role} at Kuno, working from ${content.identity.location}.`,
			"He builds products end to end, and the security runs through every layer, not just the login screen.",
			`Started coding in 2020. ${content.identity.availability}, if you were wondering. People usually are.`,
		],
		facts: content.about.paragraphs,
		tags: ["TypeScript", "React", "React Native", "PostgreSQL", "AWS", "Swift"],
		links: [
			{ label: "Email", href: `mailto:${EMAIL}` },
			{ label: "LinkedIn", href: "https://www.linkedin.com/in/sohelislamimran/" },
			{ label: "GitHub", href: "https://github.com/SohelIslamImran" },
		],
		words: ["who", "sohel", "about", "now", "today", "himself", "summary", "intro", "introduce"],
	},
	{
		id: "kuno",
		title: kuno.title,
		when: lead.period,
		layer: "2026",
		weight: 1.35,
		hue: 205,
		face: "proud",
		lines: [
			`Kuno. ${kuno.summary}`,
			"He joined on the mobile app in late 2023. Since March 2026 he leads full-stack work there.",
			"His rule for it: a hidden button means nothing if the API still accepts the request.",
			"So the permissions live on the server, the services check each other, and every release has a way back.",
		],
		facts: kuno.highlights,
		tags: kuno.tags,
		links: linksOf(kuno),
		words: ["kuno", "job", "work", "current", "lead", "b2b", "platform", "company", "employer"],
	},
	{
		id: "security",
		title: "Security at every layer",
		when: "Kuno, 2025 — now",
		layer: "2026",
		weight: 0.95,
		hue: 160,
		face: "thinking",
		lines: [
			"The part he cares about most is where the layers meet. That's where products break and data leaks.",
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
		id: "rizq",
		title: rizq.title,
		when: `${rizq.year} · ${rizq.status}`,
		layer: "2026",
		weight: 0.9,
		hue: 140,
		face: "curious",
		lines: [
			`Rizq. ${rizq.summary}`,
			"No backend. The numbers stay encrypted on the phone unless you copy them to your own iCloud.",
			"Every amount is kept in whole minor units, because floating point and money don't get along.",
		],
		facts: rizq.highlights,
		tags: rizq.tags,
		links: linksOf(rizq),
		words: ["rizq", "zakat", "finance", "money", "swiftui"],
	},
	{
		id: "sdm",
		title: sdm.title,
		when: `${sdm.year} · ${sdm.status}`,
		layer: "2026",
		weight: 1,
		hue: 190,
		face: "excited",
		lines: [
			`SDM. ${sdm.summary}`,
			"iOS can suspend an app at any moment, so it writes crash-safe journals and resumes from the last saved byte.",
			"Up to 32 connections per file. He tested it against a server built to fail on purpose.",
		],
		facts: sdm.highlights,
		tags: sdm.tags,
		links: linksOf(sdm),
		words: ["sdm", "download", "downloader", "manager", "networking", "hls"],
	},
	{
		id: "gphotos",
		title: gphotos.title,
		when: `${gphotos.year} · ${gphotos.status}`,
		layer: "2026",
		weight: 0.9,
		hue: 30,
		face: "happy",
		lines: [
			`GPhotos. ${gphotos.summary}`,
			"A backup tool holds things people can't get back, so it has to be careful before it's clever.",
			"Nothing is deleted until Google confirms the upload and the file is checked again.",
		],
		facts: gphotos.highlights,
		tags: gphotos.tags,
		links: linksOf(gphotos),
		words: ["gphotos", "photos", "backup", "google", "mac"],
	},
	{
		id: "portfolio",
		title: "Me, and the site I live on",
		when: site.year,
		layer: "2026",
		weight: 0.85,
		hue: 265,
		face: "laugh",
		lines: [
			"He built me. Technically I'm a fragment shader with opinions.",
			`The site I usually live on: ${site.summary.replace("My own site: ", "")}`,
			"I answer only from what he's published, and I'm built to cost about nothing.",
		],
		facts: site.highlights,
		tags: site.tags,
		links: linksOf(site),
		words: [
			"wisp",
			"you",
			"yourself",
			"portfolio",
			"site",
			"website",
			"cloudflare",
			"made",
			"built",
		],
	},
	{
		id: "kuno-full-stack",
		title: "The layer below",
		when: fullStack.period,
		layer: "2025",
		weight: 1,
		hue: 215,
		face: "curious",
		lines: [
			"January 2025. He moved off the mobile app and into the whole platform: web, API, and data.",
			"Onboarding, learning paths and peer matching, in English and French.",
			"Then single sign-on, account linking and per-company roles. That's where the security habit set in.",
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
		],
	},
	{
		id: "ghosttime",
		title: ghost.title,
		when: ghost.year,
		layer: "2025",
		weight: 0.7,
		hue: 280,
		face: "laugh",
		lines: [
			`ghosttime. ${ghost.summary}`,
			"It pauses when the terminal loses focus. Polite ghost. I approve.",
			ghost.metrics?.[0]
				? `${ghost.metrics[0].value} stars on GitHub, last time anyone counted.`
				: "",
		].filter(Boolean),
		facts: ghost.highlights,
		tags: ghost.tags,
		links: linksOf(ghost),
		words: ["ghosttime", "ghost", "ghostty", "terminal", "cli"],
	},
	{
		id: "android-mac-display",
		title: amd.title,
		when: amd.year,
		layer: "2025",
		weight: 0.6,
		hue: 120,
		face: "curious",
		lines: [`${amd.title}. ${amd.summary}`, amd.description],
		facts: amd.highlights,
		tags: amd.tags,
		links: linksOf(amd),
		words: ["android", "display", "mirror", "screen", "adb"],
	},
	{
		id: "tailsync",
		title: tailsync.title,
		when: tailsync.year,
		layer: "2025",
		weight: 0.55,
		hue: 175,
		face: "neutral",
		lines: [
			`TailSync. ${tailsync.summary}`,
			"An original is deleted only after every device confirms it arrived. Off by default.",
		],
		facts: tailsync.highlights,
		tags: tailsync.tags,
		links: linksOf(tailsync),
		words: ["tailsync", "tailscale", "taildrop"],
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
			"expo-in-app-updates. Old app versions keep old bugs alive. This gets people to update.",
			"Android can prompt inside the app. iOS can't. He wrote one TypeScript API over both, with Kotlin and Swift underneath.",
			downloads
				? `${downloads.value} downloads in one week of October. ${stars?.value ?? ""} stars.`.trim()
				: "",
			"Teams he'll never meet ship it in their apps. That's the kind of trust he likes earning.",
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
			"npm",
			"library",
			"package",
			"module",
			"kotlin",
		],
	},
	{
		id: "expo-import-cost",
		title: importCost.title,
		when: importCost.year,
		layer: "2024",
		weight: 0.5,
		hue: 95,
		face: "shy",
		lines: [
			`${importCost.title}. ${importCost.summary}`,
			"Unfinished, and he says so. I respect that.",
		],
		facts: importCost.highlights,
		tags: importCost.tags,
		links: linksOf(importCost),
		words: ["import", "cost", "vscode", "vs"],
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
		words: ["mobile", "react", "native", "ios", "android", "app", "apps"],
	},
	{
		id: "stack-overflow",
		title: "Answers for strangers",
		when: "Stack Overflow",
		layer: "2023",
		weight: 0.6,
		hue: 25,
		face: "happy",
		lines: [
			"He answers questions on Stack Overflow. React Native, Firebase, Expo.",
			reach ? `${reach.value} people reached, by their estimate. Five answers. Efficient.` : "",
			"Helping other learners is how he learned in the first place.",
		].filter(Boolean),
		facts: [],
		tags: ["React Native", "Firebase", "Expo"],
		links: reach?.href ? [{ label: "Stack Overflow", href: reach.href }] : [],
		words: ["stack", "overflow", "answers", "community", "help"],
	},
	{
		id: "trust",
		title: "What the client said",
		when: quote?.date ?? "2022",
		layer: "2022",
		weight: 0.9,
		hue: 330,
		face: "shy",
		lines: [
			`“${quote?.quote ?? ""}”`,
			`${quote?.author ?? ""}, ${quote?.role ?? ""}. ${quote?.date ?? ""}.`,
			"By then he was responsible for the whole mobile app and its releases.",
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
			`Tilleli. ${tilleli.summary}`,
			"He joined in 2021 as an unpaid intern, working remotely with a team in New Jersey.",
			"Nearly three years later he was responsible for the app: sign-in, payments, search, maps, chat, and both stores.",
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
			"The internship was unpaid, so for three months in 2021 he also took a paid frontend role at Bugfixers.",
			bugfixers.summary,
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
			"He'd never written code before. So he redid every lesson with different examples.",
			content.story.quote,
			chapter("02").artifact,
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
			chapter("01").artifact,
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
			chapter("00").artifact,
		],
		facts: chapter("00").paragraphs,
		tags: [],
		links: content.story.sourceHref
			? [{ label: "The longer story", href: "https://sohelislamimran.com/story" }]
			: [],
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
