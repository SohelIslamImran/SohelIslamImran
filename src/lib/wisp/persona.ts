/**
 * Wisp introduces itself silently a few seconds after a first visit, so people
 * know it's there and that they can simply talk to it. Never with sound.
 */
export const INTRO_LINES = [
	"Hi! I'm Wisp, Sohel's tiny AI sidekick. Tap me and just talk to me. Ask me anything about him!",
	"Psst! I'm Wisp. Tap me and say “show me his best work”. I'll give you the tour.",
	"Hello! I'm Wisp. I know everything about Sohel. Tap me and ask away, out loud!",
];

/** First-visit hellos for a day without AI (or without a microphone): typing, not talking. */
export const TYPING_INTRO_LINES = [
	"Hi! I'm Wisp, Sohel's tiny sidekick. Tap me and type a question about him!",
	"Psst! I'm Wisp. Tap me and ask about his work. I'll show you around.",
];

export const RETURNING_INTRO_LINES = [
	"You're back! Tap me if you want the tour.",
	"Hi again! I'm right here if you want to chat.",
];

/** Returning visitors who can look-to-talk: no tap needed any more. */
export const LOOK_INTRO_LINES = [
	"Hi again! Rest your cursor on me and just talk. I'm listening.",
	"You're back! Hover over me for a second and ask me anything.",
];

/** Shown when the microphone opens. The first one explains what to do. */
export const LISTEN_FIRST = "I'm all ears! Ask me anything about Sohel, or say “show me his work”.";
export const LISTEN_AGAIN = ["I'm listening.", "Go on, I'm listening!", "Yes? I'm all ears."];

/** Lines for moments around the conversation. */
export const MOMENTS = {
	sleepyMic: "I'll rest my ears now. Tap me whenever you want to chat!",
	/** Look-to-talk couldn't open the microphone without a tap in this browser. */
	tapToTalk: "Tap me once and just talk. I'll listen!",
	/** The visitor tapped to stop listening: offer the text box as the other way in. */
	restedMic: "Ears resting. Tap me to talk again, or type to me here.",
	micDenied: "I can't hear you without the microphone, but you can type to me right here!",
	noMic: "My ears don't work in this browser, but you can type to me right here!",
	offline: "Oops, I can't reach my brain right now. Try me again in a moment?",
	rateLimited: "Whoa, so many questions! Give me a few seconds to catch my breath.",
	/** The day's AI allowance is spent: no listening until tomorrow, typed questions get notes. */
	budget:
		"My ears are napping until tomorrow, but my notes are wide awake. Type your question and I'll answer!",
	/** This visitor has had a lot of turns today. */
	visitorLimit:
		"We've chatted so much today that my ears need a rest! Type to me and I'll still answer from my notes.",
	goodbye: "Okay, I'll hide. Find me in the corner whenever you need me!",
	typing: "Type away, I'm reading!",
	/** Before the browser's own microphone prompt: what turns on, and when. */
	askMic: "Can I listen? Then you can just talk to me.",
	/** The on-device voice finished downloading (said once, silently, as a thought). */
	foundVoice: "Ooh, I found my own voice! It lives on your device now, so I can chat for free.",
} as const;
