import { describe, expect, it } from "bun:test";
import { hearNames, namesFrom, soundKey } from "./names";

const NAMES = namesFrom([
	"Sohel Islam Imran",
	"Kuno",
	"Tilleli",
	"TailSync",
	"ghosttime",
	"expo-in-app-updates",
	"Bugfixers",
]);

describe("soundKey", () => {
	it("hears a hard C, Q and K alike", () => {
		expect(soundKey("Kuno")).toBe(soundKey("QNO"));
		expect(soundKey("Kuno")).toBe(soundKey("cuno"));
	});
});

describe("hearNames", () => {
	it("puts a misheard project name right", () => {
		expect(hearNames("Tell me about QNO", NAMES)).toBe("Tell me about Kuno");
		expect(hearNames("Show me the cuno project", NAMES)).toBe("Show me the Kuno project");
		expect(hearNames("tell me about tail sink.", NAMES)).toBe("tell me about TailSync.");
		expect(hearNames("What is ghost time?", NAMES)).toBe("What is ghosttime?");
	});

	it("puts the owner's name right", () => {
		expect(hearNames("Who is Sohail?", NAMES)).toBe("Who is Sohel?");
		expect(hearNames("Where does so hell work", NAMES)).toBe("Where does Sohel work");
	});

	it("never replaces everyday words", () => {
		for (const text of [
			"Tell me about his work",
			"Show me the projects",
			"What did he build at his last job?",
			"Can you tell me more",
			"Tell me about your soul",
			"Does he play guitar",
		]) {
			expect(hearNames(text, NAMES)).toBe(text);
		}
	});

	it("leaves names already heard right alone", () => {
		expect(hearNames("Tell me about Kuno and Tilleli", NAMES)).toBe(
			"Tell me about Kuno and Tilleli",
		);
	});

	it("needs the name to sound nearly the same", () => {
		expect(hearNames("Tell me about Kenya", NAMES)).toBe("Tell me about Kenya");
		expect(hearNames("What about Python", NAMES)).toBe("What about Python");
	});
});
