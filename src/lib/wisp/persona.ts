import type { WispAction } from "./protocol";

export const HOW_TO = {
	touch: "Tap me to talk. Double tap to mute me, hold me to say goodbye.",
	mouse: "Click me to talk. Double click to mute me, hold me down to say goodbye.",
	touchTyping: "Tap me and type. Hold me to say goodbye.",
	mouseTyping: "Click me and type. Hold me down to say goodbye.",
} as const;

export function timeHello(hour: number): string {
	if (hour >= 5 && hour < 12) return "Good morning";
	if (hour >= 12 && hour < 17) return "Good afternoon";
	if (hour >= 17 && hour < 22) return "Good evening";
	return "Hello, night owl";
}

export function welcome(line: string, hour: number): string {
	return line.replaceAll("{hello}", timeHello(hour));
}

export const LISTEN_FIRST = "Hello. I'm Wisp. Ask me anything about this place.";
export const LISTEN_AGAIN = ["Listening.", "Go on.", "Yes?"];

export const MOMENTS = {
	sleepyMic: "Resting my ears. Tap me when you want to talk.",
	tapToTalk: "Tap me once, then talk.",
	restedMic: "Ears off. Tap me to talk again.",
	gesturesTouch: "Psst. Double tap mutes me, holding me says goodbye. Or just tell me.",
	gesturesMouse: "Psst. Double click mutes me, holding me down says goodbye. Or just tell me.",
	muted: "Muted. Words only now.",
	unmuted: "Sound's back.",
	captionsOn: "Captions on.",
	captionsOff: "Captions off. I'll just talk.",
	micDenied: "I can't hear you without the microphone. You can type to me here, though.",
	noMic: "My ears don't work in this browser. Type to me here instead.",
	offline: "I missed that. Try me again in a moment?",
	rateLimited: "That's a lot of questions. Give me a few seconds.",
	budget: "My ears are asleep until tomorrow. My notes aren't: type a question.",
	visitorLimit:
		"We've talked a lot today. My ears need a rest, but type to me and my notes will answer.",
	goodbye: "Right. Back to being a dot.",
	typing: "Type away. I'm reading.",
	foundVoice: "Found my own voice. It lives on your device now, so talking's free.",
	hideAndSeek: "Count to ten. No peeking.",
	nowhereToHide: "No full stops here to hide in. Scroll to some words and ask again.",
	found: "Found me. I was being a full stop.",
	noPlay: "Not today. I'm staying put.",
} as const;

export const MIC_CONSENT_LINE =
	"A speech service may transcribe your words for this site. I keep no recording. Tap me again to talk, or type instead.";

export interface SpokenLines {
	first: string;
	again: readonly string[];
	consent: string;
	moments: Readonly<Record<keyof typeof MOMENTS, string>>;
}

export const WISP_LINES: SpokenLines = {
	first: LISTEN_FIRST,
	again: LISTEN_AGAIN,
	consent: MIC_CONSENT_LINE,
	moments: MOMENTS,
};

export const REFUSALS = {
	navigate: "I can't open pages today. The menu still can.",
	scroll: "Scrolling's all yours today. I'm only allowed to watch.",
	show: "No pointing things out today. House rules.",
	perch: "No pointing things out today. House rules.",
	contact: "I can't take you there today. The email's in the contact section.",
	theme: "I'm not allowed to repaint today. The colours stay as they are.",
	accent: "I'm not allowed to repaint today. The colours stay as they are.",
	play: MOMENTS.noPlay,
} as const satisfies Partial<Record<WispAction["kind"] | "contact", string>>;

export function refusalFor(action: WispAction): string {
	if (action.kind === "perch" && action.target === "contact-email") return REFUSALS.contact;
	return action.kind in REFUSALS ? REFUSALS[action.kind as keyof typeof REFUSALS] : MOMENTS.noPlay;
}
