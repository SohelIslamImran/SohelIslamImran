import { describe, expect, it } from "bun:test";
import {
	allowanceFrom,
	commandSwitch,
	normalizeUtterance,
	voiceCommand,
	type VoiceCommand,
} from "./commands";
import { actionSwitch } from "./protocol";
import { DEFAULT_WISP_CLIENT_SETTINGS } from "./settings";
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
		expect(voiceCommand("Sing me a song")).toBe("sing");
		expect(voiceCommand("Hum a tune")).toBe("sing");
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
		expect(voiceCommand("Take me to a case study")).toEqual(work);
		expect(voiceCommand("Projects")).toEqual(work);
		expect(voiceCommand("Go home")).toEqual(act({ kind: "navigate", href: "/" }));
		expect(voiceCommand("Take me to the home page")).toEqual(act({ kind: "navigate", href: "/" }));
		expect(voiceCommand("Open the résumé")).toEqual(act({ kind: "navigate", href: "/resume" }));
		expect(voiceCommand("Take me to his story")).toEqual(act({ kind: "navigate", href: "/story" }));
		expect(voiceCommand("Open the links")).toEqual(act({ kind: "navigate", href: "/links" }));
		expect(voiceCommand("Field notes")).toEqual(act({ kind: "navigate", href: "/field-notes" }));
		expect(voiceCommand("Go to contact")).toEqual(
			act({ kind: "perch", target: "contact-email", path: "/" }),
		);
		expect(voiceCommand("Show me his email")).toEqual(
			act({ kind: "perch", target: "contact-email", path: "/" }),
		);
		expect(voiceCommand("Show me his experience")).toEqual(
			act({ kind: "show", target: "experience", path: "/" }),
		);
		expect(voiceCommand("Show me his approach")).toEqual(
			act({ kind: "show", target: "how-i-work", path: "/" }),
		);
		expect(voiceCommand("Work")).toBeNull();
		expect(voiceCommand("Story")).toBeNull();
		expect(voiceCommand("Resume")).toBeNull();
	});

	it("lets a project reveal itself through local, visual commands", () => {
		expect(voiceCommand("Show me the live demo")).toEqual(
			act({ kind: "show", target: "project-demo" }),
		);
		expect(voiceCommand("Walk me through it")).toEqual(
			act({ kind: "show", target: "project-how-it-works" }),
		);
		expect(voiceCommand("Show me the project links")).toEqual(
			act({ kind: "show", target: "project-links" }),
		);
		expect(voiceCommand("Show me how this works, please")).toEqual(
			act({ kind: "show", target: "project-how-it-works" }),
		);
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
		expect(voiceCommand("Experience")).toBeNull();
		expect(voiceCommand("How I work")).toBeNull();
		expect(voiceCommand("Which project has a live demo?")).toBeNull();
		expect(voiceCommand("x".repeat(81))).toBeNull();
		expect(voiceCommand("")).toBeNull();
	});

	it("normalizes punctuation, quotes and filler", () => {
		expect(normalizeUtterance("  Um, OK... Wisp: that's IT, please!! ")).toBe("that's it");
		expect(normalizeUtterance("Open the Résumé")).toBe("open the resume");
	});
});

describe("commandSwitch", () => {
	const all = { actions: true, themeControl: true, play: true };
	const command = (text: string) => voiceCommand(text)!;

	it("lets every command run when the CMS allows everything", () => {
		for (const text of [
			"Show me the work",
			"Show me the live demo",
			"Show me his experience",
			"Scroll down",
			"Contact",
			"Dark mode",
			"Make it purple",
		]) {
			expect(commandSwitch(command(text), all)).toBeNull();
		}
		expect(commandSwitch(command("Let's play hide and seek"), all)).toBeNull();
	});

	it("holds page commands to the page-actions switch", () => {
		const still = { ...all, actions: false };
		for (const text of [
			"Show me the work",
			"Show me the live demo",
			"Show me his experience",
			"Go home",
			"Scroll down",
			"Back to top",
			"Contact",
		]) {
			expect(commandSwitch(command(text), still)).toBe("actions");
		}
		expect(commandSwitch(command("Dark mode"), still)).toBeNull();
	});

	it("holds theme and accent commands to the theme switch", () => {
		const plain = { ...all, themeControl: false };
		expect(commandSwitch(command("Lights off"), plain)).toBe("themeControl");
		expect(commandSwitch(command("Make it purple"), plain)).toBe("themeControl");
		expect(commandSwitch(command("Scroll down"), plain)).toBeNull();
	});

	it("holds games to play, and never Wisp's own controls", () => {
		expect(commandSwitch(command("Play hide and seek"), { ...all, play: false })).toBe("play");
		const none = { actions: false, themeControl: false, play: false };
		for (const text of [
			"Be quiet",
			"Unmute",
			"Show captions",
			"Stop",
			"Bye",
			"Hide",
			"Let me type",
		]) {
			expect(commandSwitch(command(text), none)).toBeNull();
		}
		expect(actionSwitch({ kind: "celebrate" }, none)).toBeNull();
	});

	it("reads the browser's settings as the server reads them for a reply", () => {
		expect(allowanceFrom(DEFAULT_WISP_CLIENT_SETTINGS)).toEqual(all);
		const settings = {
			features: { actions: false, themeControl: true },
			motion: { playful: true, roam: false },
		};
		expect(allowanceFrom(settings)).toEqual({ actions: false, themeControl: true, play: false });
	});
});
