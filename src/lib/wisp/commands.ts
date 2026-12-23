import { actionSwitch, type ActionAllowance, type WispAccent, type WispAction } from "./protocol";

export type VoiceCommand =
	| "mute"
	| "unmute"
	| "captions-on"
	| "captions-off"
	| "stop"
	| "end"
	| "hide"
	| "type"
	| "sing"
	| "split"
	| { action: WispAction };

const PHRASES: Record<Exclude<VoiceCommand, object>, readonly string[]> = {
	mute: [
		"mute",
		"mute yourself",
		"mute your voice",
		"be quiet",
		"quiet",
		"quiet please",
		"shh",
		"shush",
		"hush",
		"silence",
		"go silent",
		"no sound",
		"sound off",
		"turn your voice off",
		"turn off your voice",
		"turn the sound off",
		"turn off the sound",
	],
	unmute: [
		"unmute",
		"unmute yourself",
		"speak up",
		"talk out loud",
		"speak out loud",
		"sound on",
		"turn your voice on",
		"turn on your voice",
		"turn the sound on",
		"turn on the sound",
		"you can talk again",
		"you can speak again",
	],
	"captions-on": [
		"show captions",
		"show the captions",
		"captions on",
		"turn on captions",
		"turn captions on",
		"turn on the captions",
		"show subtitles",
		"subtitles on",
		"turn on subtitles",
		"show the text",
		"show your words",
	],
	"captions-off": [
		"hide captions",
		"hide the captions",
		"captions off",
		"turn off captions",
		"turn captions off",
		"turn off the captions",
		"no captions",
		"hide subtitles",
		"subtitles off",
		"turn off subtitles",
		"no subtitles",
		"hide the text",
	],
	stop: ["stop", "stop talking", "stop it", "wait", "hold on", "never mind", "nevermind", "cancel"],
	end: [
		"bye",
		"bye bye",
		"goodbye",
		"good bye",
		"see you",
		"see ya",
		"see you later",
		"that's all",
		"that's it",
		"that is all",
		"i'm done",
		"we're done",
		"all done",
		"thanks bye",
		"thank you bye",
		"thanks that's all",
		"thank you that's all",
		"end the conversation",
		"end conversation",
		"stop listening",
	],
	hide: ["hide", "hide yourself", "go away", "go hide", "leave me alone", "disappear"],
	type: [
		"let me type",
		"i'll type",
		"i will type",
		"i want to type",
		"type instead",
		"i'd rather type",
		"keyboard",
		"use the keyboard",
	],
	split: [
		"sneeze",
		"do a trick",
		"show me a trick",
		"show me your friends",
		"split in two",
		"surprise me",
	],
	sing: [
		"sing",
		"sing to me",
		"sing me a song",
		"sing something",
		"hum",
		"hum a tune",
		"sing that back",
		"sing it back",
		"sing it again",
	],
};

const THEMES: Record<"light" | "dark", readonly string[]> = {
	dark: [
		"dark mode",
		"dark theme",
		"dark mode on",
		"go dark",
		"make it dark",
		"switch to dark",
		"switch to dark mode",
		"turn on dark mode",
		"night mode",
		"lights off",
		"lights out",
		"turn off the lights",
		"turn the lights off",
		"dim the lights",
	],
	light: [
		"light mode",
		"light theme",
		"light mode on",
		"make it light",
		"make it bright",
		"switch to light",
		"switch to light mode",
		"turn on light mode",
		"day mode",
		"lights on",
		"turn on the lights",
		"turn the lights on",
	],
};

const COLOURS: Record<string, WispAccent> = {
	cobalt: "cobalt",
	blue: "cobalt",
	"dark blue": "cobalt",
	navy: "cobalt",
	sky: "sky",
	"sky blue": "sky",
	"light blue": "sky",
	cyan: "sky",
	teal: "sky",
	turquoise: "sky",
	azure: "azure",
	indigo: "azure",
	periwinkle: "azure",
	tangerine: "tangerine",
	orange: "tangerine",
	red: "tangerine",
	amber: "tangerine",
	coral: "tangerine",
	rust: "tangerine",
	violet: "violet",
	purple: "violet",
	lilac: "violet",
	lavender: "violet",
	magenta: "violet",
	mint: "mint",
	green: "mint",
	emerald: "mint",
	jade: "mint",
};

