import type { WispAction } from "./protocol";

/**
 * Wisp's own lines, in its voice: deadpan, warm, short. No exclamation marks
 * unless something is truly startling; no owner names (they come from the
 * content, through the model).
 *
 * Every visit opens with a silent welcome, a moment after the page loads: a
 * flip, a sparkle and one line (browsers allow no sound before a tap). A first
 * visit then says how to talk to it (`HOW_TO`), its only manual. The first tap
 * that opens its ears gets a spoken hello (`LISTEN_FIRST`). `{hello}` becomes
 * a greeting for the visitor's time of day.
 */
export const INTRO_LINES = [
	"{hello}. I'm Wisp. I live here.",
	"{hello}. I'm Wisp, the small light around here.",
	"{hello}. Wisp. I know this place by heart.",
];

/**
 * A first visit to the home page while Wisp sleeps as the full stop at the
 * end of the headline (`appearance.home`): it was the dot all along.
 */
export const HOME_INTRO_LINES = [
	"Psst. The full stop up there? That was me.",
	"{hello}. That full stop in the headline? Me. I'm Wisp.",
];

/**
 * A first visit's second line: how to talk to Wisp. Every control is a
 * gesture or a word, so this is the only manual. By pointer and by whether
 * it can listen today.
 */
export const HOW_TO = {
	touch: "Tap me to talk. Double tap to mute me, hold me to say goodbye.",
	mouse: "Click me to talk. Double click to mute me, hold me down to say goodbye.",
	touchTyping: "Tap me and type. Hold me to say goodbye.",
	mouseTyping: "Click me and type. Hold me down to say goodbye.",
} as const;

/** "Good morning" and friends, by the visitor's own clock. */
export function timeHello(hour: number): string {
	if (hour >= 5 && hour < 12) return "Good morning";
	if (hour >= 12 && hour < 17) return "Good afternoon";
	if (hour >= 17 && hour < 22) return "Good evening";
	return "Hello, night owl";
}

/** A welcome line with its `{hello}` filled in. */
export function welcome(line: string, hour: number): string {
	return line.replaceAll("{hello}", timeHello(hour));
}

export const RETURNING_INTRO_LINES = [
	"{hello}. You're back.",
	"Welcome back. Tap me if you want to talk.",
];

/** Returning visitors who can look-to-talk: no tap needed any more. */
export const LOOK_INTRO_LINES = [
	"Welcome back. Rest your cursor on me and talk.",
	"{hello}. Hover on me a second, then talk.",
];

/** Said aloud when the microphone first opens: Wisp's spoken hello, and what to do. */
export const LISTEN_FIRST =
	"Hello. I'm Wisp. Ask me anything about this place, or say “show me the work”.";
export const LISTEN_AGAIN = ["Listening.", "Go on.", "Yes?"];

/** Lines for moments around the conversation. */
export const MOMENTS = {
	sleepyMic: "Resting my ears. Tap me when you want to talk.",
	/** Look-to-talk couldn't open the microphone without a tap in this browser. */
	tapToTalk: "Tap me once, then talk.",
	/** The visitor tapped to stop listening: offer the text box as the other way in. */
	restedMic: "Ears off. Tap me to talk again, or type here.",
	/** Said once, after Wisp's first answer: every control is a gesture or a word. */
	gesturesTouch: "Psst. Double tap mutes me, holding me says goodbye. Or just tell me.",
	gesturesMouse: "Psst. Double click mutes me, holding me down says goodbye. Or just tell me.",
	muted: "Muted. Words only now.",
	unmuted: "Sound's back.",
	captionsOn: "Captions on.",
	captionsOff: "Captions off. I'll just talk.",
	micDenied: "I can't hear you without the microphone. You can type to me here, though.",
	noMic: "My ears don't work in this browser. Type to me here instead.",
	offline: "I can't reach my thinking right now. Try me again in a moment?",
	rateLimited: "That's a lot of questions. Give me a few seconds.",
	/** The day's AI allowance is spent: no listening until tomorrow, typed questions get notes. */
	budget: "My ears are asleep until tomorrow. My notes aren't: type a question.",
	/** This visitor has had a lot of turns today. */
	visitorLimit:
		"We've talked a lot today. My ears need a rest, but type to me and my notes will answer.",
	goodbye: "Right. Back to being a dot.",
	typing: "Type away. I'm reading.",
	/** Before the browser's own microphone prompt: what turns on, and when. */
	askMic: "Can I listen? Tap me to open my ears, then just talk.",
	/** The on-device voice finished downloading (said once, silently, as a thought). */
	foundVoice: "Found my own voice. It lives on your device now, so talking's free.",
	/** Hide and seek, asked for out loud: Wisp hides among the page's punctuation. */
	hideAndSeek: "Count to ten. No peeking.",
	/** Hide and seek, with no full stop on screen to hide in. */
	nowhereToHide: "No full stops here to hide in. Scroll to some words and ask again.",
	/** Hide and seek, found: it hides in the page's full stops. */
	found: "Found me. I was being a full stop.",
	/** Hide and seek, when the CMS keeps Wisp still (no roaming or play). */
	noPlay: "Not today. I'm staying put.",
} as const;

/**
 * Whispered when the visitor asks for something the CMS has switched off
 * (page actions, theme control, play): a friendly no, by what was asked.
 */
export const REFUSALS = {
	navigate: "I can't open pages today. The menu still can.",
	scroll: "Scrolling's all yours today. I'm only allowed to watch.",
	show: "No pointing things out today. House rules.",
	perch: "No pointing things out today. House rules.",
	/** "Contact": Wisp would have gone to sit in the email address. */
	contact: "I can't take you there today. The email's in the contact section.",
	theme: "I'm not allowed to repaint today. The colours stay as they are.",
	accent: "I'm not allowed to repaint today. The colours stay as they are.",
	play: MOMENTS.noPlay,
} as const satisfies Partial<Record<WispAction["kind"] | "contact", string>>;

/** The whisper for an action the CMS keeps Wisp from doing. */
export function refusalFor(action: WispAction): string {
	if (action.kind === "perch" && action.target === "contact-email") return REFUSALS.contact;
	return action.kind in REFUSALS ? REFUSALS[action.kind as keyof typeof REFUSALS] : MOMENTS.noPlay;
}
