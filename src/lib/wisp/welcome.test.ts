import { describe, expect, it } from "bun:test";
import { INITIAL_PORTFOLIO_CONTENT } from "../../content/initial";
import { commandSwitch, voiceCommand } from "./commands";
import { HOW_TO } from "./persona";
import { nameWords } from "./soul";
import { WELCOME_MAX_CHARS, composeIntro, composeWelcome, type WelcomeLine } from "./welcome";
import {
	EMPTY_WELCOME_MEMORY,
	remember,
	type ArrivalSource,
	type Landing,
	type WelcomeContext,
	type WelcomeMemory,
} from "./welcome-context";
import {
	BACK_BODIES,
	EGGS,
	FIRST_BODIES,
	OPENERS,
	SPOKEN_HELLOS,
	SPOKEN_OFFERS,
} from "./welcome-lines";

const HOUR = 3_600_000;
const DAY = 24 * HOUR;

/** A small seeded generator, so every run of these tests sees the same "random" welcomes. */
function seeded(seed: number): () => number {
	let state = seed >>> 0;
	return () => {
		state = (state + 0x6d2b79f5) >>> 0;
		let t = state;
		t = Math.imul(t ^ (t >>> 15), t | 1);
		t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
		return ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296;
	};
}

/** A Wednesday afternoon, first visit, on the home page, arrived from nowhere in particular. */
function context(patch: Partial<WelcomeContext> = {}): WelcomeContext {
	return {
		firstVisit: true,
		visits: 1,
		awayMs: 0,
		chats: 0,
		clock: { hour: 14, minute: 20, weekday: 3, month: 6, date: 10 },
		landing: { kind: "home" },
		source: "direct",
		touch: false,
		theme: "light",
		reducedMotion: false,
		fromHome: true,
		canListen: true,
		canLook: false,
		allow: { actions: true, themeControl: true, play: true },
		memory: EMPTY_WELCOME_MEMORY,
		ownerLines: [],
		...patch,
	};
}

const returning = (patch: Partial<WelcomeContext> = {}) =>
	context({ firstVisit: false, visits: 4, awayMs: 3 * DAY, fromHome: false, ...patch });

/** The greetings (or spoken intros) a context gives over many seeds. */
function greetings(c: WelcomeContext, runs = 300): WelcomeLine[] {
	return Array.from({ length: runs }, (_, seed) => composeWelcome(c, seeded(seed + 1)).greeting);
}
function intros(c: WelcomeContext, runs = 300): WelcomeLine[] {
	return Array.from({ length: runs }, (_, seed) => composeIntro(c, seeded(seed + 1)));
}
const keysOf = (lines: WelcomeLine[]) => new Set(lines.flatMap((line) => line.keys));
const textsOf = (lines: WelcomeLine[]) => new Set(lines.map((line) => line.text));

/** The owner's names, from the content: Wisp's lines never use them. */
const OWNER = new RegExp(
	`\\b(?:${nameWords(INITIAL_PORTFOLIO_CONTENT.identity.name).join("|")})\\b`,
	"iu",
);

function expectWispsVoice(text: string) {
	expect(text.length).toBeLessThanOrEqual(WELCOME_MAX_CHARS);
	expect(text).not.toContain("!");
	expect(text).not.toMatch(/[{}]/);
	expect(text).not.toMatch(/\s{2}|^\s|\s$/);
	expect(text).not.toMatch(OWNER);
	expect(text).toMatch(/^[\p{Lu}\d]/u);
	expect(text).toMatch(/[.?”]$/u);
}

/** Every combination worth trying, a few hundred of them, with the seed varying too. */
function* everyContext(): Generator<WelcomeContext> {
	const landings: Landing[] = [
		{ kind: "home" },
		{ kind: "project", title: "Expo In-App Updates for Android and iOS" },
		{ kind: "story" },
		{ kind: "resume" },
		{ kind: "work" },
	];
	const sources: ArrivalSource[] = ["search", "social", "code", "direct", "internal", "elsewhere"];
	let n = 0;
	for (const firstVisit of [true, false]) {
		for (const hour of [0, 3, 5, 9, 12, 15, 19, 23]) {
			for (const landing of landings) {
				for (const source of sources) {
					n++;
					yield context({
						firstVisit,
						visits: firstVisit ? 1 : 2 + (n % 30),
						awayMs: firstVisit
							? 0
							: [10 * 60_000, 5 * HOUR, DAY, 4 * DAY, 9 * DAY, 30 * DAY][n % 6]!,
						name: n % 3 === 0 && !firstVisit ? "Bartholomew-Alexander" : undefined,
						chats: n % 2,
						lastProject: n % 4 === 0 && !firstVisit ? "Android Mac Display" : undefined,
						clock: {
							hour,
							minute: (n * 7) % 60,
							weekday: n % 7,
							month: 1 + (n % 12),
							date: 1 + (n % 28),
						},
						landing,
						source,
						touch: n % 2 === 0,
						theme: n % 3 === 0 ? "dark" : "light",
						reducedMotion: n % 5 === 0,
						fromHome: landing.kind === "home" && n % 2 === 1,
						canListen: n % 7 !== 0,
						canLook: !firstVisit && n % 4 === 1,
						allow: { actions: n % 3 !== 1, themeControl: n % 4 !== 2, play: n % 5 !== 3 },
					});
				}
			}
		}
	}
}