const ACCENT_LEADS = [
	"change the colour to",
	"change the color to",
	"change the accent to",
	"switch the colour to",
	"switch the color to",
	"set the colour to",
	"set the color to",
	"set the accent to",
	"change colour to",
	"change color to",
	"change accent to",
	"make everything",
	"make the site",
	"make it",
	"turn it",
	"paint it",
	"switch to",
	"go",
	"use",
	"try",
	"colour",
	"color",
	"accent",
].sort((a, b) => b.length - a.length);
const ACCENT_TAILS = ["accent", "colour", "color", "theme", "mode", "instead"];

const PLACES: { names: readonly string[]; bare: boolean; action: WispAction }[] = [
	{ names: ["home", "home page", "homepage"], bare: true, action: { kind: "navigate", href: "/" } },
	{
		names: [
			"projects",
			"project",
			"a project",
			"case study",
			"a case study",
			"case studies",
			"work page",
			"projects page",
		],
		bare: true,
		action: { kind: "navigate", href: "/work" },
	},
	{ names: ["work"], bare: false, action: { kind: "navigate", href: "/work" } },
	{ names: ["resume page", "cv"], bare: true, action: { kind: "navigate", href: "/resume" } },
	{ names: ["resume"], bare: false, action: { kind: "navigate", href: "/resume" } },
	{ names: ["story", "story page"], bare: false, action: { kind: "navigate", href: "/story" } },
	{
		names: ["links", "links page", "profiles", "social links"],
		bare: true,
		action: { kind: "navigate", href: "/links" },
	},
	{
		names: ["field notes", "field notes page"],
		bare: true,
		action: { kind: "navigate", href: "/field-notes" },
	},
	{
		names: ["contact", "contact section", "contact page", "contact details"],
		bare: true,
		action: { kind: "perch", target: "contact-email", path: "/" },
	},
	{
		names: ["email", "email address", "contact email"],
		bare: false,
		action: { kind: "perch", target: "contact-email", path: "/" },
	},
	{
		names: ["experience", "career", "career timeline", "work history"],
		bare: false,
		action: { kind: "show", target: "experience", path: "/" },
	},
	{
		names: ["how i work", "approach", "method", "methods"],
		bare: false,
		action: { kind: "show", target: "how-i-work", path: "/" },
	},
];

