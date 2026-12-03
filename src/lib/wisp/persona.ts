/**
 * Wisp's authored lines: things it may say before anyone asks, so they stay
 * hand-written and reviewed. Everything said in conversation comes from the
 * model, grounded in published portfolio content.
 */

export const WISP_NAME = "Wisp";

export interface Offer {
	/** Shown silently in a thought bubble. */
	line: string;
	/** Asked on the visitor's behalf if they tap the bubble. */
	question: string;
}

/** Keyed by section id on the home page, or by route path elsewhere. */
const OFFERS: Record<string, Offer[]> = {
	"at-a-glance": [
		{
			line: "Psst. Want the thirty-second version of Sohel?",
			question: "Give me the short version of who Sohel is.",
		},
		{
			line: "I can summarise all of this in one breath. Probably.",
			question: "Who is Sohel, in a few sentences?",
		},
	],
	work: [
		{
			line: "One of these has a ghost living in it. Want to meet my cousin?",
			question: "What is ghosttime?",
		},
		{
			line: "Want to know which project he'd show first?",
			question: "Which project best shows how Sohel works?",
		},
	],
	experience: [
		{
			line: "He started on mobile screens. Ask me what changed.",
			question: "How did Sohel's role grow at Kuno?",
		},
		{
			line: "Curious what a lead full-stack engineer actually does all day?",
			question: "What does Sohel do at Kuno?",
		},
	],
	"how-i-work": [
		{
			line: "I can translate any of these into a real example.",
			question: "Give me a real example of how Sohel works.",
		},
	],
	background: [
		{
			line: "There's a good story behind this part. Want it?",
			question: "How did Sohel start coding?",
		},
	],
	contact: [
		{
			line: "Thinking of saying hi? I can tell you what helps.",
			question: "What's the best way to contact Sohel?",
		},
		{
			line: "Got a project in mind? I can tell you what to put in that first message.",
			question: "What should I include when I contact Sohel?",
		},
	],
	"/work": [
		{
			line: "Lost in the list? Tell me what you care about and I'll pick one.",
			question: "Which project should I look at first?",
		},
	],
	"/story": [
		{
			line: "I know how this one ends. No spoilers… unless you ask.",
			question: "Tell me Sohel's story in short.",
		},
	],
	"/resume": [
		{
			line: "Want me to read between the lines of this résumé?",
			question: "What stands out on Sohel's résumé?",
		},
	],
	"/links": [
		{
			line: "Looking for somewhere specific? I know where everything lives.",
			question: "Where can I find Sohel online?",
		},
	],
	"/field-notes": [
		{
			line: "These are notes from places he's been. Want a favourite?",
			question: "What are these field notes about?",
		},
	],
	project: [
		{
			line: "Want the short version of this project?",
			question: "Tell me about this project in short.",
		},
		{
			line: "Ask me what was hard about this one.",
			question: "What was the hardest part of this project?",
		},
	],
	idle: [
		{ line: "Psst… want a tiny tour?", question: "Give me a quick tour of Sohel's work." },
		{
			line: "I know this place pretty well, if you're looking for something.",
			question: "What can I find on this site?",
		},
		{
			line: "I promise not to tell you his entire life story. Unless you ask.",
			question: "Tell me something interesting about Sohel.",
		},
	],
};

export function offerKeyFor(path: string, section?: string): string {
	if (/^\/work\/[^/]+\/?$/.test(path)) return "project";
	if (path === "/" && section && OFFERS[section]) return section;
	const route = path.replace(/\/$/, "") || "/";
	return OFFERS[route] ? route : "idle";
}

export function offersFor(key: string): Offer[] {
	return OFFERS[key] ?? OFFERS.idle!;
}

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

/** Shown when the microphone opens. The first one explains what to do. */
export const LISTEN_FIRST = "I'm all ears! Ask me anything about Sohel, or say “show me his work”.";
export const LISTEN_AGAIN = ["I'm listening.", "Go on, I'm listening!", "Yes? I'm all ears."];

/** Lines for moments around the conversation. */
export const MOMENTS = {
	sleepyMic: "I'll rest my ears now. Tap me whenever you want to chat!",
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
} as const;
