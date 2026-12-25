import { afterEach, beforeEach, describe, expect, it, vi } from "bun:test";
import {
	FRAME_EVENT,
	FRAME_SPEECH,
	encodeFrameHeader,
	type WispAction,
	type WispEvent,
} from "../../lib/wisp/protocol";
import { MOMENTS, WISP_LINES } from "../../lib/wisp/persona";
import { DEFAULT_WISP_CLIENT_SETTINGS, type WispClientSettings } from "../../lib/wisp/settings";
import { installWebAudio } from "../../test-support/web-audio";
import { WispSession, type SessionHooks } from "./session";

const hide: WispAction = { kind: "hide" };

function serve(
	events: WispEvent[],
	{ open = false, speech = [] as number[], after = [] as WispEvent[] } = {},
) {
	const encoder = new TextEncoder();
	const frames = events.flatMap((event) => {
		const payload = encoder.encode(JSON.stringify(event));
		return [encodeFrameHeader(FRAME_EVENT, payload.length), payload];
	});
	for (const index of speech) {
		const payload = new Uint8Array(1 + 24_000);
		payload[0] = index;
		frames.push(encodeFrameHeader(FRAME_SPEECH, payload.length), payload);
	}
	for (const event of after) {
		const payload = encoder.encode(JSON.stringify(event));
		frames.push(encodeFrameHeader(FRAME_EVENT, payload.length), payload);
	}
	vi.stubGlobal("fetch", async (url: string, init?: RequestInit) => {
		if (url === "/api/wisp/pass") {
			return init?.method === "POST"
				? Response.json({ pass: "pass", expiresIn: 600 })
				: Response.json({ challenge: "", bits: 0 });
		}
		const body = new ReadableStream<Uint8Array>({
			start(controller) {
				for (const frame of frames) controller.enqueue(frame);
				if (!open) controller.close();
				init?.signal?.addEventListener("abort", () => controller.error(new Error("aborted")));
			},
		});
		return new Response(body);
	});
}

function browserVoice() {
	const said: string[] = [];
	class Utterance {
		text: string;
		voice: unknown = null;
		lang = "";
		pitch = 1;
		rate = 1;
		volume = 1;
		onstart: (() => void) | null = null;
		onend: (() => void) | null = null;
		onerror: (() => void) | null = null;
		onboundary: unknown = null;
		constructor(text: string) {
			this.text = text;
		}
	}
	const synth = {
		speak(utterance: Utterance) {
			if (!utterance.text.trim()) return;
			said.push(utterance.text);
			queueMicrotask(() => {
				utterance.onstart?.();
				queueMicrotask(() => utterance.onend?.());
			});
		},
		cancel() {},
		getVoices: () => [],
		addEventListener() {},
	};
	vi.stubGlobal("SpeechSynthesisUtterance", Utterance);
	vi.stubGlobal("speechSynthesis", synth);
	return { said, synth };
}

function startSession(
	hooks: Partial<SessionHooks> = {},
	settings: Partial<WispClientSettings> = {},
) {
	const handed: { actions: WispAction[]; replying: boolean }[] = [];
	const session = new WispSession({
		context: () => ({ path: "/" }),
		onActions: (actions) => handed.push({ actions, replying: session.replying }),
		...hooks,
	});
	const defaults = DEFAULT_WISP_CLIENT_SETTINGS;
	session.configure({
		...defaults,
		sounds: { ...defaults.sounds, enabled: false },
		voice: { ...defaults.voice, local: "off" },
		...settings,
	});
	return { session, handed };
}

async function until(done: () => boolean, ms = 1000) {
	const end = performance.now() + ms;
	while (!done()) {
		if (performance.now() > end) throw new Error("timed out");
		await new Promise((resolve) => setTimeout(resolve, 5));
	}
}

const say = (index: number, text: string, extra: Partial<WispEvent> = {}): WispEvent =>
	({
		type: "say",
		index,
		text,
		mood: "happy",
		actions: [],
		voice: "device",
		...extra,
	}) as WispEvent;

beforeEach(() => {
	vi.spyOn(console, "info").mockImplementation(() => {});
});

afterEach(() => {
	vi.unstubAllGlobals();
	vi.restoreAllMocks();
});

it("runs a typed command on the device, before any pass or model turn", async () => {
	vi.stubGlobal("window", {});
	const fetch = vi.fn();
	vi.stubGlobal("fetch", fetch);
	const onCommand = vi.fn();
	const { session } = startSession({ onCommand });
	session.showTyping();
	await session.ask("dark mode");
	expect(onCommand).toHaveBeenCalledWith({ action: { kind: "theme", mode: "dark" } });
	expect(fetch).not.toHaveBeenCalled();
	session.dispose();
});

