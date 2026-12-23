globalThis.SCREENLIGHT = {
	email: "sohelislamimran@gmail.com",
	scenes: [
		{
			id: "cold", mark: "Cold open", len: 11,
			slate: "INT. A HOME IN DHAKA — NIGHT — 2020",
			note: "Every frame is drawn live on a canvas: no video files and no images, about 85 KB of code in all. The screens are reconstructions; the facts in the captions are real.",
			caps: [
				{ a: .1, b: .42, cls: "k", html: "Dhaka,<br>2020." },
				{ a: .3, b: .62, cls: "lo", html: "I passed my school exams. College was out of reach for the moment. I had no computer and no coding background." },
				{ a: .64, b: .95, cls: "lo", html: "What I had was a phone, and a question." }
			]
		},
		{
			id: "title", mark: "Title", len: 7,
			slate: "MAIN TITLE",
			note: "The full stop after the title is Wisp, the living drop from the headline of the real site. Scroll is the playhead: Space plays, J K L shuttle like an editing suite, arrow keys cut between scenes.",
			caps: [
				{ a: .12, b: .9, cls: "c title", html: "Screenlight<span class=\"wisp\" aria-hidden=\"true\"></span>" },
				{ a: .3, b: .9, cls: "c sub", html: "Sohel Islam Imran, Lead Full Stack Engineer.<br>A true story, lit only by the screens it happened on." }
			]
		},
		{
			id: "machine", mark: "First machine", len: 13,
			slate: "INT. SAME ROOM — NOVEMBER 2020",
			note: "The monitor wakes the way old screens did, a line that opens into a picture, and its light is the only thing that shows the family. The code on screen is a real beginner exercise, and on the second watch it gets changed.",
			caps: [
				{ a: .04, b: .36, cls: "k", html: "November<br>2020." },
				{ a: .14, b: .4, cls: "lo", html: "My family used their savings to buy me a computer. They made that bet before there was any proof." },
				{ a: .42, b: .7, cls: "lo", html: "A month later I joined a six-month web course. I watched every lesson twice: once to understand it, once to build along." },
				{ a: .72, b: .97, cls: "q", html: "Watch it twice.<br>Build it once.<br>Then change it." }
			]
		},
		{
			id: "job", mark: "First job", len: 14,
			slate: "INT. A DESK IN DHAKA, A STARTUP IN THE US — 2021",
			note: "The screens are reconstructions, drawn from simple shapes: the real app was Tilleli’s, and its code is not public. Each step stands for real work: search, maps, tickets, store releases.",
			caps: [
				{ a: .04, b: .3, cls: "k", html: "2021." },
				{ a: .1, b: .34, cls: "lo", html: "An unpaid internship was still a door. Tilleli, a US events startup. My first real codebase." },
				{ a: .36, b: .66, cls: "lo", html: "I stayed nearly three years. The work grew from screens into Firebase, payments, subscriptions, search, maps, and App Store and Google Play releases." },
				{ a: .68, b: .97, cls: "q", html: "“The most creative and capable developer we had.”<small>Tilleli, in their 2022 recommendation</small>" }
			]
		},
		{
			id: "stack", mark: "Whole systems", len: 15,
			slate: "INT. THE WHOLE STACK — 2023 TO NOW",
			note: "Tap the stack, or the button, to send another rule through. The beam crosses every layer, because a check that lives in only one of them is not a check. The rule is an example of the kind of work, not code from a private codebase.",
			caps: [
				{ a: .04, b: .3, cls: "k", html: "The scope<br>widens." },
				{ a: .12, b: .4, cls: "lo", html: "I joined Kuno in late 2023 to work on mobile. Over two years the work moved into services, data, sign-in, security and delivery." },
				{ a: .4, b: .64, cls: "lo", html: "Since March 2026 I have been Lead Full Stack Engineer." },
				{ a: .66, b: .97, cls: "lo", html: "The part I care about most is the space between layers. A rule shown in the interface should also hold on the server, in the data, and in the release." }
			]
		},
		{
			id: "oss", mark: "Open source", len: 13,
			slate: "INT. TWO PLATFORMS, ONE API — 2024 TO NOW",
			note: "checkForUpdate() is the module’s real entry point. The counter stops at the real npm figure for the week of Oct 5–11, 2026.",
			caps: [
				{ a: .04, b: .3, cls: "k long", html: "expo\u2011in\u2011app\u2011updates." },
				{ a: .12, b: .44, cls: "lo", html: "Android has Play's update flows. iOS has nothing like it. One small API covers both. I wrote the Kotlin and the Swift, and I still maintain it." },
				{ a: .5, b: .97, cls: "stat lo", html: "<b aria-hidden=\"true\" data-count=\"72220\">0</b><span class=\"sr\">72,220 </span>npm downloads in one week of October 2026 · 301 GitHub stars" }
			]
		},
		{
			id: "reel", mark: "The reel", len: 14,
			slate: "THE REEL — SELECTED WORK",
			note: "Open any frame for the full scene. The strip is a native scroller, so touch, trackpad and arrow keys all work.",
			caps: []
		},
		{
			id: "wide", mark: "Wider view", len: 12,
			slate: "EXT. DHAKA, FROM ABOVE — NOW",
			note: "No pins on this map. The lines run on into the dark on purpose: a place gets added after it has been visited.",
			caps: [
				{ a: .06, b: .36, cls: "k", html: "Still in<br>motion." },
				{ a: .2, b: .6, cls: "lo", html: "Next: products with real operational depth, tools other developers rely on, and helping newer engineers the way others helped me. Remotely, and seeing more of the world." },
				{ a: .62, b: .96, cls: "q", html: "Dhaka is the origin point,<br>not the edge of the map." }
			]
		},
		{
			id: "credits", mark: "Credits", len: 14,
			slate: "END CREDITS",
			note: "Visitors who prefer less motion get cuts instead of dissolves, and the screenplay holds every word of the film as plain text.",
			caps: []
		}
	],
	projects: [
		{
			title: "B2B learning platform", year: "2023 — now", role: "Lead full-stack engineer at Kuno", status: "Private codebase",
			summary: "Training turned into practice: diagnostics, personal pathways, peer matching and guided conversations.",
			body: "One product serves learners, company admins and operators, each with different rules. I carry those rules through the whole system, and work on the release path that ships it safely. The codebase is private, so this stays general.",
			list: ["Authorization applied across the workflow, not at one UI gate", "Enterprise sign-in, bilingual UI and AI-assisted workflows", "Safer releases: deployment identity, rollback and tests"],
			tags: "TypeScript · React · Elysia · PostgreSQL · AWS"
		},
		{
			title: "expo-in-app-updates", year: "2024 — now", role: "Creator and maintainer", status: "Open source",
			summary: "One small API for in-app updates on Android and iOS.",
			body: "Android gets Play Core's flexible and immediate update flows with progress events. iOS has no equivalent, so the module checks the store version and hands off to the App Store. I wrote both native sides.",
			list: ["72,220 npm downloads in the week of Oct 5–11, 2026", "301 GitHub stars and 18 forks (Oct 2026)", "Listed as New Architecture compatible in React Native Directory"],
			tags: "Expo Modules · Kotlin · Swift · TypeScript",
			links: [["npm", "https://www.npmjs.com/package/expo-in-app-updates"], ["GitHub", "https://github.com/SohelIslamImran/expo-in-app-updates"]]
		},
		{
			title: "Tilleli events app", year: "2021 — 2024", role: "React Native developer", status: "Past role",
			summary: "A social events app: create events, find ones nearby, buy and sell tickets.",
			body: "My first professional codebase. I started as an intern and grew with the product for nearly three years, from UI work to payments, search, maps, subscriptions and store releases.",
			list: ["Firebase-backed features from auth to cloud functions", "Payments, subscriptions, Algolia search and Google Maps", "EAS builds, App Store and Google Play releases"],
			tags: "React Native · Expo · Firebase · Stripe · RevenueCat"
		},
		{
			title: "sohelislamimran.com", year: "2026", role: "Designer and engineer", status: "Live",
			summary: "Server-rendered on Cloudflare Workers, with an owner-only CMS that publishes revisioned content from D1.",
			body: "Built with TanStack Start and React 19. Public pages only ever read published content; drafts stay behind Cloudflare Access, with token, origin and CSRF checks on every change.",
			list: ["Full-document SSR with typed routes", "Draft and publish revisions", "Wisp, a voice companion that lives in the headline"],
			tags: "TanStack Start · Cloudflare Workers · D1",
			links: [["Visit", "https://sohelislamimran.com"], ["GitHub", "https://github.com/SohelIslamImran/SohelIslamImran"]]
		},
		{
			side: true, title: "ghosttime", year: "2025", role: "Creator", status: "npm CLI",
			summary: "Ghostty's terminal animation for any terminal.",
			body: "A small TypeScript CLI with colour options, a timer, and pause on focus loss.",
			list: ["87 GitHub stars (Oct 2026)"], tags: "TypeScript · CLI",
			links: [["npm", "https://www.npmjs.com/package/ghosttime"], ["GitHub", "https://github.com/SohelIslamImran/ghosttime"]]
		},
		{
			side: true, title: "TailSync", year: "2026", role: "Creator", status: "Experiment",
			summary: "Sends photos and files to my own devices over Taildrop, with per-device delivery tracking.",
			body: "Originals are only deleted, if you opt in, after every enabled device confirms delivery.",
			list: [], tags: "Swift · iOS · PhotoKit · Tailscale",
			links: [["GitHub", "https://github.com/SohelIslamImran/TailSync"]]
		},
		{
			side: true, title: "Android Mac Display", year: "2025", role: "Creator", status: "Prototype",
			summary: "An Android phone as a second Mac display over USB.",
			body: "Streams H.264 from macOS through ADB port forwarding. A Swift and Kotlin prototype, built with AI assistance.",
			list: [], tags: "Swift · Kotlin · macOS · Android",
			links: [["GitHub", "https://github.com/SohelIslamImran/AndroidMacDisplay"]]
		}
	],
	credits: [
		["A film by", "Sohel Islam Imran"],
		["Based on a true story", "“From first principles”, 2025"],
		["Lit by", "One phone (2020) · One family computer (2020) · Many other people's phones (2021 —)"],
		["Product engineering", "TypeScript · React · TanStack · Elysia · Bun · Drizzle · PostgreSQL · Redis"],
		["Access and security", "Role-aware authorization · Enterprise sign-in · Service auth"],
		["Delivery", "AWS · Terraform · Docker · GitHub Actions · Playwright · Cloudflare"],
		["Mobile and native", "React Native · Expo · EAS · Firebase · Kotlin · Swift"],
		["Also appearing", "Stack Overflow answers that have reached 280,000 people"],
		["Filmed on location in", "Dhaka, Bangladesh · UTC+6"]
	],
	links: [
		["GitHub", "https://github.com/SohelIslamImran"],
		["LinkedIn", "https://www.linkedin.com/in/sohelislamimran/"],
		["Stack Overflow", "https://stackoverflow.com/users/17672428/sohel-islam-imran"],
		["npm", "https://www.npmjs.com/~sohelislamimran"],
		["The full story", "https://www.linkedin.com/posts/sohelislamimran_fromzerotoengineer-careerjourney-selftaught-share-7341153852773027841-A9AX"]
	]
};
