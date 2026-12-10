import { actionSwitch, type ActionAllowance, type WispAccent, type WispAction } from "./protocol";

/**
 * Things a visitor can simply say to Wisp instead of looking for a button:
 * "be quiet", "show captions", "bye", "dark mode", "make it violet", "go
 * home", "scroll down", "let's play hide and seek". Only a whole, short
 * utterance counts, so a real question that happens to contain one of these
 * words ("why did he stop using Rust?") still goes to Wisp's brain. Matching
 * is local and free: a command never costs an AI turn. The server knows the
 * same commands: a spoken one it hears comes back as words only, and the
 * browser runs it.
 *
 * "Hide" alone tucks Wisp away; hide and seek needs "play" or "and seek".
 *
 * Commands that act on the page keep to the same CMS switches as the
 * model's cues (`commandSwitch`): with page actions or theme control off,
 * Wisp says so instead of doing it.
 */

export type VoiceCommand =
	/** Stop making sound; Wisp keeps talking with its face and captions. */
	| "mute"
	| "unmute"
	| "captions-on"
	| "captions-off"
	/** Stop what Wisp is saying and listen. */
	| "stop"
	/** End the conversation; Wisp waves and goes back to roaming. */
	| "end"
	/** Tuck Wisp away into its corner tab. */
	| "hide"
	/** Rest the ears and open the text box. */
	| "type"
	/** Something to do on the page, run exactly like an action in one of Wisp's replies. */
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

/**
 * Colour words for the site's six accents (`ACCENTS`), by the nearest one:
 * cobalt is a deep blue, sky a sea blue, azure an indigo blue, tangerine a
 * burnt orange, violet a purple, mint an emerald green. Colours with no near
 * accent (pink, yellow) go to Wisp's brain, which can say what's closest.
 */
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

/** How an accent request opens ("make it …") or ends ("… accent"); a bare colour is not a command. */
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

/**
 * Places to go. A page by name ("the resume"), with or without a verb in
 * front ("open the resume", "take me to his story"); `bare` names may also be
 * said alone. Contact is a section of the home page: Wisp goes and sits on
 * the email address, as its full stop.
 */
const PLACES: { names: readonly string[]; bare: boolean; action: WispAction }[] = [
	{ names: ["home", "home page", "homepage"], bare: true, action: { kind: "navigate", href: "/" } },
	{
		names: ["projects", "work page", "projects page"],
		bare: true,
		action: { kind: "navigate", href: "/work" },
	},
	{ names: ["work"], bare: false, action: { kind: "navigate", href: "/work" } },
	{ names: ["resume page", "cv"], bare: true, action: { kind: "navigate", href: "/resume" } },
	// "Resume" alone may mean "carry on": it needs a verb ("open the resume").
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
];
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

/** "Let's play hide and seek", "play hide", "hide and go seek with me". */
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

/** Politeness and Wisp's name around a command don't change it. */
const LEADING =
	/^(?:(?:hey|hi|ok|okay|oh|um|uh|so|and|now|please|wisp|whisp|can you|could you)\s+)+/;
const TRAILING = /(?:\s+(?:please|now|wisp|whisp|thanks|thank you|for now|for a bit|okay|ok))+$/;

/** Lower case, accents, curly quotes and punctuation gone, extra spaces and filler trimmed. */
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
	// A bare colour ("blue") may be an answer to something; it takes a lead or a tail.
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

/** The command a short utterance is, or null when it is anything else (a question for Wisp). */
export function voiceCommand(text: string): VoiceCommand | null {
	if (text.length > 80) return null;
	const said = normalizeUtterance(text);
	if (!said || said.split(" ").length > 8) return null;
	const known = LOOKUP.get(said);
	if (known) return known;
	if (HIDE_AND_SEEK.test(said)) return { action: { kind: "play", game: "hide" } };
	const accent = accentCommand(said);
	if (accent) return { action: { kind: "accent", accent } };
	const place = placeCommand(said);
	return place ? { action: place } : null;
}

/** The CMS allowance in the browser's settings (or the server's), read as the server reads it for a reply. */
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

/**
 * The switch that keeps a command from running, or null. Wisp's own controls
 * (mute, captions, stop, goodbye, hiding, typing) always run.
 */
export function commandSwitch(
	command: VoiceCommand,
	allow: ActionAllowance,
): keyof ActionAllowance | null {
	return typeof command === "object" ? actionSwitch(command.action, allow) : null;
}