describe("WispSession as someone else", () => {
	const persona: SessionHooks["persona"] = {
		lines: { ...WISP_LINES, consent: "Tap again if that's fine." },
		answer: (question) => [{ text: `You asked ${question}`, mood: "happy", actions: [hide] }],
	};

	it("answers in its own words when the server cannot be reached", async () => {
		vi.stubGlobal("window", {});
		vi.stubGlobal("fetch", async () => {
			throw new Error("offline");
		});
		const { session, handed } = startSession({ persona });
		await session.ask("who are you?");
		await until(() => session.getSnapshot().caption !== "");
		expect(session.getSnapshot().caption).toBe("You asked who are you?");
		expect(handed[0]?.actions).toEqual([hide]);
		session.dispose();
	});

	it("asks no model when a filmed answer is played instead", async () => {
		vi.stubGlobal("window", {});
		const fetched = vi.fn(async () => new Response());
		vi.stubGlobal("fetch", fetched);
		const filmed = vi.fn(() => "I'm a lead engineer.");
		const { session } = startSession({ persona: { ...persona, filmed } });
		await session.ask("what do you do?");
		expect(filmed).toHaveBeenCalledWith("what do you do?");
		expect(fetched).not.toHaveBeenCalled();
		expect(session.getSnapshot()).toMatchObject({ phase: "idle", caption: "" });
		session.dispose();
	});

	it("speaks first, shows what it mentions, and remembers saying it", async () => {
		vi.stubGlobal("window", {});
		const { session, handed } = startSession({ persona });
		void session.tell("Hello there.", "happy", [hide]);
		expect(session.getSnapshot()).toMatchObject({ phase: "speaking", caption: "Hello there." });
		expect(handed[0]?.actions).toEqual([hide]);
		expect(session.interrupt()).toBe(true);
		expect(session.getSnapshot().phase).toBe("idle");
		session.dispose();
	});
});

describe("WispSession goodbyes", () => {
	it("hands out a cue after the last sentence only once the answer is over", async () => {
		const { said, synth } = browserVoice();
		vi.stubGlobal("window", { speechSynthesis: synth });
		serve([
			say(0, "Bye for now!"),
			{ type: "act", after: 0, actions: [hide] },
			{ type: "done", sentences: 1 },
		]);
		const { session, handed } = startSession();
		await session.ask("bye", { voice: true });
		await until(() => session.answers === 1);
		expect(said).toEqual(["Bye for now!"]);
		expect(handed).toEqual([{ actions: [hide], replying: false }]);
		session.dispose();
	});

	it("hands out a cue in a sentence while it is being said", async () => {
		const { synth } = browserVoice();
		vi.stubGlobal("window", { speechSynthesis: synth });
		serve([say(0, "Okay, I'll hide.", { actions: [hide] }), { type: "done", sentences: 1 }]);
		const { session, handed } = startSession();
		await session.ask("hide", { voice: true });
		await until(() => session.answers === 1);
		expect(handed).toEqual([{ actions: [hide], replying: true }]);
		expect(session.replying).toBe(false);
		session.dispose();
	});
});

describe("WispSession voices", () => {
	it("has the browser's voice read the words as the other voices do", async () => {
		const { said, synth } = browserVoice();
		vi.stubGlobal("window", { speechSynthesis: synth });
		serve([say(0, "I build with Next.js & PostgreSQL."), { type: "done", sentences: 1 }]);
		const { session } = startSession();
		await session.ask("what do you use?", { voice: true });
		await until(() => session.answers === 1);
		expect(said).toEqual(["I build with Next J S and Postgres."]);
		session.dispose();
	});

	it("shows the rest when the audio clock stops and stays stopped, never switching voices", async () => {
		const { said, synth } = browserVoice();
		const web = installWebAudio({ speechSynthesis: synth });
		serve(
			[
				say(0, "Here's the first thing.", { voice: "studio" }),
				say(1, "And the second.", { voice: "studio" }),
				{ type: "done", sentences: 2 },
			],
			{ open: true, speech: [0] },
		);
		const { session } = startSession();
		const engines: unknown[] = [];
		session.subscribe(() => engines.push(session.getSnapshot().engine));
		await session.ask("tell me two things", { voice: true });
		web.context.become("interrupted");
		await until(() => session.diagnostics.recent.length > 0);
		expect(session.diagnostics.recent).toEqual(["studio"]);
		expect(said).toEqual([]);
		await until(() => session.answers === 1, 9000);
		expect(said).toEqual([]);
		expect(engines.filter(Boolean)).toEqual(["studio", "captions", "captions"]);
		web.context.become("running");
		await session.ask("and a third?", { voice: true });
		await until(() => session.getSnapshot().engine !== null);
		expect(session.getSnapshot().engine).toBe("studio");
		session.dispose();
	});
});