describe("the welcome's words", () => {
	it("keeps every fragment short, in Wisp's voice, with slots it knows", () => {
		const fragments = [
			...OPENERS,
			...FIRST_BODIES,
			...BACK_BODIES,
			...EGGS,
			...SPOKEN_HELLOS,
			...SPOKEN_OFFERS,
		];
		const keys = fragments.map((fragment) => fragment.key);
		expect(new Set(keys).size).toBe(keys.length);
		for (const { text } of fragments) {
			expect(text.length).toBeLessThanOrEqual(WELCOME_MAX_CHARS);
			expect(text).not.toContain("!");
			expect(text).not.toMatch(OWNER);
			for (const [, slot] of text.matchAll(/\{(\w+)\}/g)) {
				expect(["name", "project", "last", "days", "nth", "count", "Tap", "tap", "talk"]).toContain(
					slot!,
				);
			}
		}
	});

	it("introduces Wisp by name in every first-visit body", () => {
		for (const body of FIRST_BODIES) expect(body.text).toContain("Wisp");
	});

	it("only suggests commands that work, and only the ones the CMS allows", () => {
		for (const offer of SPOKEN_OFFERS) {
			for (const [, said] of offer.text.matchAll(/“([^”]+)”/g)) {
				expect(voiceCommand(said!)).not.toBeNull();
			}
		}
		for (const c of everyContext()) {
			for (const line of intros(c, 6)) {
				for (const [, said] of line.text.matchAll(/“([^”]+)”/g)) {
					expect(commandSwitch(voiceCommand(said!)!, c.allow)).toBeNull();
				}
			}
		}
	});
});

