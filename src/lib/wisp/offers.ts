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

/**
 * Keyed by section id on the home page, or by route path elsewhere. Lines are
 * observations, not sales: no tours, no "anything else?". The questions say
 * "he": the model knows who the site is about.
 */
const OFFERS: Record<string, Offer[]> = {
	"at-a-glance": [
		{
			line: "I can do the short version. I'm small, so it's very short.",
			question: "Give me the short version of who he is.",
		},
	],
	work: [
		{
			line: "I have a favourite in here. Ask me which.",
			question: "Which project is your favourite, and why?",
		},
		{
			line: "One of these was harder than it looks.",
			question: "Which of these projects was the hardest to build?",
		},
	],
	experience: [
		{
			line: "He didn't start where he is now. Ask me how.",
			question: "How did his role grow over time?",
		},
		{
			line: "Curious what his days look like now?",
			question: "What does he do in his current role?",
		},
	],
	"how-i-work": [
		{
			line: "I can turn any of these into a real example.",
			question: "Give me a real example of how he works.",
		},
	],
	background: [
		{
			line: "There's a better story behind this bit.",
			question: "How did he start coding?",
		},
	],
	contact: [
		{
			line: "That's the address. I'm usually the dot.",
			question: "What's the best way to contact him?",
		},
		{
			line: "Good first messages say what's stuck.",
			question: "What should I include when I contact him?",
		},
	],
	"/work": [
		{
			line: "Can't pick? I have opinions.",
			question: "Which project should I look at first?",
		},
	],
	"/story": [
		{
			line: "I know how this one ends.",
			question: "Tell me his story in short.",
		},
	],
	"/resume": [
		{
			line: "I can read between these lines.",
			question: "What stands out on his résumé?",
		},
	],
	"/links": [
		{
			line: "I know where all of these go.",
			question: "Where is he most active online?",
		},
	],
	"/field-notes": [
		{
			line: "Places he's been. I've been here. That's it.",
			question: "What are these field notes about?",
		},
	],
	project: [
		{
			line: "Short version of this one?",
			question: "Tell me about this project in short.",
		},
		{
			line: "Ask me what was hard about this one.",
			question: "What was the hardest part of this project?",
		},
	],
	idle: [
		{
			line: "I know this place pretty well.",
			question: "What can I find on this site?",
		},
		{
			line: "I know a thing about him nobody asks for.",
			question: "Tell me something interesting about him.",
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
