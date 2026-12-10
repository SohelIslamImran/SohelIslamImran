import { describe, expect, it } from "bun:test";
import { normalizeUtterance, voiceCommand, type VoiceCommand } from "./commands";
import type { WispAction } from "./protocol";

const act = (action: WispAction): VoiceCommand => ({ action });

describe("voiceCommand", () => {
	it("hears short commands however they are dressed up", () => {
		expect(voiceCommand("Be quiet.")).toBe("mute");
		expect(voiceCommand("Hey Wisp, mute yourself please!")).toBe("mute");
		expect(voiceCommand("Shh")).toBe("mute");
		expect(voiceCommand("Okay, unmute.")).toBe("unmute");
		expect(voiceCommand("Show captions")).toBe("captions-on");
		expect(voiceCommand("Turn off subtitles, thanks")).toBe("captions-off");
		expect(voiceCommand("Stop.")).toBe("stop");
		expect(voiceCommand("Thanks, bye!")).toBe("end");
		expect(voiceCommand("That’s all for now")).toBe("end");
		expect(voiceCommand("Go away")).toBe("hide");
		expect(voiceCommand("Let me type")).toBe("type");
	});

	it("switches the theme", () => {
		const dark = act({ kind: "theme", mode: "dark" });
		const light = act({ kind: "theme", mode: "light" });
		expect(voiceCommand("Dark mode")).toEqual(dark);
		expect(voiceCommand("Wisp, lights off please")).toEqual(dark);
		expect(voiceCommand("Can you turn off the lights?")).toEqual(dark);
		expect(voiceCommand("Light mode.")).toEqual(light);
		expect(voiceCommand("Lights on!")).toEqual(light);
	});

	it("repaints the accent from colour words, but not from a bare colour", () => {
		expect(voiceCommand("Make it purple")).toEqual(act({ kind: "accent", accent: "violet" }));
		expect(voiceCommand("Change the colour to orange")).toEqual(
			act({ kind: "accent", accent: "tangerine" }),
		);
		expect(voiceCommand("Green theme")).toEqual(act({ kind: "accent", accent: "mint" }));
		expect(voiceCommand("Switch to sky blue")).toEqual(act({ kind: "accent", accent: "sky" }));
		expect(voiceCommand("Go mint")).toEqual(act({ kind: "accent", accent: "mint" }));
		expect(voiceCommand("Blue")).toBeNull();
		expect(voiceCommand("Make it pink")).toBeNull();
	});

	it("goes places", () => {
		const work = act({ kind: "navigate", href: "/work" });
		expect(voiceCommand("Show me his work")).toEqual(work);
		expect(voiceCommand("Show me the projects")).toEqual(work);
		expect(voiceCommand("Projects")).toEqual(work);
		expect(voiceCommand("Go home")).toEqual(act({ kind: "navigate", href: "/" }));
		expect(voiceCommand("Take me to the home page")).toEqual(act({ kind: "navigate", href: "/" }));
		expect(voiceCommand("Open the résumé")).toEqual(act({ kind: "navigate", href: "/resume" }));
		expect(voiceCommand("Take me to his story")).toEqual(act({ kind: "navigate", href: "/story" }));
		expect(voiceCommand("Open the links")).toEqual(act({ kind: "navigate", href: "/links" }));
		expect(voiceCommand("Field notes")).toEqual(act({ kind: "navigate", href: "/field-notes" }));
		// Contact is the email on the home page: Wisp goes and sits in it, as its dot.
		expect(voiceCommand("Go to contact")).toEqual(
			act({ kind: "perch", target: "contact-email", path: "/" }),
		);
		// Words that are also ordinary words need a verb in front.
		expect(voiceCommand("Work")).toBeNull();
		expect(voiceCommand("Story")).toBeNull();
		expect(voiceCommand("Resume")).toBeNull();
	});

	it("scrolls the page", () => {
		expect(voiceCommand("Scroll down")).toEqual(act({ kind: "scroll", to: "next" }));
		expect(voiceCommand("scroll up a bit, please")).toEqual(
			act({ kind: "scroll", to: "previous" }),
		);
		expect(voiceCommand("Back to top")).toEqual(act({ kind: "scroll", to: "top" }));
		expect(voiceCommand("Go to the bottom")).toEqual(act({ kind: "scroll", to: "bottom" }));
	});

	it("plays hide and seek, and still hides on a plain 'hide'", () => {
		const play = act({ kind: "play", game: "hide" });
		expect(voiceCommand("Let's play hide and seek!")).toEqual(play);
		expect(voiceCommand("Play hide")).toEqual(play);
		expect(voiceCommand("Hide and go seek with me")).toEqual(play);
		expect(voiceCommand("Wanna play hide and seek?")).toEqual(play);
		expect(voiceCommand("Hide")).toBe("hide");
		expect(voiceCommand("Go hide")).toBe("hide");
	});

	it("leaves real questions for Wisp's brain", () => {
		expect(voiceCommand("Why did he stop using Rust?")).toBeNull();
		expect(voiceCommand("What does quiet luxury mean to him")).toBeNull();
		expect(voiceCommand("Can you hide the navigation and show me the projects?")).toBeNull();
		expect(voiceCommand("Tell me his story")).toBeNull();
		expect(voiceCommand("Which project is the darkest mode of all?")).toBeNull();
		expect(voiceCommand("Does he work with dark mode in his apps?")).toBeNull();
		expect(voiceCommand("x".repeat(81))).toBeNull();
		expect(voiceCommand("")).toBeNull();
	});

	it("leaves what the CMS switched off to Wisp's brain, and keeps its own controls", () => {
		const noTheme = { actions: true, themeControl: false };
		const noActions = { actions: false, themeControl: true };
		expect(voiceCommand("Dark mode", noTheme)).toBeNull();
		expect(voiceCommand("Make it violet", noTheme)).toBeNull();
		expect(voiceCommand("Scroll down", noTheme)).toEqual(act({ kind: "scroll", to: "next" }));
		expect(voiceCommand("Scroll down", noActions)).toBeNull();
		expect(voiceCommand("Open the resume", noActions)).toBeNull();
		expect(voiceCommand("Go to contact", noActions)).toBeNull();
		expect(voiceCommand("Dark mode", noActions)).toEqual(act({ kind: "theme", mode: "dark" }));
		// Games explain themselves when they're off; mute, goodbyes and hiding are Wisp's own.
		expect(voiceCommand("Let's play hide and seek", noActions)).toEqual(
			act({ kind: "play", game: "hide" }),
		);
		const none = { actions: false, themeControl: false };
		expect(voiceCommand("Be quiet", none)).toBe("mute");
		expect(voiceCommand("Bye", none)).toBe("end");
		expect(voiceCommand("Go away", none)).toBe("hide");
	});

	it("normalizes punctuation, quotes and filler", () => {
		expect(normalizeUtterance("  Um, OK... Wisp: that's IT, please!! ")).toBe("that's it");
		expect(normalizeUtterance("Open the Résumé")).toBe("open the resume");
	});
});
