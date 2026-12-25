import { describe, expect, it } from "bun:test";
import film from "../../content/reel.json";
import { filmedOnly, greetingTakes, hasFilm, scriptOf, toneOf, wordsOf } from "./reel";
import { wordAt } from "./speech";

const reel = {
	room: "#101010",
	clips: {
		waiting: { src: "/reel/waiting.mp4", seconds: 20 },
		start: {
			src: "/reel/start.mp4",
			seconds: 2,
			words: [
				["The", 0.2],
				["start.", 0.6],
			] as [string, number][],
		},
		learning: {
			src: "/reel/learning.mp4",
			seconds: 3,
			words: [["Bugs.", 0.4]] as [string, number][],
		},
	},
};

describe("the reel", () => {
	it("names only clips that can be served", () => {
		for (const { src, seconds } of Object.values(film.clips) as {
			src: string;
			seconds: number;
		}[]) {
			expect(src).toMatch(/^\/reel\/[\w.-]+\.mp4$/);
			expect(seconds).toBeGreaterThan(0);
		}
		expect(hasFilm({ room: "", clips: {} })).toBe(false);
		expect(hasFilm(reel)).toBe(true);
	});

	it("plays each answer once, and leaves the rest to writing", () => {
		expect(filmedOnly(reel, ["start", "learning"], new Set())).toEqual(["start", "learning"]);
		expect(filmedOnly(reel, ["start", "learning"], new Set(["learning"]))).toEqual(["start"]);
		expect(filmedOnly(reel, ["start"], new Set(["start"]))).toBeUndefined();
		expect(filmedOnly(reel, ["not-filmed"], new Set())).toBeUndefined();
		expect(filmedOnly(reel, undefined, new Set())).toBeUndefined();
	});

	it("lights each word when it is said", () => {
		const words = wordsOf(reel.clips.start);
		expect(wordAt(words, 0)).toBe(-1);
		expect(wordAt(words, 0.3)).toBe(0);
		expect(wordAt(words, 9)).toBe(1);
		expect(scriptOf(reel, ["start", "learning"])).toBe("The start. Bugs.");
	});

	it("matches the page to the wall behind the film", () => {
		expect(toneOf("#101010")).toBe("dark");
		expect(toneOf("#e9e6df")).toBe("light");
		expect(toneOf("")).toBeUndefined();
	});

	it("greets by the time of day, and a returning visitor differently", () => {
		expect(greetingTakes(9, false)).toEqual(["morning", "hello"]);
		expect(greetingTakes(2, false)).toEqual(["late", "hello"]);
		expect(greetingTakes(9, true)).toEqual(["back"]);
	});
});
