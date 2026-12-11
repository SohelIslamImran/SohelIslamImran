import { describe, expect, it, vi } from "bun:test";
import { accentOptions } from "../../components/appearance";
import type { ValidationIssue } from "../validation";
import { ACCENTS } from "./protocol";
import {
	DEFAULT_WISP_SETTINGS,
	WISP_COLORS,
	WISP_SETTING_RANGES,
	clientWispSettings,
	isHiddenOn,
	publicWispSettings,
	readWispSettings,
} from "./settings";

vi.mock("@/lib/utils", () => import("../utils"));

describe("Wisp settings", () => {
	it("uses the defaults for documents saved before Wisp existed", () => {
		const issues: ValidationIssue[] = [];
		expect(readWispSettings(undefined, issues)).toEqual(DEFAULT_WISP_SETTINGS);
		expect(readWispSettings({}, issues)).toEqual(DEFAULT_WISP_SETTINGS);
		expect(issues).toEqual([]);
	});

	it("keeps an explicit false, so a switched-off feature stays off", () => {
		const settings = readWispSettings({
			enabled: false,
			features: { voiceInput: false },
			sounds: { hover: false },
		});
		expect(settings.enabled).toBe(false);
		expect(settings.features.voiceInput).toBe(false);
		// Missing means the default: the studio voice off (it costs ~530 neurons a reply),
		// the tiny creature if it is switched on, browser voice after.
		expect(settings.features.studioVoice).toBe(false);
		// Every free way to listen and answer is on by default.
		expect(settings.features.deviceEars).toBe(true);
		expect(settings.features.browserEars).toBe(true);
		expect(settings.features.backupBrains).toBe(true);
		expect(settings.voice.character).toBe("creature");
		expect(settings.voice.fallback).toBe("browser");
		// The on-device voice is on by default, speaking as Alba.
		expect(settings.voice.local).toBe("pocket");
		expect(settings.voice.localSpeaker).toBe("alba");
		expect(settings.sounds.hover).toBe(false);
		expect(settings.sounds.petting).toBe(true);
		// Play and mood sounds are on unless the owner switches them off.
		expect(settings.motion.playful).toBe(true);
		expect(settings.sounds.moods).toBe(true);
		// So are expression sounds, haptics, look-to-talk, and page tricks; the hello comes quickly.
		expect(settings.sounds.expressions).toBe(true);
		expect(settings.motion.haptics).toBe(true);
		expect(settings.features.lookToTalk).toBe(true);
		expect(settings.proactive.tricks).toBe(true);
		expect(settings.proactive.introDelay).toBe(2);
	});

	it("gives the browser the page-action switches, so spoken commands keep to them too", () => {
		const client = clientWispSettings(
			readWispSettings({ features: { actions: false, themeControl: false } }),
		);
		expect(client.features).toMatchObject({ actions: false, themeControl: false });
	});

	it("reads the play and mood-sound switches, and gives them to the browser", () => {
		const settings = readWispSettings({ motion: { playful: false }, sounds: { moods: false } });
		expect(settings.motion.playful).toBe(false);
		expect(settings.sounds.moods).toBe(false);
		const client = clientWispSettings(settings);
		expect(client.motion.playful).toBe(false);
		expect(client.sounds.moods).toBe(false);
	});

	it("reads the feel switches and gives the browser only what it renders with", () => {
		const settings = readWispSettings({
			features: { lookToTalk: false },
			motion: { haptics: false },
			sounds: { expressions: false },
			proactive: { tricks: false },
		});
		const client = clientWispSettings(settings);
		expect(client.features).toEqual({
			voiceInput: true,
			lookToTalk: false,
			captions: true,
			deviceEars: true,
			deviceEarsModel: "whistle",
			browserEars: true,
			deviceBrain: true,
			actions: true,
			themeControl: true,
		});
		expect(client.motion.haptics).toBe(false);
		expect(client.sounds.expressions).toBe(false);
		expect(client.proactive.tricks).toBe(false);
	});

	it("offers Moonshine as the on-device ears, and falls back to Whistle on anything else", () => {
		const issues: ValidationIssue[] = [];
		expect(
			readWispSettings({ features: { deviceEarsModel: "moonshine" } }, issues).features
				.deviceEarsModel,
		).toBe("moonshine");
		expect(
			readWispSettings({ features: { deviceEarsModel: "parakeet" } }, issues).features
				.deviceEarsModel,
		).toBe("whistle");
		expect(issues.map((issue) => issue.path)).toContain("wisp.features.deviceEarsModel");
	});

	it("clamps every number and reports what was out of range", () => {
		const issues: ValidationIssue[] = [];
		const settings = readWispSettings(
			{
				voice: { pitch: 3 },
				sounds: { volume: -20 },
				proactive: { maxOffers: 99, introDelay: 0 },
				limits: { dailyNeurons: 50_000, studioNeurons: 4_000, visitorTurns: 1 },
			},
			issues,
		);
		expect(settings.voice.pitch).toBe(WISP_SETTING_RANGES.pitch.max);
		expect(settings.sounds.volume).toBe(0);
		expect(settings.proactive.maxOffers).toBe(WISP_SETTING_RANGES.maxOffers.max);
		expect(settings.proactive.introDelay).toBe(WISP_SETTING_RANGES.introDelay.min);
		// Never past the free allocation, whatever the CMS says.
		expect(settings.limits.dailyNeurons).toBe(9_500);
		expect(settings.limits.visitorTurns).toBe(WISP_SETTING_RANGES.visitorTurns.min);
		expect(issues.map((issue) => issue.path)).toEqual([
			"wisp.limits.dailyNeurons",
			"wisp.voice.pitch",
			"wisp.sounds.volume",
			"wisp.proactive.introDelay",
			"wisp.proactive.maxOffers",
			"wisp.limits.visitorTurns",
		]);
	});

	it("keeps the studio voice share inside the daily allowance", () => {
		const issues: ValidationIssue[] = [];
		const settings = readWispSettings(
			{ limits: { dailyNeurons: 1_000, studioNeurons: 3_000 } },
			issues,
		);
		expect(settings.limits.studioNeurons).toBe(1_000);
		expect(issues).toContainEqual({
			path: "wisp.limits.studioNeurons",
			message: "must not be more than the daily allowance",
		});
	});

	it("rejects unknown choices and paths that are not site paths", () => {
		const issues: ValidationIssue[] = [];
		const settings = readWispSettings(
			{
				personality: { tone: "grumpy" },
				voice: { speaker: "someone" },
				hiddenOn: ["/resume", "https://example.com", "resume"],
			},
			issues,
		);
		expect(settings.personality.tone).toBe("playful");
		expect(settings.voice.speaker).toBe("luna");
		expect(settings.hiddenOn).toEqual(["/resume"]);
		expect(issues.map((issue) => issue.path)).toEqual([
			"wisp.hiddenOn[1]",
			"wisp.hiddenOn[2]",
			"wisp.personality.tone",
			"wisp.voice.speaker",
		]);
	});

	it("coerces stored documents quietly and caps text", () => {
		const settings = readWispSettings({
			personality: { guidance: "x".repeat(5_000) },
			knowledge: { answers: [{ question: "Q", answer: "A" }, "junk"] },
			proactive: { introLines: ["Hi!", "   "] },
		});
		expect(settings.personality.guidance).toHaveLength(1_500);
		expect(settings.knowledge.answers).toEqual([
			{ id: "answer-0", question: "Q", answer: "A" },
			{ id: "answer-1", question: "", answer: "" },
		]);
		expect(settings.proactive.introLines).toEqual(["Hi!"]);
	});

	it("keeps guidance, knowledge, and limits out of anything public", () => {
		const settings = readWispSettings({
			personality: {
				tone: "gentle",
				guidance: "secret plan",
				favorite: { project: "kuno", reason: "secret reason" },
				lore: ["secret lore"],
			},
			knowledge: { facts: ["private fact"], avoid: ["salary"] },
			limits: { dailyNeurons: 2_000 },
		});
		const open = publicWispSettings(settings);
		expect(open.personality).toEqual({
			tone: "gentle",
			replyLength: "balanced",
			guidance: "",
			favorite: { project: "", reason: "" },
			lore: [],
		});
		expect(open.knowledge).toEqual({ facts: [], answers: [], avoid: [] });
		expect(open.limits).toEqual(DEFAULT_WISP_SETTINGS.limits);

		const client = clientWispSettings(settings);
		// The browser needs the on-device voice choice to fetch the right files.
		expect(client.voice).toMatchObject({ local: "pocket", localSpeaker: "alba" });
		const json = JSON.stringify(client);
		expect(json).not.toContain("secret plan");
		expect(json).not.toContain("private fact");
		expect(json).not.toContain("secret reason");
		expect(json).not.toContain("secret lore");
		expect(Object.keys(client)).not.toContain("limits");
		expect(Object.keys(client)).not.toContain("knowledge");
		expect(Object.keys(client)).not.toContain("personality");
	});

	it("reads the on-device voice and rejects unknown voices", () => {
		const issues: ValidationIssue[] = [];
		const off = readWispSettings({ voice: { local: "off", localSpeaker: "cosette" } });
		expect(off.voice).toMatchObject({ local: "off", localSpeaker: "cosette" });
		const bad = readWispSettings({ voice: { local: "kokoro", localSpeaker: "javert" } }, issues);
		expect(bad.voice).toMatchObject({ local: "pocket", localSpeaker: "alba" });
		expect(issues.map((issue) => issue.path)).toEqual(
			expect.arrayContaining(["wisp.voice.local", "wisp.voice.localSpeaker"]),
		);
	});

	it("reads Wisp's favourite project, its lore, and where it sleeps", () => {
		const issues: ValidationIssue[] = [];
		const settings = readWispSettings(
			{
				personality: {
					favorite: { project: "ghosttime", reason: "It haunts terminals. Relatable." },
					lore: ["Afraid of the close-tab button.", "  ", "x".repeat(300)],
				},
				appearance: { home: false },
			},
			issues,
		);
		expect(settings.personality.favorite).toEqual({
			project: "ghosttime",
			reason: "It haunts terminals. Relatable.",
		});
		expect(settings.personality.lore).toEqual(["Afraid of the close-tab button.", "x".repeat(200)]);
		expect(settings.appearance.home).toBe(false);
		expect(issues.map((issue) => issue.path)).toEqual(["wisp.personality.lore[2]"]);
		// The home perch is on unless switched off, and reaches the browser.
		expect(DEFAULT_WISP_SETTINGS.appearance.home).toBe(true);
		expect(clientWispSettings(readWispSettings({})).appearance.home).toBe(true);

		const bad: ValidationIssue[] = [];
		const odd = readWispSettings({ personality: { favorite: { project: "Not A Slug" } } }, bad);
		expect(odd.personality.favorite.project).toBe("");
		expect(bad.map((issue) => issue.path)).toEqual(["wisp.personality.favorite.project"]);
	});

	it("hides Wisp on a path and everything under it", () => {
		expect(isHiddenOn("/resume", ["/resume"])).toBe(true);
		expect(isHiddenOn("/resume/print", ["/resume/"])).toBe(true);
		expect(isHiddenOn("/resumes", ["/resume"])).toBe(false);
		expect(isHiddenOn("/", ["/"])).toBe(true);
		expect(isHiddenOn("/work", ["/"])).toBe(false);
		expect(isHiddenOn("/work", [])).toBe(false);
	});

	it("offers exactly the site's accents as colors", () => {
		expect(WISP_COLORS.slice(1)).toEqual([...ACCENTS]);
		expect(WISP_COLORS.slice(1)).toEqual(accentOptions.map(({ id }) => id));
	});
});