const PROJECT_VIEWS: { names: readonly string[]; target: string }[] = [
	{
		names: [
			"show me the demo",
			"show the demo",
			"show me a demo",
			"show me the live demo",
			"show me the live site",
			"open the demo",
			"take me to the demo",
		],
		target: "project-demo",
	},
	{
		names: [
			"show me how it works",
			"show how it works",
			"show me how this works",
			"show how this works",
			"walk me through it",
			"walk me through this",
			"show me the anatomy",
			"show the anatomy",
		],
		target: "project-how-it-works",
	},
	{
		names: ["show me the overview", "show the overview", "start with the overview"],
		target: "project-overview",
	},
	{
		names: [
			"show me the project links",
			"show the project links",
			"open the project links",
			"show me where the project lives",
		],
		target: "project-links",
	},
];
const PROJECT_VIEW_LOOKUP = new Map(
	PROJECT_VIEWS.flatMap(({ names, target }) => names.map((name) => [name, target] as const)),
);
const GO =
	/^(?:open|go to|go back to|back to|take me to|bring me to|jump to|navigate to|show me|show|visit|let's see|let me see|i want to see)(?: (?:the|his|your))? (.+)$/;
const GO_HOME = new Set([
	"go home",
	"take me home",
	"back home",
	"go back home",
	"home sweet home",
]);

const SCROLLS: Record<string, "top" | "bottom" | "next" | "previous"> = {
	"scroll down": "next",
	"scroll down a bit": "next",
	"page down": "next",
	"next section": "next",
	"go to the next section": "next",
	"scroll up": "previous",
	"scroll up a bit": "previous",
	"page up": "previous",
	"previous section": "previous",
	"go to the previous section": "previous",
	"back to top": "top",
	"back to the top": "top",
	"scroll to the top": "top",
	"scroll to top": "top",
	"go to the top": "top",
	"go to top": "top",
	"top of the page": "top",
	"to the top": "top",
	"scroll to the bottom": "bottom",
	"scroll to bottom": "bottom",
	"go to the bottom": "bottom",
	"go to bottom": "bottom",
	"bottom of the page": "bottom",
	"to the bottom": "bottom",
};

const HIDE_AND_SEEK =
	/^(?:(?:let's|lets|let us|wanna|want to|do you want to|can we|shall we|we should|i want to) )?play hide(?: and (?:go )?seek)?(?: with me)?$|^hide and (?:go )?seek(?: with me)?$/;

const LOOKUP = new Map<string, VoiceCommand>(
	(Object.entries(PHRASES) as [Exclude<VoiceCommand, object>, readonly string[]][]).flatMap(
		([command, phrases]) => phrases.map((phrase) => [phrase, command] as const),
	),
);
for (const [mode, phrases] of Object.entries(THEMES) as ["light" | "dark", readonly string[]][]) {
	for (const phrase of phrases) LOOKUP.set(phrase, { action: { kind: "theme", mode } });
}
for (const [phrase, to] of Object.entries(SCROLLS)) {
	LOOKUP.set(phrase, { action: { kind: "scroll", to } });
}

const LEADING =
	/^(?:(?:hey|hi|ok|okay|oh|um|uh|so|and|now|please|wisp|whisp|can you|could you)\s+)+/;
const TRAILING = /(?:\s+(?:please|now|wisp|whisp|thanks|thank you|for now|for a bit|okay|ok))+$/;

export function normalizeUtterance(text: string): string {
	return text
		.toLowerCase()
		.normalize("NFKD")
		.replace(/[̀-ͯ]/g, "")
		.replace(/[‘’]/g, "'")
		.replace(/[^a-z' ]+/g, " ")
		.replace(/\s+/g, " ")
		.trim()
		.replace(LEADING, "")
		.replace(TRAILING, "")
		.trim();
}

function accentCommand(said: string): WispAccent | undefined {
	const lead = ACCENT_LEADS.find((start) => said.startsWith(`${start} `));
	let colour = lead ? said.slice(lead.length + 1) : said;
	const tail = ACCENT_TAILS.find((end) => colour.endsWith(` ${end}`));
	if (tail) colour = colour.slice(0, -(tail.length + 1));
	if (!lead && !tail) return undefined;
	return COLOURS[colour.replace(/^the /, "")];
}

function placeCommand(said: string): WispAction | undefined {
	if (GO_HOME.has(said)) return { kind: "navigate", href: "/" };
	const named = GO.exec(said)?.[1];
	const name = named ?? said.replace(/^(?:the|his|your) /, "");
	for (const place of PLACES) {
		if (!place.names.includes(name)) continue;
		if (!named && !place.bare) return undefined;
		return place.action;
	}
	return undefined;
}

export function voiceCommand(text: string): VoiceCommand | null {
	if (text.length > 80) return null;
	const said = normalizeUtterance(text);
	if (!said || said.split(" ").length > 8) return null;
	const known = LOOKUP.get(said);
	if (known) return known;
	const projectTarget = PROJECT_VIEW_LOOKUP.get(said);
	if (projectTarget) return { action: { kind: "show", target: projectTarget } };
	if (HIDE_AND_SEEK.test(said)) return { action: { kind: "play", game: "hide" } };
	const accent = accentCommand(said);
	if (accent) return { action: { kind: "accent", accent } };
	const place = placeCommand(said);
	return place ? { action: place } : null;
}

export function allowanceFrom(settings: {
	features: { actions: boolean; themeControl: boolean };
	motion: { playful: boolean; roam: boolean };
}): ActionAllowance {
	const { features, motion } = settings;
	return {
		actions: features.actions,
		themeControl: features.themeControl,
		play: motion.playful && motion.roam,
	};
}

export function commandSwitch(
	command: VoiceCommand,
	allow: ActionAllowance,
): keyof ActionAllowance | null {
	if ((command === "sing" || command === "split") && allow.play === false) return "play";
	return typeof command === "object" ? actionSwitch(command.action, allow) : null;
}
