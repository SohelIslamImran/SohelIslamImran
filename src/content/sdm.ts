export const links = [
	{
		id: "video",
		label: "Video page",
		url: "https://video.example/watch/aurora",
		title: "Aurora over the fjord",
		kind: "Video and audio, joined into one MP4",
		peers: "connections",
		lanes: 8,
		art: ["#0b3d4f", "#3fe0b5", "#a06bff"],
		versions: [
			{ label: "2160p HDR", size: 1840 },
			{ label: "1080p", size: 612 },
			{ label: "Audio only", size: 46 },
		],
	},
	{
		id: "podcast",
		label: "Podcast",
		url: "https://feeds.example/night-shift/42",
		title: "Night Shift, episode 42",
		kind: "Artwork and chapters written into the file",
		peers: "connections",
		lanes: 4,
		art: ["#2a1446", "#ff7a59", "#ffd36e"],
		versions: [
			{ label: "Original MP3", size: 88 },
			{ label: "M4A, smaller", size: 54 },
		],
	},
	{
		id: "magnet",
		label: "Magnet",
		url: "magnet:?xt=urn:btmh:open-dataset",
		title: "Open climate dataset",
		kind: "Pieces verified as they arrive",
		peers: "peers",
		lanes: 10,
		art: ["#06283d", "#47b5ff", "#dff6ff"],
		versions: [
			{ label: "All files", size: 2300 },
			{ label: "Readme and maps", size: 410 },
		],
	},
	{
		id: "file",
		label: "Disk image",
		url: "https://downloads.example/toolkit-3.2.dmg",
		title: "Toolkit 3.2",
		kind: "Published checksum found and verified",
		peers: "connections",
		lanes: 6,
		art: ["#1b1b2f", "#9aa7ff", "#e9e7ff"],
		versions: [{ label: "Universal", size: 744 }],
	},
] as const;
export type SampleLink = (typeof links)[number];

export const ways = [
	[
		"Action button",
		"Copy a link in any app, then press. The download appears in the Dynamic Island.",
	],
	["Back Tap", "Double-tap the back of your iPhone to grab the link you just copied."],
	["Control Center", "Add the Grab control and start a download from anywhere."],
	["Safari", "A glass download button floats over videos on the page."],
	["Share sheet", "Share a link to SDM. Direct files start straight away."],
	["⌃⌥D on Mac", "Grab the page in the front browser window."],
] as const;

export const afterLeaving = [
	["You switch apps", "The full engine keeps running while iOS gives it time."],
	[
		"iOS takes the time back",
		"Remaining byte ranges of direct files move to the system downloader. SDM is woken to verify and join them.",
	],
	[
		"You swipe SDM away",
		"Checkpoints are saved. On the next launch it continues from the last byte it wrote.",
	],
	["You close the Mac window", "Downloads carry on from the menu bar."],
] as const;

export const features = [
	[
		"Fast by default",
		"Up to 32 connections per file. When one lane finishes, it takes half of the range predicted to finish last. Boost can split a file across Wi-Fi, cellular and Ethernet at once.",
	],
	[
		"Finds what’s there",
		"Paste a page and SDM offers every version it found, with codec, frame rate, HDR and language. A built-in browser lists the media each page plays.",
	],
	[
		"Hard to break",
		"Waits while offline, retries with backoff, refreshes expired links where possible and saves progress in crash-safe journals.",
	],
	[
		"Ready when it lands",
		"Subtitles, artwork and chapters go into the file. Trim, convert or play it offline with Picture in Picture.",
	],
	[
		"Private when you need it",
		"Private downloads live in an authenticated vault, hidden from widgets, Spotlight and Shortcuts.",
	],
	[
		"Collections",
		"Tags, smart collections and per-download folders keep the library tidy on every device.",
	],
] as const;

export const questions = [
	[
		"Can I download SDM?",
		"SDM is a personal build for iPhone, iPad and Mac. There’s no public release yet. Get in touch if you’d like to try it.",
	],
	[
		"Does the demo download anything?",
		"No. The links and files are samples, and the transfer is simulated in this page.",
	],
	[
		"What about protected video?",
		"SDM refuses streams protected by DRM instead of trying to break them.",
	],
	[
		"What happens if I swipe the app away?",
		"iOS stops every app’s transfers when you do. SDM saves its place first and continues on the next launch.",
	],
] as const;
