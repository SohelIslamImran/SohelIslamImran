export type Link = { label: string; href: string };
export type Figure = { value: string; label: string };

export type Place = {
	id: string;
	key: string;
	name: string;
	era: string;
	x: number;
	z: number;
	radius: number;
	stand: [number, number];
	view: number;
	title: string;
	line: string;
	shot: { at: [number, number, number]; yaw: number; dist: number; lift: number };
	body: string[];
	figures?: Figure[];
	points?: string[];
	tags?: string[];
	links?: Link[];
	note?: string;
	optional?: boolean;
};

export const person = {
	name: "Sohel Islam Imran",
	role: "Lead Full Stack Engineer",
	email: "sohelislamimran@gmail.com",
	resume: "https://sohelislamimran.com/resume",
	pitch:
		"I carry product problems from the first screen to a production release, with the permissions, data and tests a business depends on.",
};

export const places: Place[] = [
	{
		id: "origin",
		shot: { at: [0, 1.5, 0], yaw: 0.35, dist: 14, lift: 6 },
		line: "Lead Full Stack Engineer at Kuno, maintainer of expo-in-app-updates, self-taught since 2020.",
		key: "1",
		name: "Origin",
		era: "2020 to now",
		x: 0,
		z: 0,
		radius: 9,
		stand: [0, 6],
		view: 0,
		title: "In 2020 I had no computer. Now I lead full-stack product work.",
		body: [
			"I build B2B platforms and mobile apps end to end: interface, API, data, access and release. Today I lead that work at Kuno, a professional-development platform, and in the open I maintain expo-in-app-updates, a React Native module other teams ship in their apps. I've worked remotely since 2021, with teams in New Jersey and Paris.",
			"It started in 2020 with a phone, a question, and no map: no computer, no coding background, only a sense that the internet could be a place to build a living. This land is that path, drawn as you walk it.",
		],
		figures: [
			{ value: "5 years", label: "shipping production web and mobile software" },
			{ value: "Lead", label: "full-stack engineer since March 2026" },
		],
		note: "Walk and the ground gets surveyed. The map stays drawn.",
	},
	{
		id: "first-machine",
		shot: { at: [0, 2, 0], yaw: -0.3, dist: 15, lift: 7 },
		line: "A family\u2019s savings bought the first computer in Nov 2020; answering other learners taught me most.",
		key: "2",
		name: "The first machine",
		era: "Late 2020",
		x: 15,
		z: -30,
		radius: 9,
		stand: [0, 5.5],
		view: 0,
		title: "My family made a bet before there was any proof.",
		body: [
			"In November 2020 my family used their savings to buy me a computer. A month later I started a six-month web development course.",
			"I watched every lesson twice, once to understand it and once to build along. Then I changed the examples, tried every problem before looking at the answer, and answered other learners' questions. Helping them turned out to be one of the best ways to learn.",
		],
		figures: [{ value: "280k", label: "people reached by my Stack Overflow answers, Sep 2026" }],
		note: "Watch it twice. Build it once. Then change it.",
		links: [
			{ label: "Stack Overflow", href: "https://stackoverflow.com/users/17672428/sohel-islam-imran" },
		],
	},
	{
		id: "lanterns",
		shot: { at: [0, 3.5, 0], yaw: 0.2, dist: 22, lift: 7 },
		line: "Three years at Tilleli, from unpaid intern to shipping payments, search and store releases.",
		key: "3",
		name: "Lantern field",
		era: "2021 to 2024",
		x: -24,
		z: -62,
		radius: 14,
		stand: [0, 11],
		view: 0,
		title: "An unpaid internship was still a door.",
		body: [
			"In mid-2021 I joined Tilleli, a US events startup, as an unpaid React Native intern, and took a short paid frontend contract at Bugfixers alongside it. I stayed at Tilleli for nearly three years.",
			"Every lantern here is an event someone made, found nearby, or bought a ticket for. My work grew from screens into Firebase, payments, subscriptions, search, maps and store releases.",
		],
		points: [
			"Firebase from auth to cloud functions",
			"Stripe, RevenueCat, Algolia search, Google Maps and Places",
			"EAS builds, over-the-air updates, App Store and Google Play releases",
		],
		tags: ["React Native", "Expo", "Firebase", "Stripe", "TypeScript"],
		note: "\u201cThe most creative and capable developer we had.\u201d Gary Zlobinskiy, Tilleli client, on LinkedIn, Nov 2022",
	},
	{
		id: "two-shores",
		shot: { at: [7, 4, 0], yaw: 1.5708, dist: 44, lift: 14 },
		line: "One React Native API for in-app updates, with native Kotlin and Swift sides I still maintain.",
		key: "4",
		name: "Two shores",
		era: "2024 to now",
		x: 20,
		z: -96,
		radius: 16,
		stand: [7, 12],
		view: 0.53,
		title: "One bridge between two platforms that disagree.",
		body: [
			"expo-in-app-updates gives React Native apps one small API for in-app updates. Android has Play Core's flexible and immediate flows with progress events. iOS has nothing like it, so the module checks the store version and hands off to the App Store.",
			"I wrote both native sides, in Kotlin and Swift, and I still maintain it; v0.14 shipped on Dec 15, 2026. The lights crossing the bridge are updates.",
		],
		figures: [
			{ value: "79k", label: "npm downloads in the week of Oct 19, 2026" },
			{ value: "308", label: "GitHub stars, Dec 2026" },
		],
		tags: ["Expo Modules", "Kotlin", "Swift", "TypeScript"],
		links: [
			{ label: "Repository", href: "https://github.com/SohelIslamImran/expo-in-app-updates" },
			{ label: "npm", href: "https://www.npmjs.com/package/expo-in-app-updates" },
		],
	},
	{
		id: "strata",
		shot: { at: [0, -4, 0], yaw: 0, dist: 40, lift: 26 },
		line: "I lead full-stack work on Kuno\u2019s B2B platform, carrying each rule from interface to release.",
		key: "5",
		name: "The strata",
		era: "Dec 2023 to now",
		x: -16,
		z: -146,
		radius: 29,
		stand: [0, 25],
		view: 0,
		title: "A rule shown in the interface should hold all the way down.",
		body: [
			"At Kuno I moved from mobile into the whole product, and in March 2026 became Lead Full Stack Engineer. The platform serves learners, company admins and operators, each with different rules, and I lead the full-stack work that carries those rules through the system.",
			"This quarry is that system cut open. Walk down the terraces: the same rule has to survive every layer, and so does the release that ships it. Much of the recent work is AI-agent assisted and always reviewed by the team.",
		],
		points: [
			"Interface: learner, company and admin experiences in React",
			"API: typed TypeScript services, enterprise sign-in, English and French",
			"Data: PostgreSQL and Redis",
			"Access: authorization carried through whole workflows, private data kept where it belongs",
			"Infrastructure: AWS and Terraform, for who and what may deploy, and where",
			"Release: coordination, rollback, and the tests that make shipping routine",
		],
		tags: ["TypeScript", "React", "PostgreSQL", "Redis", "AWS", "Terraform"],
		note: "The codebase is private, so the detail stays general.",
	},
	{
		id: "workbench",
		shot: { at: [0, 1.5, 0], yaw: -0.4, dist: 13, lift: 5 },
		line: "GPhotos, ghosttime and an Android display prototype: small tools I wanted to exist.",
		key: "6",
		name: "Workbench",
		era: "Personal apps and tools",
		x: 44,
		z: -132,
		radius: 10,
		stand: [0, 7],
		view: 0,
		title: "Small things, made because I wanted them.",
		body: ["Personal apps and tools, kept small on purpose. Each cairn is one of them."],
		points: [
			"GPhotos: a 6 MB native Mac app, with an iPhone and iPad companion, that backs up to Google Photos and deletes nothing until Google confirms the upload. Unofficial; not affiliated with Google.",
			"ghosttime: an npm CLI that recreates a Ghostty-style terminal animation, 92 GitHub stars in Dec 2026",
			"Android Mac Display: mirrors a Mac's screen to an Android phone over USB, an AI-assisted prototype",
		],
		links: [
			{ label: "GPhotos", href: "https://github.com/SohelIslamImran/GPhotos" },
			{ label: "ghosttime", href: "https://github.com/SohelIslamImran/ghosttime" },
			{ label: "GitHub", href: "https://github.com/SohelIslamImran" },
		],
		optional: true,
	},
	{
		id: "edge",
		shot: { at: [0, 7, 0], yaw: 0.25, dist: 26, lift: 8 },
		line: "I live in Dhaka and work remotely, and I\u2019m open to products that have to hold up in production.",
		key: "7",
		name: "The edge",
		era: "Next",
		x: 0,
		z: -196,
		radius: 12,
		stand: [0, 9],
		view: 0,
		title: "Building something that has to hold up end to end?",
		body: [
			"What I want next is a wider view: products that have to hold up in production, tools other developers rely on, and helping newer engineers the way other people once helped me.",
			"I live in Dhaka and work remotely. I'm glad to talk about product engineering, React Native, or open source.",
		],
		links: [
			{ label: "Email", href: "mailto:sohelislamimran@gmail.com" },
			{ label: "Résumé", href: "https://sohelislamimran.com/resume" },
			{ label: "GitHub", href: "https://github.com/SohelIslamImran" },
			{ label: "LinkedIn", href: "https://www.linkedin.com/in/sohelislamimran/" },
		],
	},
];

export const trailOrder = ["origin", "first-machine", "lanterns", "two-shores", "strata", "edge"];
