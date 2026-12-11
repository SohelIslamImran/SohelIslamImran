import { describe, expect, it } from "bun:test";
import { INITIAL_PORTFOLIO_CONTENT } from "../../content/initial";
import {
	NEW_VISIT_MS,
	arrive,
	drowsinessAt,
	freshSoul,
	learnName,
	nameWords,
	projectTitleFrom,
	readSoul,
	visitorNote,
} from "./soul";

const NOW = 1_800_000_000_000;

describe("soul", () => {
	it("reads what it stored and survives anything odd", () => {
		const soul = { ...freshSoul(NOW), visits: 3, name: "Sam", chats: 2, lastProject: "Kuno" };
		expect(readSoul(JSON.stringify(soul), NOW)).toEqual(soul);
		expect(readSoul(JSON.stringify({ lastProject: "{name}<b>" }), NOW).lastProject).toBeUndefined();
		expect(
			readSoul(JSON.stringify({ lastProject: "x".repeat(61) }), NOW).lastProject,
		).toBeUndefined();
		expect(readSoul("{not json", NOW)).toEqual(freshSoul(NOW));
		expect(readSoul(JSON.stringify({ visits: -4, name: "<script>" }), NOW)).toMatchObject({
			visits: 1,
			name: undefined,
		});
	});

	it("counts a new visit only after a real gap", () => {
		const soul = freshSoul(NOW);
		expect(arrive(soul, NOW + 60_000).soul.visits).toBe(1);
		const later = arrive(soul, NOW + NEW_VISIT_MS + 1);
		expect(later.soul.visits).toBe(2);
		expect(later.awayMs).toBe(NEW_VISIT_MS + 1);
	});

	it("learns a name the visitor offers, and not ordinary words", () => {
		expect(learnName("Hi, my name is sam")).toBe("Sam");
		expect(learnName("you can call me Priya please")).toBe("Priya");
		expect(learnName("I'm Alex, a recruiter")).toBe("Alex");
		expect(learnName("I'm curious about Kuno")).toBeUndefined();
		expect(learnName("I'm looking for his email")).toBeUndefined();
		expect(learnName("show me his best project")).toBeUndefined();
	});

	it("never takes the site owner's names (from the content) for the visitor's", () => {
		const owner = nameWords("Ada King Lovelace");
		expect(owner).toEqual(["ada", "king", "lovelace"]);
		expect(learnName("my name is Ada", owner)).toBeUndefined();
		expect(learnName("I'm Lovelace", owner)).toBeUndefined();
		expect(learnName("my name is Ada")).toBe("Ada");
		expect(learnName("call me Grace", owner)).toBe("Grace");
		// The site's own identity, as the page's author meta carries it.
		const site = nameWords(INITIAL_PORTFOLIO_CONTENT.identity.name);
		const first = INITIAL_PORTFOLIO_CONTENT.identity.name.split(" ")[0]!;
		expect(learnName(`my name is ${first}`, site)).toBeUndefined();
		expect(nameWords("")).toEqual([]);
	});

	it("gets sleepy in the small hours", () => {
		expect(drowsinessAt(3)).toBe(0.6);
		expect(drowsinessAt(14)).toBe(0);
		expect(drowsinessAt(23)).toBeGreaterThan(0);
	});

	it("sends only a name, a visit count, and the hour", () => {
		const soul = { ...freshSoul(NOW), visits: 4, name: "Sam", lastProject: "Kuno" };
		expect(visitorNote(soul, 9)).toEqual({ name: "Sam", visits: 4, hour: 9 });
		expect(visitorNote(freshSoul(NOW), 9)).toEqual({ visits: 1, hour: 9 });
	});

	it("keeps a case study's title as the page shows it, and nothing else", () => {
		expect(projectTitleFrom("  Android\n Mac   Display ")).toBe("Android Mac Display");
		expect(projectTitleFrom("")).toBeUndefined();
		expect(projectTitleFrom(null)).toBeUndefined();
		expect(projectTitleFrom("{hello}")).toBeUndefined();
	});
});
