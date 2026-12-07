/**
 * Wisp welcomes every visitor once per visit, a moment after the page loads:
 * a flip, a sparkle and a silent line (browsers allow no sound before a tap).
 * On a first visit it says who it is, then how to play with it (`HOW_TO`).
 * `{hello}` becomes a greeting for the visitor's time of day.
 */
export const INTRO_LINES = [
	"{hello}, and welcome! I'm Wisp, Sohel's tiny AI sidekick. I know all about his work, and I can show you around.",
	"{hello}! Welcome in. I'm Wisp, a little light who lives here. Ask me anything about Sohel and I'll give you the tour.",
	"{hello}, welcome! I'm Wisp, Sohel's sidekick. I know his projects, his story and how to reach him.",
];

/**
 * A first visit's second line: how to talk to Wisp. Every control is a
 * gesture or a word, so this is the only manual. By pointer and by whether
 * it can listen today.
 */
export const HOW_TO = {
	touch:
		"Tap me and just talk, out loud. While we talk, double-tap me to mute me, hold me to say bye, or just tell me.",
	mouse:
		"Click me and just talk, out loud. While we talk, double-click me to mute me, hold me down to say bye, or just tell me.",
	touchTyping: "Tap me and type a question about Sohel. Hold me to say bye.",
	mouseTyping: "Click me and type a question about Sohel. Hold me down to say bye.",
} as const;

/** "Good morning" and friends, by the visitor's own clock. */
export function timeHello(hour: number): string {
	if (hour >= 5 && hour < 12) return "Good morning";
	if (hour >= 12 && hour < 17) return "Good afternoon";
	if (hour >= 17 && hour < 22) return "Good evening";
	return "Hi there";
}

/** A welcome line with its `{hello}` filled in. */
export function welcome(line: string, hour: number): string {
	return line.replaceAll("{hello}", timeHello(hour));
}

export const RETURNING_INTRO_LINES = [
	"{hello}, welcome back! Tap me if you want the tour.",
	"Welcome back! I'm right here if you want to chat. Just tap me.",
];

/** Returning visitors who can look-to-talk: no tap needed any more. */
export const LOOK_INTRO_LINES = [
	"Welcome back! Rest your cursor on me and just talk. I'm listening.",
	"{hello}, welcome back! Hover over me for a second and ask me anything.",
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
	/** Said once, after Wisp's first answer: every control is a gesture or a word. */
	gesturesTouch: "Psst: double-tap me to mute me, hold me to say bye. Or just tell me!",
	gesturesMouse: "Psst: double-click me to mute me, hold me down to say bye. Or just tell me!",
	muted: "Muted. I'll keep talking in words.",
	unmuted: "Sound's back on!",
	captionsOn: "Captions on.",
	captionsOff: "Captions off. I'll just talk.",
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
	askMic: "Can I listen? Tap me to open my ears, and then just talk.",
	/** The on-device voice finished downloading (said once, silently, as a thought). */
	foundVoice: "Ooh, I found my own voice! It lives on your device now, so I can chat for free.",
} as const;