describe("WispSession one voice", () => {
	it("shows a sentence whose audio never came rather than switch voices mid-reply", async () => {
		const { said, synth } = browserVoice();
		const web = installWebAudio({ speechSynthesis: synth });
		serve(
			[
				say(0, "Here's the first thing.", { voice: "studio" }),
				say(1, "And the second.", { voice: "studio" }),
				{ type: "done", sentences: 2 },
			],
			{ speech: [0] },
		);
		const { session } = startSession();
		const engines: unknown[] = [];
		session.subscribe(() => engines.push(session.getSnapshot().engine));
		await session.ask("tell me two things", { voice: true });
		const clock = setInterval(() => web.context.advance(0.1), 10);
		await until(() => session.answers === 1, 3000).finally(() => clearInterval(clock));
		expect(said).toEqual([]);
		expect([...new Set(engines.filter(Boolean))]).toEqual(["studio", "captions"]);
		session.dispose();
	});
});

describe("WispSession order", () => {
	it("keeps a sentence whose audio never came in its place, before the ones after it", async () => {
		const { synth } = browserVoice();
		const web = installWebAudio({ speechSynthesis: synth });
		serve(
			[
				say(0, "One.", { voice: "studio" }),
				say(1, "Two.", { voice: "studio" }),
				say(2, "Three.", { voice: "studio" }),
				{ type: "done", sentences: 3 },
			],
			{ speech: [0, 2] },
		);
		const { session } = startSession();
		const shown: string[] = [];
		session.subscribe(() => {
			const { caption } = session.getSnapshot();
			if (caption && shown.at(-1) !== caption) shown.push(caption);
		});
		await session.ask("count to three", { voice: true });
		const clock = setInterval(() => web.context.advance(0.1), 10);
		await until(() => session.answers === 1, 3000).finally(() => clearInterval(clock));
		expect(shown.filter((line) => /^(One|Two|Three)\.$/.test(line))).toEqual([
			"One.",
			"Two.",
			"Three.",
		]);
		session.dispose();
	});
});

describe("WispSession empty audio", () => {
	it("shows a sentence whose speech ended well but brought no sound", async () => {
		const { synth } = browserVoice();
		const web = installWebAudio({ speechSynthesis: synth });
		serve(
			[
				say(0, "One.", { voice: "studio" }),
				say(1, "Two.", { voice: "studio" }),
				{ type: "done", sentences: 2 },
			],
			{
				open: true,
				speech: [0],
				after: [
					{ type: "spoken", index: 0, ok: true },
					{ type: "spoken", index: 1, ok: true },
				],
			},
		);
		const { session } = startSession();
		const shown: string[] = [];
		session.subscribe(() => {
			const { caption } = session.getSnapshot();
			if (caption && shown.at(-1) !== caption) shown.push(caption);
		});
		await session.ask("count to two", { voice: true });
		const clock = setInterval(() => web.context.advance(0.1), 10);
		await until(() => shown.includes("Two."), 3000).finally(() => clearInterval(clock));
		expect(shown.filter((line) => /^(One|Two)\.$/.test(line))).toEqual(["One.", "Two."]);
		session.dispose();
	});
});

describe("WispSession audio cut short", () => {
	it("shows the words of a sentence whose studio audio broke off part-way", async () => {
		const { synth } = browserVoice();
		const web = installWebAudio({ speechSynthesis: synth });
		serve([say(0, "One and a half.", { voice: "studio" }), { type: "done", sentences: 1 }], {
			open: true,
			speech: [0],
			after: [{ type: "spoken", index: 0, ok: false }],
		});
		const { session } = startSession();
		const engines: (string | null)[] = [];
		session.subscribe(() => {
			const { caption, engine } = session.getSnapshot();
			if (caption === "One and a half.") engines.push(engine);
		});
		await session.ask("count", { voice: true });
		const clock = setInterval(() => web.context.advance(0.1), 10);
		await until(() => engines.includes("captions"), 3000).finally(() => clearInterval(clock));
		expect(engines).not.toContain("device");
		session.dispose();
	});
});

