import { describe, expect, test } from "bun:test";
import { IDEAS, think } from "./brain";
import { MEMORIES } from "./memories";

const FALLBACK = /not in my memories|Nothing down here|I don.t keep that one/u;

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
		["Does he do system design?", "design work"],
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
	test.each([
		["Has he led a team?", "leads full-stack work"],
		["Did he manage people?", "managing people is his to answer"],
		["How big was his team?", "leads full-stack work"],
		["Has he mentored anyone?", "leads full-stack work"],
		["Is he a tech lead?", "leads full-stack work"],
		["How senior is he?", "since March 2026"],
		["What's his current role?", "Kuno"],
		["Why is he leaving Kuno?", "his to say"],
		["What's his notice period?", "For dates, ask him"],
		["What are his salary expectations?", "conversation for him"],
		["Can he work US hours?", "UTC+6"],
		["Is he willing to relocate?", "relocation are his to answer"],
		["Does he need visa sponsorship?", "Visas"],
		["What's his biggest achievement?", "npm downloads"],
		["How does he approach testing?", "Playwright"],
		["How does he handle code review?", "reviewing AI agents' code"],
		["What's his experience with AWS?", "Yes."],
		["Has he built mobile apps?", "iOS and Android"],
		["Does he write backend code?", "API"],
		["What databases has he used?", "PostgreSQL"],
		["Does he do frontend?", "Both ends"],
		["How does he use AI in his work?", "AI"],
		["Has he worked with startups?", "Tilleli"],
		["What industries has he worked in?", "B2B learning"],
		["Does he have open source contributions?", "github.com/SohelIslamImran"],
		["How do I schedule an interview?", "sohelislamimran@gmail.com"],
		["Is he a good communicator?", "plain words"],
		["What's he looking for in his next role?", "most useful"],
		["Does he know Rust?", "isn't in anything he's published"],
		["Tell me about a time he failed", "nearest memory"],
	])("recruiter: %s", (q, phrase) => {
		const said = think(q).lines.join(" ");
		expect(said).toContain(phrase);
		expect(said).not.toContain("not in my memories");
	});
	test.each([
		["Has he done system design?", "design work"],
		["Has he done architecture?", "design work"],
		["Tell me about a hard bug", "crash-safe"],
		["What's the worst bug he fixed?", "crash-safe"],
		["What has he built with TypeScript?", "Kuno"],
		["Built with TypeScript", "expo-import-cost"],
		["What has he built with Swift?", "SDM"],
		["What's his biggest weakness?", "won't invent one"],
		["xyzzy plugh", "résumé"],
	])("gap: %s", (q, phrase) => {
		const r = think(q);
		expect(r.lines.join(" ")).toContain(phrase);
		expect(r.memory?.id).not.toBe("bugfixers");
		for (const idea of r.ideas ?? []) expect(answered(idea)).toBe(true);
	});

	test("no answer is a bare refusal", () => {
		for (const q of ["xyzzy", "what's his favourite colour", "how tall is he"]) {
			const r = think(q);
			expect(r.lines.join(" ")).toContain("résumé");
			expect(r.ideas).toContain(IDEAS.resume);
		}
	});
});
