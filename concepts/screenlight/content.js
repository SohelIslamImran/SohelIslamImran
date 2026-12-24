globalThis.SCREENLIGHT = {
	name: "Sohel Islam Imran",
	role: "Lead Full Stack Engineer",
	email: "sohelislamimran@gmail.com",
	resume: "https://sohelislamimran.com/resume",
	scenes: [
		{
			id: "cold", mark: "Cold open", len: 15, chain: true,
			slate: "INT. A HOME IN DHAKA — NIGHT — 2020",
			note: "The phone is the only light in the room: its glow is what lights the hand and the surface around it. Everything is drawn live, with no video and no images.",
			caps: [
				{ a: 0, b: .24, cls: "open", html: "<span class=\"e\"><b>Sohel Islam Imran</b> Lead Full Stack Engineer · Dhaka</span><span class=\"t\">Screenlight<span class=\"wisp\" aria-hidden=\"true\"></span></span><span class=\"s\">I build products end to end, secure at every layer. This short film is how I got here.</span>" },
				{ a: .26, b: .52, cls: "k", html: "Dhaka,<br>2020." },
				{ a: .32, b: .62, cls: "lo", html: "After my school exams, I started reading about freelancing on a phone. We didn't own a computer." },
				{ a: .64, b: .9, cls: "lo", html: "It was a vague plan. I didn't know yet what I'd build." }
			]
		},
		{
			id: "machine", mark: "First machine", len: 13, chain: true,
			slate: "INT. SAME ROOM — NOVEMBER 2020",
			note: "The phone's screen becomes the monitor's: one continuous camera. The monitor's light is the only thing that shows the family. The code is a real beginner exercise, and on the second pass the inputs change.",
			caps: [
				{ a: .1, b: .36, cls: "k", html: "November<br>2020." },
				{ a: .16, b: .42, cls: "lo", html: "My family spent its savings on our first computer, and I chose what to learn on it: web development." },
				{ a: .44, b: .7, cls: "lo", html: "I watched every lesson twice: once to understand it, once to practice it. Then I redid it with different examples." },
				{ a: .72, b: .9, cls: "q", html: "Repetition only helped<br>once I changed the examples." }
			]
		},
		{
			id: "job", mark: "First job", len: 14, chain: true,
			slate: "INT. A DESK IN DHAKA, A TEAM IN NEW JERSEY — 2021",
			note: "The camera falls through the monitor into a phone. The screens are reconstructions: the real app was Tilleli's and its code is private. Each step stands for real work: search, maps, tickets, store releases.",
			caps: [
				{ a: .1, b: .32, cls: "k", html: "2021." },
				{ a: .14, b: .38, cls: "lo", html: "A referral from the course community led to an unpaid internship at Tilleli, a US events startup. For the first time, my code ran in an app people used." },
				{ a: .4, b: .66, cls: "lo", html: "I stayed nearly three years. The work grew from app screens to sign-in, Firebase, payments, search and releases to both stores." },
				{ a: .68, b: .9, cls: "q", html: "“The most creative and capable developer we had.”<small>Tilleli, in their recommendation</small>" }
			]
		},
		{
			id: "stack", mark: "Whole systems", len: 16, chain: true,
			slate: "INT. KUNO, BEHIND THE SCREEN — 2023 TO NOW",
			note: "The phone tips over and becomes the top layer. The rule is Kuno's real requirement; the drawing of it is a reconstruction. Tap the stack, or the button, to send the rule again.",
			caps: [
				{ a: .1, b: .32, cls: "k", html: "Behind<br>the screen." },
				{ a: .14, b: .4, cls: "lo", html: "I joined Kuno in late 2023 on its mobile app. In January 2025 I moved to full-stack work, and in March 2026 I became Lead Full Stack Engineer." },
				{ a: .42, b: .66, cls: "lo", html: "One company's admin must never see another's records. A hidden button means nothing if the API still accepts the request." },
				{ a: .68, b: .9, cls: "q", html: "A button, the permission check behind it, the data it changes, its test and its release are one piece of work." }
			]
		},
		{
			id: "oss", mark: "Open source", len: 13,
			slate: "INT. TWO PLATFORMS, ONE API — 2024 TO NOW",
			note: "The release layer splits into two phones. checkForUpdate() is the module's real entry point, and the counter stops at the npm figure for Oct 19–25, 2026.",
			caps: [
				{ a: .1, b: .32, cls: "k long", html: "expo\u2011in\u2011app\u2011updates." },
				{ a: .14, b: .44, cls: "lo", html: "Android can prompt for an update inside the app. iOS can't. I designed one TypeScript API over both, and I maintain the Kotlin and Swift sides." },
				{ a: .5, b: .95, cls: "stat lo", html: "<b aria-hidden=\"true\" data-count=\"79185\">0</b><span class=\"sr\">79,185 </span>npm downloads, Oct 19–25, 2026 · 302 GitHub stars" }
			]
		},
		{
			id: "reel", mark: "The reel", len: 27,
			slate: "THE REEL — SELECTED WORK",
			note: "Each project gets its own shot and its own light. Open any shot for the full story.",
			caps: []
		},
		{
			id: "wide", mark: "Now", len: 12,
			slate: "EXT. DHAKA, FROM ABOVE — NOW",
			note: "One line leaves Dhaka for New Jersey, where Tilleli's team was. No other pins: a place gets added once there is real work there.",
			caps: [
				{ a: .06, b: .36, cls: "k", html: "Remote<br>since 2021." },
				{ a: .2, b: .6, cls: "lo", html: "Outside Kuno I maintain expo-in-app-updates and build native iPhone and Mac apps. I still work the way I started: change the inputs, watch what breaks, and find out why." },
				{ a: .62, b: .94, cls: "q", html: "Code isn't finished until someone else can change it safely." }
			]
		},
		{
			id: "credits", mark: "Credits", len: 14,
			slate: "END CREDITS",
			note: "Visitors who prefer less motion get cuts instead of camera moves, and the screenplay holds every word of the film as plain text.",
			caps: []
		}
	],
	shots: [
		{
			art: "kuno", light: [255, 120, 96], title: "Kuno", year: "2023 — present", role: "Mobile, then full-stack, now lead engineer", status: "Current role",
			summary: "A B2B learning platform where one company's admin must never see another's records.",
			body: "Kuno helps companies, education providers and communities run professional development through guided peer conversations, in English and French. I joined on the mobile app in late 2023 and now lead full-stack work on the product, its sign-in and permissions, and the way it ships.",
			list: ["Built onboarding, learning paths, peer matching and company workflows across the UI, API and database.", "Enforced role-based access on the server, not just on screen, and verified webhooks and service-to-service calls.", "Added enterprise single sign-on and account linking.", "Helped make releases safer to undo: Playwright checks first, then deployment safeguards and a rollback path."],
			tags: "TypeScript · React · PostgreSQL · AWS · Terraform · SSO / OIDC",
			links: [["kuno-ai.com", "https://www.kuno-ai.com/"]]
		},
		{
			art: "expo", light: [120, 230, 170], title: "expo-in-app-updates", year: "2024 — present", role: "Creator and maintainer", status: "Active · v0.14.0",
			summary: "An Expo module that gives apps one API to prompt for updates on Android and iOS.",
			body: "Old app versions keep old bugs alive. Android can prompt for an update inside the app through Google Play Core; iOS can't, so an app has to look up its App Store version and send people to the store. I designed one TypeScript API over both.",
			list: ["302 GitHub stars (Oct 27, 2026) and 79,185 npm downloads (Oct 19–25, 2026)", "Android side on Google Play Core: availability, staleness, priority and download progress", "iOS side: look up the App Store version for a chosen country, then open the store page"],
			tags: "Expo · React Native · Kotlin · Swift · Android Play Core",
			links: [["npm", "https://www.npmjs.com/package/expo-in-app-updates"], ["GitHub", "https://github.com/SohelIslamImran/expo-in-app-updates"]]
		},
		{
			art: "tilleli", light: [255, 190, 110], title: "Tilleli", year: "2021 — Jan 2024", role: "Intern, then React Native developer", status: "Released on iOS and Android",
			summary: "A US startup's events app: find nearby events, buy or sell tickets, and chat with other attendees.",
			body: "The team needed discovery, tickets, payments, maps and chat on iOS and Android from one codebase. I joined as an intern in 2021, working remotely with the team in New Jersey, and by the end I was responsible for the React Native app on Firebase and its releases to both stores.",
			list: ["Firebase Auth, Firestore, Storage and Cloud Functions", "Stripe and RevenueCat payments, Algolia search, Google Maps and Places, and chat", "EAS builds, over-the-air updates and releases to Google Play and the App Store"],
			tags: "React Native · Expo · Firebase · Stripe · Algolia"
		},
		{
			art: "site", light: [150, 190, 255], title: "sohelislamimran.com", year: "2026", role: "Creator and maintainer", status: "Live",
			summary: "My own site: server-rendered pages, an owner-only editor, and Wisp, a voice companion.",
			body: "I rebuilt this site the way I'd build a client's product. Pages render on the server close to each visitor. Every edit is a revision, visitors only ever read the published version, and drafts stay behind an owner-only editor with its own access checks.",
			list: ["Typed content, D1 migrations, and draft and publish revisions", "The editor guarded in layers: verified Access tokens, an owner allowlist, origin checks and CSRF tokens", "Wisp answers from the published content and stays inside a fixed spending cap"],
			tags: "React · TypeScript · Cloudflare Workers · D1",
			links: [["Visit", "https://sohelislamimran.com"], ["GitHub", "https://github.com/SohelIslamImran/SohelIslamImran"]]
		},
		{
			side: true, art: "side", light: [200, 210, 230], title: "Side reels", year: "2025 — 2026", role: "My own apps and tools", status: "Built outside work",
			summary: "Native iPhone and Mac apps, and a few small tools.",
			body: "",
			list: [], tags: ""
		}
	],
	sides: [
		{
			art: "sdm", title: "SDM", year: "2026", role: "Creator and maintainer", status: "Released · v1.0.11",
			summary: "A native download manager for iPhone, iPad and Mac built to resume after dropped networks, crashes and reboots.",
			body: "SDM splits a file across up to 32 connections, saves progress in crash-safe journals, and resumes from the last saved byte when the server allows it. I built it with several AI coding agents working in parallel, then merged and cross-reviewed their work.",
			list: ["Background downloads on iOS by handing remaining byte ranges to the system downloader", "HLS and DASH turned into MP4 without re-encoding", "Tested against a local server that injects faults"],
			tags: "Swift · SwiftUI · iOS · macOS", links: [["GitHub", "https://github.com/SohelIslamImran/sdm"]]
		},
		{
			art: "gphotos", title: "GPhotos", year: "2026", role: "Creator and maintainer", status: "Released · v1.1.1",
			summary: "A 6 MB Mac app, with an iPhone and iPad companion, that backs up photos and videos to Google Photos. Not affiliated with Google.",
			body: "A backup tool holds irreplaceable files, so it has to be careful before it is clever. Nothing is removed until Google Photos confirms the upload and the file's contents are checked again.",
			list: ["A grid built and tested for 100,000 items", "Search, people and memories kept on the device"],
			tags: "Swift · SwiftUI · macOS · iOS", links: [["GitHub", "https://github.com/SohelIslamImran/GPhotos"]]
		},
		{
			art: "rizq", title: "Rizq", year: "2026", role: "Creator", status: "In development",
			summary: "A private, offline-first finance app for iPhone that works out zakat from what you actually hold.",
			body: "There is no backend: the data stays on the iPhone, encrypted, unless you copy it to your own iCloud. Every amount is stored in integer minor units to avoid floating-point errors.",
			list: [], tags: "Swift · SwiftUI · iOS · WidgetKit"
		},
		{
			art: "ghost", title: "ghosttime", year: "2025 — present", role: "Creator and maintainer", status: "Maintained · 87 stars",
			summary: "The animated ghost from ghostty.org, as a command you can run in your terminal.",
			body: "It plays centered in your terminal in the colour you pick, pauses when the terminal loses focus, and has no runtime dependencies.",
			list: [], tags: "TypeScript · CLI · npm", links: [["npm", "https://www.npmjs.com/package/ghosttime"], ["GitHub", "https://github.com/SohelIslamImran/ghosttime"]]
		},
		{
			art: "tailsync", title: "TailSync", year: "2026", role: "Creator", status: "Experimental",
			summary: "A personal experiment that sends photos and files from an iPhone to my other devices over Tailscale.",
			body: "Automatic deletion is off by default; when on, an original is deleted only after every enabled destination confirms delivery.",
			list: [], tags: "Swift · iOS · Tailscale · PhotoKit", links: [["GitHub", "https://github.com/SohelIslamImran/TailSync"]]
		}
	],
	credits: [
		["A film by", "Sohel Islam Imran"],
		["Based on a true story", "From first computer to lead engineer"],
		["Lit by", "One phone (2020) · One family computer (2020) · Many other people's phones (2021 —)"],
		["Product engineering", "TypeScript · React · TanStack · Elysia · Bun · PostgreSQL · Redis"],
		["Access and security", "Server-side permissions · Single sign-on · Verified service calls"],
		["Delivery", "AWS · Terraform · Docker · GitHub Actions · Playwright · Cloudflare"],
		["Mobile and native", "React Native · Expo · Firebase · Kotlin · Swift · SwiftUI"],
		["Also appearing", "Five Stack Overflow answers, about 280,000 people reached"],
		["Filmed on location in", "Dhaka, Bangladesh · UTC+6 · Remote since 2021"]
	],
	links: [
		["Résumé", "https://sohelislamimran.com/resume"],
		["GitHub", "https://github.com/SohelIslamImran"],
		["LinkedIn", "https://www.linkedin.com/in/sohelislamimran/"],
		["Stack Overflow", "https://stackoverflow.com/users/17672428/sohel-islam-imran"],
		["npm", "https://www.npmjs.com/~sohelislamimran"]
	]
};
