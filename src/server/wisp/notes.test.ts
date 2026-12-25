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
		expect(
			significantWords("What's Sohel's experience with React Native?", new Set(["sohel"])),
		).toEqual(["experience", "react", "native"]);
	});

	it("answers about a named project and opens it", () => {
		const [first] = answer("Tell me about Tilleli");
		expect(first?.text).toMatch(/^Tilleli: /);
		expect(first?.actions).toEqual([{ kind: "navigate", href: "/work/tilleli" }]);
		expect(answer("tell me about tilleli", "/work/tilleli")[0]?.actions).toEqual([]);
	});

	it("uses the current case study and quotes matching evidence unless another is named", () => {
		const path = "/work/kuno";
		expect(answer("Tell me about this project", path)[0]?.actions).toEqual([]);
		expect(text("How does account linking work in this app?", path)).toContain(
			"enterprise single sign-on and account linking",
		);
		expect(text("Tell me about Tilleli", path)).toMatch(/^Tilleli: /);
		expect(text("Tell me about this project", "/work/gone")).not.toContain("Kuno:");
	});

	it("follows a project question to the living part of its page", () => {
		const numbers = answer("show me the numbers", "/work/expo-in-app-updates");
		expect(numbers[0]?.text).toContain("302 GitHub stars");
		expect(numbers[0]?.actions).toEqual([{ kind: "show", target: "project-numbers" }]);
		const demo = answer("show me how it works", "/work/expo-in-app-updates");
		expect(demo[0]?.actions).toEqual([{ kind: "show", target: "project-how-it-works" }]);
		const next = answer("what else should I see?", "/work/kuno");
		expect(next[0]?.actions[0]).toEqual({ kind: "navigate", href: "/work/tilleli" });
	});

	it("does not make an unrelated question about the current project", () => {
		expect(text("What is your name?", "/work/kuno")).not.toContain("Kuno:");
		expect(text("How do I reach Sohel?", "/work/kuno")).not.toContain("Kuno:");
		expect(text("Is it available?", "/work/kuno")).not.toContain("Kuno:");
		expect(text("What is Tilleli?", "/work/kuno")).toStartWith("Tilleli:");
	});

	it("keeps a no-model follow-up tied to the last project", () => {
		const lines = notesAnswer(content, settings, "tell me more", "/", {
			history: [
				{ role: "visitor", text: "What is Tilleli?" },
				{ role: "wisp", text: "Tilleli is one of his projects." },
			],
		});
		expect(lines[0]?.text).toStartWith("Tilleli:");
		expect(lines[1]?.text).toContain("One useful detail:");
		expect(
			notesAnswer(content, settings, "show me the numbers", "/", {
				history: [{ role: "wisp", text: "Tilleli is one of his projects." }],
			})[0]?.actions,
		).toEqual([]);
	});

	it("answers from public facts outside the project index", () => {
		expect(text("Where is he based?")).toContain("Dhaka, Bangladesh");
		expect(text("What credentials does he have?")).toContain("Complete Web Development Course");
		expect(text("What do people think of him?")).toContain(
			"The most creative and capable developer we had",
		);
		expect(text("What has he written?")).toContain("From first computer to lead engineer");
	});

	it("keeps hiring and portfolio-wide questions separate from a case study", () => {
		const path = "/work/kuno";
		expect(text("Which projects are open source?", path)).toContain("expo-in-app-updates");
		expect(text("How many years of experience does he have?", path)).toContain("since 2021");
		expect(text("Is he available?", path)).toContain(content.identity.availability);
		expect(text("Why should I hire him?", path)).toContain("Remote since 2021");
		expect(
			text("What is his email?", path, readWispSettings({ features: { actions: false } })),
		).toContain(content.contact.email);
		expect(text("Show me Tilleli's overview", path)).toStartWith("Tilleli:");
	});

	it("moves past the summary when asked for more", () => {
		const path = "/work/kuno";
		const history = answer("Tell me about Kuno", path).map((item) => ({
			role: "wisp" as const,
			text: item.text,
		}));
		const more = notesAnswer(content, settings, "Tell me more.", path, { history });
		expect(more[0]?.text).toContain("Built onboarding");
		const another = notesAnswer(content, settings, "How does it work?", path, {
			history: [...history, ...more.map((item) => ({ role: "wisp" as const, text: item.text }))],
		});
		expect(another[0]?.text).toContain("role-based access");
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

	it("answers broad work questions with published evidence", () => {
		expect(text("What kinds of software does he build?")).toContain("B2B and mobile products");
		expect(text("What makes him different?")).toContain("where the layers meet");
		expect(text("How does he keep customer data private?")).toContain("Security from sign-in");
	});

	it("answers a visitor's privacy question about Wisp, not about the owner's work", () => {
		for (const question of [
			"Is my data private?",
			"Do you have access to my microphone?",
			"Are you recording this?",
		]) {
			expect(text(question)).toContain("I keep no recording");
			expect(text(question)).not.toContain("Security from sign-in");
		}
		expect(answer("How can I access his résumé?")[0]?.actions).toEqual([
			{ kind: "navigate", href: "/resume" },
		]);
	});

	it("describes the work only from what is published", () => {
		const bare = { ...content, resume: { ...content.resume, summary: "" }, projects: [] };
		const said = notesAnswer(bare, settings, "What does he build?", "/")
			.map((item) => item.text)
			.join(" ");
		expect(said).not.toContain("B2B");
		expect(text("Does he do mobile work?")).not.toContain("shipped");
		expect(text("Compare Kuno and Expo In-App Updates")).toContain("one API to prompt");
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
		expect(text("what's his salary?", "/", custom)).toMatch(/in my pocket/);
	});

	it("runs commands before topics, and respects switched-off actions", () => {
		expect(answer("switch to dark mode")[0]?.actions).toEqual([{ kind: "theme", mode: "dark" }]);
		expect(answer("let's play hide and seek")[0]?.actions).toEqual([
			{ kind: "play", game: "hide" },
		]);
		expect(answer("scroll down")[0]?.actions).toEqual([{ kind: "scroll", to: "next" }]);
		const quiet = readWispSettings({ features: { actions: false, themeControl: false } });
		expect(answer("switch to dark mode", "/", quiet)[0]?.actions).toEqual([]);
		expect(answer("tell me about tilleli", "/", quiet)[0]?.actions).toEqual([]);
		expect(answer("scroll down", "/", quiet)[0]?.actions).toEqual([]);
		expect(answer("How can I hire him?", "/", quiet)[0]?.actions).toEqual([]);
		const still = readWispSettings({ motion: { roam: false } });
		expect(answer("let's play hide and seek", "/", still)[0]?.actions).toEqual([]);
	});

	it("knows the owner by name without hard-coding it", () => {
		const renamed = {
			...content,
			identity: { ...content.identity, name: "Ada Lovelace", role: "Analyst" },
		};
		const lines = notesAnswer(renamed, settings, "tell me about Ada", "/");
		expect(lines[0]?.text).toBe("Ada is an Analyst.");
	});

	it("falls back to the browser notes, and never comes back empty", () => {
		expect(answer("How can I hire him?")[0]?.actions).toEqual([
			{ kind: "perch", target: "contact-email", path: "/" },
		]);
		expect(answer("What is the airspeed of a swallow?").length).toBeGreaterThan(0);
	});
});

it("explains implementation details from the published evidence and distinguishes Wisp from the owner", () => {
	expect(text("What about verified webhooks?")).toContain("service-to-service");
	expect(text("Does he train AI models?")).toContain("don't train");
	expect(text("How does he handle sign on?")).toContain("permissions");
	expect(text("How are database migrations handled?")).toContain("live data");
	expect(text("Where am I?")).not.toContain("I'm Sohel");
	expect(text("Explain Kuno and Tilleli")).toContain("Tilleli");
});
