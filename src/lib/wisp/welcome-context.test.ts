import { describe, expect, it } from "bun:test";
import {
	EMPTY_WELCOME_MEMORY,
	arrivalSource,
	clockOf,
	landingAt,
	readWelcomeMemory,
	remember,
	type ArrivalSource,
} from "./welcome-context";

describe("welcome memory", () => {
	it("keeps the last few lines of each kind, and survives anything odd", () => {
		let memory = EMPTY_WELCOME_MEMORY;
		for (let line = 0; line < 7; line++) memory = remember(memory, "greeting", [`o:${line}`]);
		expect(memory.greeting).toEqual([["o:3"], ["o:4"], ["o:5"], ["o:6"]]);
		expect(remember(memory, "spoken", [])).toBe(memory);
		expect(readWelcomeMemory(JSON.stringify(memory))).toEqual(memory);
		expect(readWelcomeMemory(null)).toEqual(EMPTY_WELCOME_MEMORY);
		expect(readWelcomeMemory("{nope")).toEqual(EMPTY_WELCOME_MEMORY);
		expect(
			readWelcomeMemory(JSON.stringify({ greeting: "x", spoken: [[1, "s:ok", "x".repeat(99)]] })),
		).toEqual({
			greeting: [],
			spoken: [["s:ok"]],
		});
	});
});

describe("reading the visit", () => {
	it("tells how the visitor arrived from the referrer's host alone", () => {
		const cases: [string, ArrivalSource][] = [
			["", "direct"],
			["not a url", "direct"],
			["https://www.google.com/", "search"],
			["https://www.google.co.uk/", "search"],
			["https://mail.google.com/mail/u/0/", "elsewhere"],
			["https://duckduckgo.com/", "search"],
			["https://www.bing.com/search?q=wisp", "search"],
			["https://chatgpt.com/", "search"],
			["https://www.perplexity.ai/", "search"],
			["android-app://com.google.android.googlequicksearchbox/", "search"],
			["https://github.com/someone/repo", "code"],
			["https://gitlab.com/", "code"],
			["https://www.npmjs.com/package/x", "code"],
			["https://stackoverflow.com/questions/1", "code"],
			["https://t.co/abc", "social"],
			["https://x.com/someone", "social"],
			["https://www.linkedin.com/feed/", "social"],
			["https://lnkd.in/xyz", "social"],
			["https://l.facebook.com/", "social"],
			["https://news.ycombinator.com/item?id=1", "social"],
			["https://old.reddit.com/r/webdev", "social"],
			["https://bsky.app/profile/x", "social"],
			["https://dev.to/someone", "social"],
			["android-app://com.linkedin.android/", "social"],
			["android-app://com.google.android.gm/", "elsewhere"],
			["https://someones-blog.example.co.uk/post", "elsewhere"],
			["https://portfolio.test/work", "internal"],
			["https://www.portfolio.test/", "internal"],
		];
		for (const [referrer, source] of cases) {
			expect([referrer, arrivalSource(referrer, "portfolio.test")]).toEqual([referrer, source]);
		}
	});

	it("names the page the visitor landed on", () => {
		expect(landingAt("/")).toEqual({ kind: "home" });
		expect(landingAt("/work/kuno", "Kuno")).toEqual({ kind: "project", title: "Kuno" });
		expect(landingAt("/work/kuno")).toEqual({ kind: "work" });
		expect(landingAt("/work/")).toEqual({ kind: "work" });
		expect(landingAt("/story")).toEqual({ kind: "story" });
		expect(landingAt("/resume")).toEqual({ kind: "resume" });
		expect(landingAt("/field-notes")).toEqual({ kind: "notes" });
		expect(landingAt("/links")).toEqual({ kind: "links" });
		expect(landingAt("/somewhere/else")).toEqual({ kind: "other" });
	});

	it("reads the visitor's clock", () => {
		expect(clockOf(new Date(2026, 0, 1, 0, 0))).toEqual({
			hour: 0,
			minute: 0,
			weekday: 4,
			month: 1,
			date: 1,
		});
	});
});