describe("composeWelcome", () => {
	it("reads well in every context: short, no shouting, no owner name, no empty slots", () => {
		for (const c of everyContext()) {
			for (const seed of [1, 2, 3]) {
				const welcome = composeWelcome(c, seeded(seed));
				expectWispsVoice(welcome.greeting.text);
				expect(welcome.greeting.acts.length).toBeLessThanOrEqual(2);
				const spoken = composeIntro(c, seeded(seed));
				expectWispsVoice(spoken.text);
			}
		}
	});

	it("is different from visit to visit", () => {
		const lines = greetings(context());
		expect(textsOf(lines).size).toBeGreaterThanOrEqual(20);
		const openers = new Set(lines.map((line) => line.keys.find((key) => key.startsWith("o:"))));
		expect(openers.size).toBeGreaterThanOrEqual(5);
		expect(textsOf(greetings(returning())).size).toBeGreaterThanOrEqual(20);
	});

	it("never opens the same way, or says the same thing, two visits running", () => {
		for (const c of [context(), returning(), returning({ name: "Sam", lastProject: "Kuno" })]) {
			let memory: WelcomeMemory = EMPTY_WELCOME_MEMORY;
			let previous: WelcomeLine | undefined;
			const random = seeded(42);
			for (let visit = 0; visit < 60; visit++) {
				const { greeting } = composeWelcome({ ...c, memory }, random);
				if (previous) {
					expect(greeting.text).not.toBe(previous.text);
					for (const key of greeting.keys) expect(previous.keys).not.toContain(key);
				}
				memory = remember(memory, "greeting", greeting.keys);
				previous = greeting;
			}
		}
	});

	it("never repeats its spoken introduction two visits running", () => {
		let memory: WelcomeMemory = EMPTY_WELCOME_MEMORY;
		let previous: WelcomeLine | undefined;
		const random = seeded(7);
		for (let visit = 0; visit < 40; visit++) {
			const spoken = composeIntro(returning({ memory }), random);
			if (previous) for (const key of spoken.keys) expect(previous.keys).not.toContain(key);
			memory = remember(memory, "spoken", spoken.keys);
			previous = spoken;
		}
	});

	it("knows it was the headline's full stop", () => {
		const woke = keysOf(greetings(context({ fromHome: true })));
		expect([...woke].some((key) => key.startsWith("f:dot-"))).toBe(true);
		expect(woke.has("o:psst")).toBe(true);
		const elsewhere = keysOf(greetings(context({ fromHome: false })));
		expect([...elsewhere].some((key) => key.startsWith("f:dot-") || key === "o:psst")).toBe(false);
	});

	it("notices how the visitor arrived, and only that way", () => {
		const bySource: Record<ArrivalSource, string[]> = {
			search: ["f:search-hope", "f:search-bonus"],
			social: ["f:social-long", "f:social-feed"],
			code: ["f:code-story", "f:code-fit"],
			direct: ["f:direct"],
			elsewhere: ["f:elsewhere"],
			internal: [],
		};
		const sourceKeys = Object.values(bySource).flat();
		for (const [source, own] of Object.entries(bySource) as [ArrivalSource, string[]][]) {
			const keys = keysOf(greetings(context({ source, fromHome: false })));
			for (const key of own) expect(keys.has(key)).toBe(true);
			for (const key of sourceKeys.filter((key) => !own.includes(key))) {
				expect(keys.has(key)).toBe(false);
			}
		}
	});

	it("notices where the visitor landed", () => {
		const onProject = greetings(
			context({ landing: { kind: "project", title: "Kuno" }, fromHome: false }),
		);
		expect(onProject.some((line) => line.text.includes("Kuno"))).toBe(true);
		expect(keysOf(greetings(context({ landing: { kind: "story" } }))).has("f:story")).toBe(true);
		expect(keysOf(greetings(context({ landing: { kind: "resume" } }))).has("f:resume")).toBe(true);
		expect(keysOf(greetings(context({ landing: { kind: "work" } }))).has("f:work")).toBe(true);
		expect(keysOf(greetings(context())).has("f:story")).toBe(false);
	});

	it("goes by the visitor's own clock and week", () => {
		const at = (hour: number, weekday = 3) =>
			keysOf(greetings(context({ clock: { hour, minute: 20, weekday, month: 6, date: 10 } })));
		expect(at(8).has("o:morning")).toBe(true);
		expect(at(8).has("o:evening")).toBe(false);
		expect(at(14).has("o:afternoon")).toBe(true);
		expect(at(19).has("o:evening")).toBe(true);
		expect(at(2).has("o:night-owl")).toBe(true);
		expect(at(2).has("f:late")).toBe(true);
		expect(at(6).has("f:early")).toBe(true);
		expect(at(10, 1).has("o:monday")).toBe(true);
		expect(at(15, 5).has("o:friday")).toBe(true);
		expect(at(15, 6).has("f:weekend")).toBe(true);
		// Never two remarks on the time in one line ("Good evening. It's late…").
		for (const line of greetings(
			context({ clock: { hour: 2, minute: 1, weekday: 2, month: 3, date: 3 } }),
		)) {
			expect(line.keys.includes("o:night-owl") && line.keys.includes("f:late")).toBe(false);
		}
	});

	it("notices the look, the device and reduced motion", () => {
		expect(keysOf(greetings(context({ theme: "dark" }))).has("f:dark")).toBe(true);
		expect(keysOf(greetings(context({ theme: "light" }))).has("f:dark")).toBe(false);
		expect(keysOf(greetings(context({ touch: true }))).has("f:touch")).toBe(true);
		expect(keysOf(greetings(context({ touch: false }))).has("f:touch")).toBe(false);
		const calm = greetings(context({ reducedMotion: true }));
		expect(keysOf(calm).has("f:calm")).toBe(true);
		for (const line of calm) {
			expect(line.acts.length).toBeLessThanOrEqual(1);
			for (const act of line.acts)
				expect(["nod", "peek", "shy", "bow", "wave", "blep"]).toContain(act);
		}
		expect(composeWelcome(context({ reducedMotion: true }), seeded(1)).celebrate).toBe(false);
	});

	it("explains itself on a first visit only, in tap or click words", () => {
		expect(composeWelcome(context({ touch: true })).howTo).toBe(HOW_TO.touch);
		expect(composeWelcome(context({ touch: false })).howTo).toBe(HOW_TO.mouse);
		expect(composeWelcome(context({ touch: true, canListen: false })).howTo).toBe(
			HOW_TO.touchTyping,
		);
		expect(composeWelcome(context({ canListen: false })).howTo).toBe(HOW_TO.mouseTyping);
		expect(composeWelcome(returning()).howTo).toBeNull();
		const taps = greetings(returning({ touch: true })).filter((line) =>
			line.keys.includes("b:tap"),
		);
		expect(taps.length).toBeGreaterThan(0);
		for (const line of taps) expect(line.text).toContain("Tap me if you want to talk.");
		const clicks = greetings(returning({ canListen: false })).filter((line) =>
			line.keys.includes("b:tap"),
		);
		for (const line of clicks) expect(line.text).toContain("Click me if you want to chat.");
	});

	it("welcomes a return by how long it's been", () => {
		const after = (awayMs: number) => keysOf(greetings(returning({ awayMs })));
		expect(after(10 * 60_000).has("b:tab")).toBe(true);
		expect(after(4 * HOUR).has("b:twice")).toBe(true);
		expect(after(20 * HOUR).has("b:since")).toBe(true);
		expect(after(3 * DAY).has("b:days")).toBe(true);
		expect(after(9 * DAY).has("b:week")).toBe(true);
		expect(after(30 * DAY).has("b:while")).toBe(true);
		expect(after(90 * DAY).has("b:months")).toBe(true);
		expect(after(3 * DAY).has("b:while")).toBe(false);
		const days = greetings(returning({ awayMs: 3 * DAY + HOUR })).find((line) =>
			line.keys.includes("b:days"),
		);
		expect(days?.text).toContain("It's been three days. I counted.");
	});

	it("remembers what they read, their visits, their talks and their name", () => {
		const read = greetings(returning({ lastProject: "Kuno" }));
		expect(read.some((line) => line.text.includes("Back for more Kuno?"))).toBe(true);
		const again = greetings(
			returning({ lastProject: "Kuno", landing: { kind: "project", title: "Kuno" } }),
		);
		expect(again.some((line) => line.keys.includes("b:same-project"))).toBe(true);
		expect(
			greetings(returning({ visits: 3 })).some((line) => line.text.includes("third visit")),
		).toBe(true);
		expect(greetings(returning({ visits: 37 })).some((line) => line.text.includes("it's 37"))).toBe(
			true,
		);
		expect(keysOf(greetings(returning({ chats: 2 }))).has("b:remember")).toBe(true);
		expect(keysOf(greetings(returning({ chats: 0 }))).has("b:remember")).toBe(false);
		const named = greetings(returning({ name: "Sam" }));
		expect(named.some((line) => line.text.startsWith("Sam."))).toBe(true);
		expect(named.some((line) => line.text.startsWith("Hi, Sam."))).toBe(true);
		// The name and "again" once each: never "Hello again. Good to see you again."
		for (const line of named) expect(line.text.match(/\bagain\b/g)?.length ?? 0).toBeLessThan(2);
		const look = keysOf(greetings(returning({ canLook: true })));
		expect(look.has("b:look") || look.has("b:hover")).toBe(true);
		expect(look.has("b:tap")).toBe(false);
	});

	it("keeps a rare line for a rare moment, and never twice running", () => {
		const egg = (patch: Partial<WelcomeContext>) =>
			composeWelcome(context(patch), seeded(3)).greeting;
		const clock = (hour: number, minute: number, weekday = 3, month = 6, date = 10) => ({
			clock: { hour, minute, weekday, month, date },
		});
		expect(egg(clock(0, 0)).keys).toEqual(["e:midnight"]);
		expect(egg(clock(0, 0)).text).toBe("Midnight on the dot. My favourite kind of dot.");
		expect(egg(clock(11, 30, 4, 1, 1)).keys).toEqual(["e:new-year"]);
		expect(egg(clock(11, 30, 2, 10, 31)).keys).toEqual(["e:halloween"]);
		expect(egg(clock(11, 30, 5, 3, 13)).keys).toEqual(["e:friday-13"]);
		expect(egg(clock(15, 14)).keys).toEqual(["e:pi"]);
		expect(egg(clock(13, 37)).keys).toEqual(["e:leet"]);
		expect(egg(clock(5, 3)).keys).toEqual(["e:five"]);
		for (const [visits, key] of [
			[10, "e:visit-10"],
			[25, "e:visit-25"],
			[50, "e:visit-50"],
			[100, "e:visit-100"],
		] as const) {
			expect(composeWelcome(returning({ visits }), seeded(1)).greeting.keys).toEqual([key]);
		}
		expect(composeWelcome(returning({ awayMs: 400 * DAY }), seeded(1)).greeting.keys).toEqual([
			"e:year-away",
		]);
		// Straight to a project page from outside: now and then, not always.
		const straight = greetings(
			context({ landing: { kind: "project", title: "Kuno" }, source: "search", fromHome: false }),
		);
		const eggs = straight.filter((line) => line.keys.includes("e:straight-to"));
		expect(eggs.length).toBeGreaterThan(60);
		expect(eggs.length).toBeLessThan(240);
		expect(eggs[0]!.text).toBe("Straight to Kuno? You've done your homework. I'm Wisp.");
		// The same moment again soon after gets an ordinary welcome instead.
		const memory = remember(EMPTY_WELCOME_MEMORY, "greeting", ["e:midnight"]);
		expect(egg({ ...clock(0, 0), memory }).keys).not.toContain("e:midnight");
		expect(egg(clock(0, 0)).acts).toContain("sparkle");
	});

	it("uses the owner's own lines when the CMS has some, never the same one twice running", () => {
		const ownerLines = ["{hello}. Welcome to the workshop.", "Hi. Tap me and ask away."];
		let memory: WelcomeMemory = EMPTY_WELCOME_MEMORY;
		let previous = "";
		const random = seeded(9);
		for (let visit = 0; visit < 20; visit++) {
			const welcome = composeWelcome(context({ ownerLines, memory }), random);
			expect(["Good afternoon. Welcome to the workshop.", "Hi. Tap me and ask away."]).toContain(
				welcome.greeting.text,
			);
			expect(welcome.greeting.text).not.toBe(previous);
			expect(welcome.greeting.acts).toEqual(["wave"]);
			expect(welcome.howTo).toBe(HOW_TO.mouse);
			memory = remember(memory, "greeting", welcome.greeting.keys);
			previous = welcome.greeting.text;
		}
	});

	it("pops a sparkle for a first visit or a rare moment, and not for an ordinary return", () => {
		expect(composeWelcome(context({ theme: "light" }), seeded(1)).celebrate).toBe(true);
		expect(composeWelcome(returning(), seeded(1)).celebrate).toBe(false);
		// A line whose body sparkles by itself needs no extra pop.
		for (const seed of [1, 2, 3, 4, 5, 6, 7, 8]) {
			const welcome = composeWelcome(context({ theme: "dark" }), seeded(seed));
			if (welcome.greeting.acts.includes("sparkle")) expect(welcome.celebrate).toBe(false);
		}
	});
});

