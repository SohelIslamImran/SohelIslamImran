import { describe, expect, test } from "bun:test";
import { IDEAS, think } from "./brain";
import { MEMORIES } from "./memories";

const FALLBACK = /not in my memories|Nothing down here/u;

const answered = (q: string) => {
	const r = think(q);
	return !r.lines.some((l) => FALLBACK.test(l));
};

describe("Wisp's answers", () => {
	test.each(Object.values(IDEAS))("every suggested question has a real answer: %s", (q) => {
		expect(answered(q)).toBe(true);
	});

	test.each([
		"What does he do?",
		"who is sohel",
		"where does he work",
		"is he senior",
		"what's his stack",
		"does he know AWS",
		"testing?",
		"can he lead a team",
		"salary expectations",
		"visa sponsorship",
		"notice period",
		"why should I hire him",
		"react native",
		"open source",
		"email",
		"how do I reach him",
		"tell me about security",
		"résumé",
		"Résumé, please",
		"cv",
		"How did he start?",
		"Show me his best work",
		"what is kuno",
		"tell me about SDM",
		"expo-in-app-updates",
		"Tilleli",
		"are you an AI?",
	])("answers %s", (q) => {
		expect(answered(q)).toBe(true);
	});

	test("Kuno questions fetch the main Kuno memory", () => {
		expect(think("Tell me about Kuno").memory?.id).toBe("kuno");
		expect(think("What's Kuno?").memory?.id).toBe("kuno");
		expect(think("what did he build at Kuno").memory?.id).toBe("kuno");
	});

	test("the résumé opens however it is spelled", () => {
		for (const q of ["résumé", "Résumé, please", "resume", "CV"]) {
			expect(think(q).action?.kind).toBe("resume");
		}
	});

	test("Wisp asks nothing it cannot answer", () => {
		for (const m of MEMORIES) expect(m.lines.length).toBeGreaterThan(0);
		for (const q of ["What's his stack?", "What does he do?", "xyzzy"]) {
			for (const idea of think(q).ideas ?? []) expect(answered(idea)).toBe(true);
		}
	});
	test("the stack question names the stack", () => {
		for (const q of ["What's his stack?", "What is his tech stack?", "what tools does he use"]) {
			expect(think(q).lines.join(" ")).toContain("TypeScript");
		}
	});

	test.each([
		["How does he handle security?", "security"],
		["What did he do at Tilleli?", "tilleli"],
		["What's the hardest problem he solved?", "security"],
	])("%s fetches the right memory", (q, id) => {
		expect(think(q).memory?.id).toBe(id);
	});

	test.each([
		["is he open to new roles", "open to new roles"],
		["Is he available for hire?", "open to new roles"],
		["show me proof of impact", "npm downloads"],
		["What's his GitHub?", "github.com/SohelIslamImran"],
		["Which companies has he worked for?", "Bugfixers"],
		["Does he have a degree?", "taught himself"],
		["Does he use Docker?", "Yes."],
		["does he know typescript", "Yes."],
		["does he know kubernetes", "isn't in anything he's published"],
		["Does he know Next.js?", "isn't in anything he's published"],
		["Does he do system design?", "isn't in anything he's published"],
		["Does he work in US hours?", "UTC+6"],
		["What does he do outside work?", "outside work"],
		["Is he senior?", "since March 2026"],
	])("%s gets a straight answer", (q, phrase) => {
		expect(think(q).lines.join(" ")).toContain(phrase);
	});

	test("the proudest question starts the tour", () => {
		expect(think("What projects is he proudest of?").action?.kind).toBe("tour");
	});

	test("Wisp never claims his first-person lines as its own", () => {
		for (const m of MEMORIES) {
			for (const line of m.lines) {
				if (/\b(me|my|I)\b/u.test(line) && !line.includes("\u201c")) {
					expect(["portfolio"]).toContain(m.id);
				}
			}
		}
	});
});
