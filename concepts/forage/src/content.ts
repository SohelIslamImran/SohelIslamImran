export type Link = { label: string; href: string };

export type Specimen = {
	id: string;
	no: string;
	name: string;
	sub: string;
	kicker: string;
	title: string;
	body: string[];
	facts?: { value: string; label: string }[];
	quote?: string;
	links?: Link[];
	across?: { title: string; text: string }[];
	x: number;
	y: number;
	weight: number;
	kind: "origin" | "work" | "craft" | "open" | "crumb" | "edge";
};

export const person = {
	name: "Sohel Islam Imran",
	role: "Lead Full Stack Engineer",
	line: "I follow product problems all the way through the stack.",
	proof: "Leading full-stack work on a B2B learning platform, from access rules to releases. Creator of expo-in-app-updates, at 72k npm downloads a week. Five years shipping web and mobile software.",
	email: "sohelislamimran@gmail.com",
};

export const specimens: Specimen[] = [
	{
		id: "origin",
		no: "00",
		name: "A first computer",
		sub: "2020 · where it started",
		kicker: "Inoculation · November 2020",
		title: "My family made a bet before there was any proof.",
		body: [
			"I passed SSC in 2020 with no coding background, no computer, and only a phone to read about the internet on. That November my family spent their savings on a computer.",
			"A month later I started a six-month web course. I watched every lesson twice, once to understand it and once to build along, and spent a lot of time answering other learners' questions. Six months after that I was working in a production React Native codebase.",
		],
		quote: "Watch it twice. Build it once. Then change it.",
		x: 0,
		y: 0,
		weight: 0.4,
		kind: "origin",
	},
	{
		id: "platform",
		no: "01",
		name: "B2B learning platform",
		sub: "2023–now · lead full-stack",
		kicker: "2023 – now · Lead Full Stack Engineer",
		title: "Carrying access rules from the screen to the database.",
		body: [
			"A professional-development platform built around guided peer conversations, with a remote team in Paris. I joined to build mobile features, moved into the services and data behind them in 2025, and have led full-stack work since March 2026.",
			"Learners, company admins and operators each work under different rules. I carry those rules through whole workflows, from the interface through the API to the database, and harden the boundaries around private data and outside services. I also work on the release path: coordination, rollback, and the deployment identity it runs under. I help choose the technology and mentor teammates.",
		],
		facts: [
			{ value: "3", label: "kinds of user, one set of rules" },
			{ value: "UI → DB", label: "authorization across whole workflows" },
			{ value: "Lead", label: "full-stack, since March 2026" },
		],
		across: [
			{ title: "Product", text: "Onboarding, learning paths, peer matching and sessions, end to end in React, Elysia on Bun, Drizzle, PostgreSQL and Redis." },
			{ title: "Access", text: "Role-aware authorization across whole workflows, enterprise sign-in and account linking, and service authentication." },
			{ title: "Delivery", text: "Release coordination, rollback, AWS and Terraform deployment identity, CI, and Playwright end-to-end tests." },
			{ title: "Mobile", text: "React Native and Expo through to store release, and native modules in Kotlin and Swift." },
		],
		x: 0.46,
		y: -0.3,
		weight: 1,
		kind: "work",
	},
	{
		id: "expo",
		no: "02",
		name: "expo-in-app-updates",
		sub: "72k npm downloads a week",
		kicker: "2024 – now · Creator and maintainer",
		title: "One small API over two very different platforms.",
		body: [
			"Android has Play Core's flexible and immediate update flows with progress events. iOS has nothing equivalent, so the module checks the store version and hands off to the App Store. I wrote both native sides, in Kotlin and Swift, and still maintain it.",
		],
		facts: [
			{ value: "72,220", label: "npm downloads, week of Oct 5–11, 2026" },
			{ value: "301", label: "GitHub stars, Oct 2026" },
			{ value: "New Arch", label: "compatible, React Native Directory" },
		],
		links: [
			{ label: "npm", href: "https://www.npmjs.com/package/expo-in-app-updates" },
			{ label: "Source", href: "https://github.com/SohelIslamImran/expo-in-app-updates" },
		],
		x: -0.48,
		y: -0.36,
		weight: 0.9,
		kind: "open",
	},
	{
		id: "tilleli",
		no: "03",
		name: "Tilleli events app",
		sub: "2021–2024 · React Native",
		kicker: "2021 – 2024 · React Native developer",
		title: "Three years on one product, from intern to store releases.",
		body: [
			"A US startup's social events app: create events, find ones nearby, buy and sell tickets. I joined as an intern and stayed nearly three years.",
			"The work grew from screens into Firebase auth and functions, Stripe and RevenueCat payments, Algolia search, Google Maps and Places, EAS builds, over-the-air updates and store releases. Most of it I learned from documentation, mistakes, and not letting go of a problem until it was fixed.",
			"In 2021 I also took a three-month frontend contract alongside it, building a learning web app and its admin dashboard in React against REST APIs.",
		],
		quote: "“The most creative and capable developer we had.” — the client, 2022",
		x: 0.4,
		y: 0.42,
		weight: 0.65,
		kind: "work",
	},
	{
		id: "stackoverflow",
		no: "04",
		name: "Stack Overflow answers",
		sub: "Answers since 2021",
		kicker: "Since 2021 · Answers",
		title: "Helping other learners was how I learned.",
		body: [
			"The habit from the course never stopped. I answer questions on React Native, Expo, Firebase and React, usually the ones I had to dig through documentation and source to solve myself.",
		],
		facts: [{ value: "280k", label: "people reached by my answers" }],
		links: [{ label: "Profile", href: "https://stackoverflow.com/users/17672428/sohel-islam-imran" }],
		x: -0.42,
		y: 0.38,
		weight: 0.35,
		kind: "open",
	},
	{
		id: "crumbs",
		no: "05",
		name: "Side projects",
		sub: "ghosttime, TailSync and more",
		kicker: "Small things, built to learn",
		title: "Small tools I built for myself.",
		body: [
			"ghosttime brings Ghostty's terminal animation to any terminal (87 stars). TailSync sends photos from an iPhone to my own devices over Taildrop and only deletes originals after every device confirms. Android Mac Display streams H.264 from macOS to an Android phone over USB.",
		],
		links: [
			{ label: "ghosttime", href: "https://github.com/SohelIslamImran/ghosttime" },
			{ label: "TailSync", href: "https://github.com/SohelIslamImran/TailSync" },
			{ label: "Android Mac Display", href: "https://github.com/SohelIslamImran/AndroidMacDisplay" },
		],
		x: -0.76,
		y: 0.02,
		weight: 0.2,
		kind: "crumb",
	},
	{
		id: "plate",
		no: "06",
		name: "This portfolio",
		sub: "WebGL2, no libraries",
		kicker: "How this page works",
		title: "No brain, four rules, and your light.",
		body: [
			"Each agent senses the trail ahead, left and right, turns toward the strongest, steps, and leaves a little trail behind. Food releases a slow attractant; light is subtracted; agents that go too long without food leave fainter trails, so dead ends fade. Nothing else is programmed. The routes come out of those rules, so every visit grows a different network.",
			"It runs in WebGL2 fragment shaders with no libraries, and costs nothing to serve. The production portfolio is TanStack Start on Cloudflare Workers, with an owner-only CMS publishing revisioned content from D1.",
		],
		links: [{ label: "Source", href: "https://github.com/SohelIslamImran/SohelIslamImran" }],
		x: -0.1,
		y: -0.78,
		weight: 0.2,
		kind: "craft",
	},
	{
		id: "edge",
		no: "07",
		name: "Contact",
		sub: "Email · GitHub · LinkedIn",
		kicker: "Contact · UTC+6",
		title: "Building something that has to hold up end to end?",
		body: [
			"Open to remote work and thoughtful collaborations on products with real operational depth: access rules, data, releases, and the mobile apps on top.",
			"I usually reply within two working days. Write to sohelislamimran@gmail.com.",
		],
		links: [
			{ label: "Email", href: "mailto:sohelislamimran@gmail.com" },
			{ label: "GitHub", href: "https://github.com/SohelIslamImran" },
			{ label: "LinkedIn", href: "https://www.linkedin.com/in/sohelislamimran/" },
			{ label: "Résumé", href: "https://sohelislamimran.com/resume" },
		],
		x: 0.12,
		y: 0.8,
		weight: 0.4,
		kind: "edge",
	},
];

