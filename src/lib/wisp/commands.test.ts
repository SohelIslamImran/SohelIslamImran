import { describe, expect, it } from "bun:test";
import { normalizeUtterance, voiceCommand } from "./commands";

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

	it("leaves real questions for Wisp's brain", () => {
		expect(voiceCommand("Why did he stop using Rust?")).toBeNull();
		expect(voiceCommand("Show me his work")).toBeNull();
		expect(voiceCommand("What does quiet luxury mean to him")).toBeNull();
		expect(voiceCommand("Can you hide the navigation and show me the projects?")).toBeNull();
		expect(voiceCommand("")).toBeNull();
	});

	it("normalizes punctuation, quotes and filler", () => {
		expect(normalizeUtterance("  Um, OK... Wisp: that's IT, please!! ")).toBe("that's it");
	});
});