describe("WispSession empty first sentence", () => {
	it("shows an empty first sentence before the one queued after it plays", async () => {
		const { synth } = browserVoice();
		const web = installWebAudio({ speechSynthesis: synth });
		serve(
			[
				say(0, "One.", { voice: "studio" }),
				say(1, "Two.", { voice: "studio" }),
				{ type: "done", sentences: 2 },
			],
			{
				open: true,
				speech: [1],
				after: [
					{ type: "spoken", index: 0, ok: true },
					{ type: "spoken", index: 1, ok: true },
				],
			},
		);
		const { session } = startSession();
		const shown: string[] = [];
		session.subscribe(() => {
			const { caption } = session.getSnapshot();
			if (caption && shown.at(-1) !== caption) shown.push(caption);
		});
		await session.ask("count to two", { voice: true });
		const clock = setInterval(() => web.context.advance(0.1), 10);
		await until(() => shown.includes("Two."), 3000).finally(() => clearInterval(clock));
		expect(shown.filter((line) => /^(One|Two)\.$/.test(line))).toEqual(["One.", "Two."]);
		session.dispose();
	});
});

describe("WispSession hello and the conversation's voice", () => {
	it("lets the first real answer choose the voice, not the hello the browser read", async () => {
		const { said, synth } = browserVoice();
		const web = installWebAudio({ speechSynthesis: synth, isSecureContext: true });
		serve([say(0, "Here's the answer.", { voice: "studio" }), { type: "done", sentences: 1 }], {
			speech: [0],
		});
		const turns: { local?: boolean }[] = [];
		const served = globalThis.fetch;
		vi.stubGlobal("fetch", (url: string, init?: RequestInit) => {
			if (url !== "/api/wisp/pass" && typeof init?.body === "string")
				turns.push(JSON.parse(init.body));
			return served(url, init);
		});
		const hello = "Hi! I'm listening.";
		const { session } = startSession({ hello: () => hello });
		await session.talk();
		await until(() => said.includes(hello));
		session.stopListening();
		const engines: unknown[] = [];
		session.subscribe(() => engines.push(session.getSnapshot().engine));
		await session.ask("what do you do?", { voice: true });
		const clock = setInterval(() => web.context.advance(0.1), 10);
		await until(() => session.answers === 1, 3000).finally(() => clearInterval(clock));
		expect(turns.at(-1)?.local).toBe(false);
		expect(engines.filter(Boolean)).toContain("studio");
		expect(said).toEqual([hello]);
		session.dispose();
	});
});

describe("WispSession microphone", () => {
	const refusal = () => Promise.reject(new DOMException("denied", "NotAllowedError"));
	const brokenWorklet = () => Promise.reject(new Error("404"));

	it("asks in the creature's voice before opening the microphone", async () => {
		const web = installWebAudio({ isSecureContext: true });
		serve([]);
		const chirps: string[] = [];
		const { session } = startSession({
			consented: () => false,
			onChirp: (kind) => chirps.push(kind),
		});
		await session.talk();
		expect(web.requests).toBe(0);
		expect(session.getSnapshot()).toMatchObject({ phase: "idle", consent: true, typing: true });
		expect(session.getSnapshot().caption).toContain("speech service");
		expect(chirps).toEqual([]);
		session.dispose();
	});

	it("uses an available browser voice for consent without opening the microphone", async () => {
		const { said, synth } = browserVoice();
		const web = installWebAudio({ isSecureContext: true, speechSynthesis: synth });
		serve([]);
		const { session } = startSession({ consented: () => false });
		await session.talk();
		await until(() => said.length > 0);
		expect(web.requests).toBe(0);
		expect(said[0]).toContain("Tap me again");
		session.dispose();
	});

	it("explains a refused microphone and offers typing for the rest of the visit", async () => {
		const web = installWebAudio({ isSecureContext: true });
		web.open = refusal;
		serve([]);
		const { session } = startSession();
		await session.talk();
		expect(session.getSnapshot()).toMatchObject({
			phase: "idle",
			caption: MOMENTS.micDenied,
			typing: true,
			canUseMic: false,
		});
		session.dispose();
	});

	it("lets the microphone go when its own capture can't start, and is worth another tap", async () => {
		const web = installWebAudio({ isSecureContext: true });
		serve([]);
		const { session } = startSession();
		const talking = session.talk();
		web.context.worklet = brokenWorklet;
		await talking;
		expect(web.track.stopped).toBe(true);
		expect(session.getSnapshot()).toMatchObject({
			phase: "idle",
			caption: MOMENTS.offline,
			canUseMic: true,
		});
		session.dispose();
	});

	it("stays closed when the visitor closes it while the browser is still asking", async () => {
		const web = installWebAudio({ isSecureContext: true });
		const open = web.open;
		let answer!: (allowed: boolean) => void;
		web.open = () =>
			new Promise((resolve, reject) => {
				answer = (allowed) =>
					allowed ? resolve(open()) : reject(new DOMException("", "NotAllowedError"));
			});
		serve([]);
		const { session } = startSession();

		let talking = session.talk();
		await until(() => web.requests === 1);
		session.close();
		answer(false);
		await talking;
		expect(session.getSnapshot()).toMatchObject({ phase: "closed", caption: "", canUseMic: false });

		session.setMicPermission("prompt");
		talking = session.talk();
		web.context.worklet = brokenWorklet;
		await until(() => web.requests === 2);
		session.close();
		answer(true);
		await talking;
		expect(web.track.stopped).toBe(true);
		expect(session.getSnapshot()).toMatchObject({ phase: "closed", caption: "", canUseMic: true });
		session.dispose();
	});
});