export const veins: [string, string][] = [
	["origin", "platform"],
	["origin", "expo"],
	["origin", "tilleli"],
	["origin", "stackoverflow"],
	["platform", "edge"],
	["platform", "tilleli"],
	["platform", "plate"],
	["expo", "plate"],
	["expo", "crumbs"],
	["expo", "stackoverflow"],
	["tilleli", "edge"],
	["stackoverflow", "crumbs"],
	["stackoverflow", "edge"],
];

export const tokyo: [string, number, number][] = [
	["Tokyo", 0, 0],
	["Shinjuku", -0.1, -0.02],
	["Ikebukuro", -0.08, -0.12],
	["Ueno", 0.04, -0.08],
	["Shinagawa", -0.02, 0.12],
	["Kawasaki", -0.08, 0.24],
	["Yokohama", -0.18, 0.38],
	["Ofuna", -0.26, 0.56],
	["Yokosuka", -0.1, 0.66],
	["Fujisawa", -0.38, 0.58],
	["Machida", -0.44, 0.26],
	["Hachioji", -0.7, 0.04],
	["Tachikawa", -0.52, -0.06],
	["Kokubunji", -0.4, -0.06],
	["Omiya", -0.12, -0.42],
	["Kawagoe", -0.4, -0.4],
	["Kasukabe", 0.12, -0.5],
	["Kashiwa", 0.3, -0.32],
	["Matsudo", 0.2, -0.18],
	["Funabashi", 0.34, 0.0],
	["Chiba", 0.5, 0.18],
	["Narita", 0.76, -0.12],
	["Tsukuba", 0.46, -0.66],
	["Kisarazu", 0.36, 0.56],
];

export const rail: string[][] = [
	["Fujisawa", "Ofuna", "Yokohama", "Kawasaki", "Shinagawa", "Tokyo"],
	["Ofuna", "Yokosuka"],
	["Tokyo", "Shinjuku", "Kokubunji", "Tachikawa", "Hachioji"],
	["Hachioji", "Machida", "Yokohama"],
	["Tachikawa", "Kawasaki"],
	["Shinjuku", "Ikebukuro", "Omiya"],
	["Tokyo", "Ueno", "Omiya"],
	["Omiya", "Kawagoe"],
	["Ikebukuro", "Kawagoe"],
	["Ueno", "Kasukabe"],
	["Ueno", "Matsudo", "Kashiwa", "Tsukuba"],
	["Tokyo", "Funabashi", "Chiba", "Narita"],
	["Chiba", "Kisarazu"],
	["Kokubunji", "Omiya", "Matsudo", "Funabashi"],
];