describe("composeIntro", () => {
	it("says hello and its name to someone new, in one or two sentences", () => {
		for (const line of intros(context())) {
			expect(line.text).toContain("Wisp");
			expect(line.text.match(/[.?](?:\s|$)/g)?.length).toBeLessThanOrEqual(2);
			expect(line.acts).toEqual(["bow"]);
		}
		for (const line of intros(returning())) {
			expect(line.text.match(/[.?](?:\s|$)/g)?.length).toBeLessThanOrEqual(2);
		}
	});

	it("is personal: the visitor's name, the project in front of them, their way in", () => {
		expect(
			intros(returning({ name: "Sam" })).some((line) => line.text.startsWith("Hi, Sam.")),
		).toBe(true);
		const project = intros(context({ landing: { kind: "project", title: "Kuno" } }));
		expect(project.filter((line) => line.text.includes("Kuno")).length).toBeGreaterThan(150);
		expect(keysOf(intros(context({ source: "code" }))).has("s:built")).toBe(true);
		expect(keysOf(intros(context({ fromHome: true }))).has("h:woke")).toBe(true);
		const late = context({ clock: { hour: 1, minute: 5, weekday: 2, month: 2, date: 2 } });
		expect(keysOf(intros(late)).has("s:brief")).toBe(true);
		expect(keysOf(intros(returning({ lastProject: "Kuno" }))).has("s:last")).toBe(true);
	});

	it("suggests only what the CMS allows", () => {
		const none = { actions: false, themeControl: false, play: false };
		const said = (c: WelcomeContext) => intros(c).map((line) => line.text);
		const dark = returning({ theme: "dark", allow: none });
		for (const text of said(dark)) {
			expect(text).not.toContain("show me the work");
			expect(text).not.toContain("lights on");
			expect(text).not.toContain("hide and seek");
		}
		expect(said(returning({ theme: "dark" })).some((text) => text.includes("lights on"))).toBe(
			true,
		);
		const lateLight = context({ clock: { hour: 23, minute: 5, weekday: 2, month: 2, date: 2 } });
		expect(said(lateLight).some((text) => text.includes("dark mode"))).toBe(true);
		expect(said({ ...lateLight, allow: none }).some((text) => text.includes("dark mode"))).toBe(
			false,
		);
	});
});
