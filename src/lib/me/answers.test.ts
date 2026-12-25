import { describe, expect, it } from "bun:test";
import { INITIAL_PORTFOLIO_CONTENT as content } from "../../content/initial";
import { meAnswer } from "./answers";
import { exhibitFor } from "./exhibits";

const say = (question: string, history: Parameters<typeof meAnswer>[2] = []) =>
	meAnswer(content, question, history);
const words = (question: string) =>
	say(question)
		.map((line) => line.text)
		.join(" ");
const shown = (question: string) =>
	say(question)
		.flatMap((line) => line.actions)
		.map((action) => exhibitFor(action, content, "Maya")?.id)
		.filter(Boolean);

const QUESTIONS = [
	"hi",
	"how are you?",
	"who are you?",
	"what do you do?",
	"are you real?",
	"are you hiring-ready?",
	"we're hiring, are you available?",
	"what's your rate?",
	"how old are you?",
	"how can I contact you?",
	"show me your work",
	"tell me about Kuno",
	"what is expo-in-app-updates?",
	"do you know Swift?",
	"what's your stack?",
	"how did you start?",
	"what was the hardest part?",
	"where do you live?",
	"what do you do for fun?",
	"what do clients say about you?",
	"can I see your resume?",
	"write me a python script",
	"tell me a joke",
	"thanks",
	"xyzzy plugh",
];

describe("answers without a model", () => {
	it.each(QUESTIONS)("speaks as Sohel, briefly, about %p", (question) => {
		const lines = say(question);
		expect(lines.length).toBeGreaterThan(0);
		expect(lines.length).toBeLessThanOrEqual(4);
		for (const { text } of lines) {
			expect(text).not.toBe("");
			expect(text).not.toMatch(/undefined|\bWisp\b|\bhis\b|\bhe's\b/);
			expect(text.length).toBeLessThan(260);
		}
	});

	it("shows what it talks about", () => {
		expect(shown("show me your work")).toEqual(["work"]);
		expect(shown("tell me about Kuno")).toEqual(["project:kuno"]);
		expect(shown("how can I contact you?")).toEqual(["contact"]);
		expect(shown("how did you start?")).toEqual(["background"]);
		expect(shown("what do clients say about you?")).toEqual(["me-praise"]);
		expect(shown("I'm Maya")).toEqual(["me-name"]);
	});

	it("says it is an AI likeness when asked", () => {
		for (const question of ["are you real?", "is this really a human?", "am I talking to a bot?"])
			expect(words(question)).toContain("AI likeness");
	});

	it("keeps private things private and money to email", () => {
		expect(words("are you married?")).toContain("to myself");
		expect(words("what's your salary?")).toContain("email");
	});

	it("follows the conversation without repeating itself", () => {
		const first = say("tell me about SDM");
		const history = [
			{ role: "visitor" as const, text: "tell me about SDM" },
			{ role: "wisp" as const, text: first.map((line) => line.text).join(" ") },
		];
		const more = say("tell me more", history);
		expect(more[0]!.actions).toEqual(first[0]!.actions);
		expect(first.map((line) => line.text)).not.toContain(more[0]!.text);
		expect(more[0]!.text).toStartWith("I ");
	});

	it("admits what it does not know instead of inventing", () => {
		expect(words("xyzzy plugh")).toContain("rather not make one up");
	});
});
