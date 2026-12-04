import { describe, expect, it, vi } from "bun:test";

vi.mock("@/lib/utils", () => import("../../lib/utils"));

import { INITIAL_PORTFOLIO_CONTENT } from "../../content/initial";
import { readWispSettings } from "../../lib/wisp/settings";
import { notesAnswer, significantWords } from "./notes.server";

const content = INITIAL_PORTFOLIO_CONTENT;
const settings = readWispSettings({});
const answer = (question: string, path = "/", custom = settings) =>
	notesAnswer(content, custom, question, path);
const text = (question: string, path = "/", custom = settings) =>
	answer(question, path, custom)
		.map((line) => line.text)
		.join(" ");

describe("Wisp's notes (answers without AI)", () => {
	it("keeps the words that carry meaning", () => {
		expect(significantWords("What's Sohel's experience with React Native?")).toEqual([
			"experience",
			"react",
			"native",
		]);
	});

	it("answers about a named project and opens it", () => {
		const [first] = answer("Tell me about Tilleli");
		expect(first?.text).toMatch(/^Tilleli: /);
		expect(first?.actions).toEqual([{ kind: "navigate", href: "/work/tilleli" }]);
		// Already on that page: nothing to open.
		expect(answer("tell me about tilleli", "/work/tilleli")[0]?.actions).toEqual([]);
	});

	it("introduces him from the published identity", () => {
		const lines = answer("Who is Sohel?");
		expect(lines[0]?.text).toBe("Sohel is a Lead Full Stack Engineer.");
		expect(lines[0]?.actions).toEqual([{ kind: "show", target: "hero", path: "/" }]);
	});

	it("answers about his experience from the published timeline", () => {
		const lines = answer("What's his experience?");
		expect(lines[0]?.text).toBe("Right now he's Lead Full Stack Engineer at Kuno.");
		expect(lines[0]?.actions).toEqual([{ kind: "show", target: "experience", path: "/" }]);
		expect(lines[1]?.text).toBe("Before that: Tilleli and Bugfixers.");
		expect(answer("Tell me about Sohel's experience")[0]?.actions).toEqual([
			{ kind: "show", target: "experience", path: "/" },
		]);
	});

	it("names where a technology shows up, preferring the longest match", () => {
		expect(text("Does he know React Native?")).toMatch(/^React Native is part of his toolkit/);
		const react = text("Can he do React?");
		expect(react).toMatch(/^React is part of his toolkit\. It shows up in Kuno/);
		expect(react).not.toMatch(/Kuno and his work at Kuno/);
	});

	it("uses the owner's prepared answers and extra facts", () => {
		const custom = readWispSettings({
			knowledge: {
				answers: [
					{
						id: "a",
						question: "Does he do public speaking?",
						answer: "Yes! He gives talks. Ask him.",
					},
				],
				facts: ["He mentors junior developers every week."],
				avoid: ["salary"],
			},
		});
		expect(text("does he enjoy public speaking", "/", custom)).toBe(
			"Yes! He gives talks. Ask him.",
		);
		expect(text("does he mentors junior developers?", "/", custom)).toBe(
			"He mentors junior developers every week.",
		);
		expect(text("what's his salary?", "/", custom)).toMatch(/keep in my pocket/);
	});

	it("runs commands before topics, and respects switched-off actions", () => {
		expect(answer("switch to dark mode")[0]?.actions).toEqual([{ kind: "theme", mode: "dark" }]);
		const quiet = readWispSettings({ features: { actions: false, themeControl: false } });
		expect(answer("switch to dark mode", "/", quiet)[0]?.actions).toEqual([]);
		expect(answer("tell me about tilleli", "/", quiet)[0]?.actions).toEqual([]);
	});

	it("falls back to the browser notes, and never comes back empty", () => {
		expect(answer("How can I hire him?")[0]?.actions).toEqual([
			{ kind: "show", target: "contact-email", path: "/" },
		]);
		expect(answer("What is the airspeed of a swallow?").length).toBeGreaterThan(0);
	});
});