describe("WispSession hello", () => {
	const line = "Hi, I'm Wisp. What would you like to know?";

	it("says the visitor's own hello as its ears first open, and only then", async () => {
		installWebAudio({ isSecureContext: true });
		serve([]);
		const hello = vi.fn(() => line);
		const { session } = startSession({ hello });
		await session.talk();
		expect(session.getSnapshot()).toMatchObject({
			phase: "listening",
			heardBy: "server",
			caption: line,
		});

		session.stopListening();
		await session.talk();
		expect(session.getSnapshot().phase).toBe("listening");
		expect(session.getSnapshot().caption).not.toBe(line);
		expect(hello).toHaveBeenCalledTimes(1);
		session.dispose();
	});

	it("says the visitor's own hello while the browser's speech service listens, noting it", async () => {
		class Recognition {
			lang = "";
			start() {}
			stop() {}
			abort() {}
		}
		installWebAudio({ isSecureContext: true, SpeechRecognition: Recognition });
		Object.assign(document, { documentElement: { lang: "en" } });
		serve([]);
		const hello = vi.fn(() => line);
		const defaults = DEFAULT_WISP_CLIENT_SETTINGS;
		const { session } = startSession(
			{ hello },
			{ resting: true, features: { ...defaults.features, deviceEars: false } },
		);
		await session.talk();
		expect(session.getSnapshot()).toMatchObject({ heardBy: "browser", caption: line, hello: line });
		expect(hello).toHaveBeenCalledTimes(1);
		session.dispose();
	});
});

describe("WispSession reply that breaks off", () => {
	it("ends where the server broke off, with no apology over what was said", async () => {
		const { said, synth } = browserVoice();
		vi.stubGlobal("window", { speechSynthesis: synth });
		serve([
			say(0, "Sohel builds careful software."),
			say(1, "He leads engineering at Kuno."),
			{ type: "error", code: "unavailable" },
		]);
		const { session } = startSession();
		await session.ask("Who is Sohel?", { voice: true });
		await until(() => session.answers === 1);
		await until(() => !session.replying);
		expect(said).toEqual(["Sohel builds careful software.", "He leads engineering at Kuno."]);
		session.dispose();
	});
});

