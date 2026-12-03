/**
 * Wisp's silent, hand-written offers: one line in a thought bubble when a
 * visitor lingers calmly over a section. Kept out of the companion chunk and
 * loaded the first time an offer is due, so visitors who never pause there
 * never download it.
 */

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