describe("WispSession device brain", () => {
	const brief = {
		system: "You are Wisp.",
		messages: [{ role: "user" as const, content: "Who is Sohel?" }],
	};
	const open: WispAction = { kind: "navigate", href: "/story" };
	const notes: WispEvent[] = [
		{ type: "notes", reason: "unavailable", brief },
		say(0, "From my notes: he builds things.", { actions: [open] }),
		{ type: "done", sentences: 1 },
	];

	function builtInModel(deltas: string[] | Error) {
		const prompts: unknown[] = [];
		const created: unknown[] = [];
		const session = {
			contextWindow: 9_000,
			contextUsage: 1_000,
			measureContextUsage: async () => 100,
			destroy() {},
			clone: async () => session,
			promptStreaming(input: unknown) {
				prompts.push(input);
				if (deltas instanceof Error) throw deltas;
				return new ReadableStream<string>({
					start(controller) {
						for (const delta of deltas) controller.enqueue(delta);
						controller.close();
					},
				});
			},
		};
		vi.stubGlobal("LanguageModel", {
			availability: async () => "available",
			create: async (options: unknown) => (created.push(options), session),
		});
		return { prompts, created };
	}

	async function ready(session: WispSession) {
		session.prepare();
		await new Promise((resolve) => setTimeout(resolve, 30));
	}

	it("answers with the device's own model when no server brain could, keeping the notes' actions", async () => {
		const { said, synth } = browserVoice();
		vi.stubGlobal("window", { speechSynthesis: synth });
		const model = builtInModel([
			"{happy} Sohel builds ",
			"careful software. ",
			"Wisp: Ask me more!",
		]);
		serve(notes);
		const sent: unknown[] = [];
		const served = globalThis.fetch;
		vi.stubGlobal("fetch", async (url: string, init?: RequestInit) => {
			if (url !== "/api/wisp/pass") sent.push(JSON.parse(String(init?.body)));
			return served(url, init);
		});
		const { session, handed } = startSession();
		await ready(session);
		await session.ask("Who is Sohel?", { voice: true });
		await until(() => session.answers === 1);
		expect(sent[0]).toMatchObject({ thinks: true });
		expect(said).toEqual(["Sohel builds careful software.", "Ask me more!"]);
		expect(handed.flatMap((h) => h.actions)).toEqual([open]);
		expect(model.created[0]).toMatchObject({
			initialPrompts: [{ role: "system", content: "You are Wisp." }],
		});
		expect(model.prompts[0]).toEqual(brief.messages);
		session.dispose();
	});

	it("says the notes when the device's model can't answer", async () => {
		const { said, synth } = browserVoice();
		vi.stubGlobal("window", { speechSynthesis: synth });
		builtInModel(new Error("model crashed"));
		serve(notes);
		const { session } = startSession();
		await ready(session);
		await session.ask("Who is Sohel?", { voice: true });
		await until(() => session.answers === 1);
		expect(said).toEqual(["From my notes: he builds things."]);
		session.dispose();
	});

	it("never uses a model that would have to download first, or one the CMS turned off", async () => {
		const { said, synth } = browserVoice();
		vi.stubGlobal("window", { speechSynthesis: synth });
		const model = builtInModel(["Never said."]);
		vi.stubGlobal("LanguageModel", {
			availability: async () => "downloadable",
			create: async () => {
				throw new Error("would download");
			},
		});
		serve(notes);
		const { session } = startSession();
		await ready(session);
		await session.ask("Who is Sohel?", { voice: true });
		await until(() => session.answers === 1);
		expect(said).toEqual(["From my notes: he builds things."]);
		session.dispose();

		builtInModel(["Never said either."]);
		const off = startSession(
			{},
			{
				features: { ...DEFAULT_WISP_CLIENT_SETTINGS.features, deviceBrain: false },
			},
		);
		await ready(off.session);
		said.length = 0;
		await off.session.ask("Who is Sohel?", { voice: true });
		await until(() => off.session.answers === 1);
		expect(said).toEqual(["From my notes: he builds things."]);
		expect(model.prompts).toHaveLength(0);
		off.session.dispose();
	});

	it("lets go of a model that is too slow to get ready, and frees what arrives late", async () => {
		let release: (session: unknown) => void = () => {};
		let destroyed = 0;
		const late = { destroy: () => destroyed++ };
		vi.stubGlobal("LanguageModel", {
			availability: async () => "available",
			create: () => new Promise((resolve) => (release = resolve)),
		});
		const { DeviceBrain } = await import("./device-brain");
		const brain = (await DeviceBrain.find())!;
		const answer = brain.answer(brief, AbortSignal.timeout(20)).next();
		await expect(answer).rejects.toBeDefined();
		release(late);
		await new Promise((resolve) => setTimeout(resolve, 0));
		expect(destroyed).toBeGreaterThan(0);
		brain.dispose();
		await expect(brain.answer(brief, new AbortController().signal).next()).rejects.toThrow(
			"disposed",
		);

		let freed = 0;
		const stuck = {
			contextWindow: 9_000,
			contextUsage: 1_000,
			measureContextUsage: () => new Promise<number>(() => {}),
			clone: async () => stuck,
			destroy: () => freed++,
		};
		vi.stubGlobal("LanguageModel", {
			availability: async () => "available",
			create: async () => stuck,
		});
		const slow = (await DeviceBrain.find())!;
		await expect(slow.answer(brief, AbortSignal.timeout(20)).next()).rejects.toBeDefined();
		expect(freed).toBeGreaterThan(0);
	});
});
