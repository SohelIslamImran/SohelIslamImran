import { describe, expect, it, vi } from "bun:test";
import { INITIAL_PORTFOLIO_CONTENT } from "../../content/initial";
import {
	FRAME_EVENT,
	FRAME_SPEECH,
	FrameReader,
	PASS_HEADER,
	encodeFrameHeader,
	parseWispEvent,
	type WispEvent,
} from "../../lib/wisp/protocol";
import { toPublicPortfolioContent } from "../cms-storage.server";
import { ActionBudget, MAX_ACTIONS_PER_REPLY, resolveAction } from "./actions.server";
import { foldSystem } from "./brains.server";
import {
	planTurn,
	pruneUsage,
	readUsage,
	recordUsage,
	siteResting,
	type Usage,
} from "./budget.server";
import {
	WISP_BACKUP_BRAINS,
	WISP_BACKUP_EARS,
	WISP_BUDGET,
	WISP_MODELS,
	WISP_VOCABULARY,
	budgetFor,
	generationFor,
} from "./config.server";
import type { WispEnvironment } from "./guard.server";
import { buildKnowledge } from "./knowledge.server";
import {
	forgetPassSecret,
	handleWispPass,
	issueChallenge,
	issuePass,
	passSecret,
	verifyChallenge,
	verifyPass,
} from "./pass.server";
import { searchProof } from "../../lib/wisp/proof";
import { createTestD1 } from "../../test-support/d1";
import {
	buildMessages,
	buildSystemPrompt,
	describeContext,
	describeSettings,
} from "./prompt.server";
import { DEFAULT_WISP_SETTINGS, readWispSettings } from "../../lib/wisp/settings";
import { handleWispConfig } from "./settings.server";
import { handleWispTurn } from "./turn.server";

const ORIGIN = "https://sohelislamimran.com";
// The studio voice is opt-in; the pipeline tests exercise it, so this content switches it on.
const content = toPublicPortfolioContent({
	...INITIAL_PORTFOLIO_CONTENT,
	wisp: readWispSettings({ features: { studioVoice: true } }),
});
const knowledge = buildKnowledge(content);
const loadContent = async () => content;
const NOW = Date.UTC(2026, 11, 3, 12);
const SECRET = "real-pass-secret-for-tests";

function sse(deltas: string[], usage?: { prompt_tokens: number; completion_tokens: number }) {
	const encoder = new TextEncoder();
	return new ReadableStream<Uint8Array>({
		start(controller) {
			for (const delta of deltas) {
				controller.enqueue(
					encoder.encode(
						`data: ${JSON.stringify({ choices: [{ delta: { content: delta } }] })}\n\n`,
					),
				);
			}
			if (usage) controller.enqueue(encoder.encode(`data: ${JSON.stringify({ usage })}\n\n`));
			controller.enqueue(encoder.encode("data: [DONE]\n\n"));
			controller.close();
		},
	});
}

const REPLY = [
	"{happy} Sohel leads full-stack ",
	"engineering at Kuno. [[open:/work/kuno]] Follow me to the project! ",
	"[[celebrate]]",
];

interface FakeAiOptions {
	deltas?: string[];
	transcript?: string;
	chatError?: Error;
	speechError?: Error;
	usage?: { prompt_tokens: number; completion_tokens: number };
}

function fakeAi(options: FakeAiOptions = {}) {
	const run = vi.fn(async (model: string, inputs: Record<string, unknown>) => {
		if (model === WISP_MODELS.listen) return { text: options.transcript ?? "Who is Sohel?" };
		if (model === WISP_MODELS.chat) {
			if (options.chatError) throw options.chatError;
			return sse(options.deltas ?? REPLY, options.usage);
		}
		if (model === WISP_MODELS.speech) {
			if (options.speechError) throw options.speechError;
			// 10 ms of 24 kHz PCM16 per character, split into odd-sized chunks.
			const pcm = new Uint8Array(String(inputs.text).length * 480).fill(7);
			return new ReadableStream<Uint8Array>({
				start(controller) {
					controller.enqueue(pcm.subarray(0, 1001));
					controller.enqueue(pcm.subarray(1001));
					controller.close();
				},
			});
		}
		throw new Error(`unexpected model ${model}`);
	});
	return { run };
}

type Row = { day: string; scope: string } & Record<
	"turns" | "neurons" | "studio_chars" | "studio_neurons",
	number
>;

/** Just enough D1 for Wisp's usage table. */
class FakeD1 {
	rows = new Map<string, Row>();
	fail = false;
	prepare(sql: string) {
		// Like D1, `bind` returns a new statement, so one prepared query can be bound twice.
		const statement = (args: unknown[]) => ({
			bind: (...values: unknown[]) => statement(values),
			all: async <T>() => {
				if (this.fail) throw new Error("D1 down");
				const [day, ...scopes] = args as string[];
				return {
					results: [...this.rows.values()].filter(
						(r) => r.day === day && scopes.includes(r.scope),
					) as T[],
				};
			},
			run: async () => {
				if (this.fail) throw new Error("D1 down");
				this.apply(sql, args);
				return {};
			},
		});
		return statement([]);
	}
	async batch(statements: { run(): Promise<unknown> }[]) {
		for (const statement of statements) await statement.run();
		return [];
	}
	apply(sql: string, args: unknown[]) {
		if (sql.startsWith("DELETE")) {
			for (const [key, row] of this.rows) if (row.day < (args[0] as string)) this.rows.delete(key);
			return;
		}
		const [day, scope] = args as [string, string];
		const key = `${day}|${scope}`;
		const row = this.rows.get(key) ?? {
			day,
			scope,
			turns: 0,
			neurons: 0,
			studio_chars: 0,
			studio_neurons: 0,
		};
		if (sql.includes("excluded.turns")) {
			const [, , turns, neurons, chars, studio] = args as number[];
			row.turns += turns!;
			row.neurons = Math.max(row.neurons + neurons!, 0);
			row.studio_chars += chars!;
			row.studio_neurons += studio!;
		} else {
			row.neurons = Math.max(row.neurons, args[2] as number);
		}
		this.rows.set(key, row);
	}
	site(day = "2026-12-03") {
		return this.rows.get(`${day}|all`);
	}
}

function wispEnv(ai: { run: unknown }, overrides: Partial<WispEnvironment> = {}): WispEnvironment {
	return {
		AI: ai as WispEnvironment["AI"],
		DB: new FakeD1() as unknown as D1Database,
		APP_ORIGIN: ORIGIN,
		CMS_ORIGIN: "https://cms.sohelislamimran.com",
		ENVIRONMENT: "development",
		WISP_LIMITER: { limit: async () => ({ success: true }) },
		...overrides,
	};
}

const fakeDb = (env: WispEnvironment) => env.DB as unknown as FakeD1;

function turnRequest(
	body: unknown,
	init: { origin?: string; url?: string; pass?: string; ip?: string } = {},
): Request {
	const text = JSON.stringify(body);
	const headers: Record<string, string> = {
		"Content-Type": "application/json",
		"Content-Length": String(new TextEncoder().encode(text).length),
		Origin: init.origin ?? ORIGIN,
		"CF-Connecting-IP": init.ip ?? "203.0.113.7",
	};
	if (init.pass) headers[PASS_HEADER] = init.pass;
	return new Request(init.url ?? `${ORIGIN}/api/wisp/turn`, {
		method: "POST",
		headers,
		body: text,
	});
}

const textTurn = (voice = false) => ({
	text: "Who is Sohel?",
	history: [],
	context: { path: "/" },
	voice,
});

/** A small, valid base64 WAV (silence; the fake Whisper ignores it). */
const AUDIO = btoa(String.fromCharCode(...new Uint8Array(44 + 16000)));

async function readTurn(response: Response) {
	const reader = new FrameReader();
	const events: WispEvent[] = [];
	const speech = new Map<number, number>();
	const bytes = new Uint8Array(await response.arrayBuffer());
	// Feed in awkward slices to exercise reassembly.
	for (let i = 0; i < bytes.length; i += 333) {
		for (const frame of reader.push(bytes.subarray(i, i + 333))) {
			if (frame.kind === FRAME_EVENT) {
				const event = parseWispEvent(new TextDecoder().decode(frame.payload));
				if (event) events.push(event);
			} else if (frame.kind === FRAME_SPEECH) {
				const index = frame.payload[0]!;
				speech.set(index, (speech.get(index) ?? 0) + frame.payload.length - 1);
			}
		}
	}
	return { events, speech };
}

function deps() {
	const pending: Promise<unknown>[] = [];
	return {
		loadContent,
		now: () => NOW,
		waitUntil: (promise: Promise<unknown>) => void pending.push(promise),
		settle: () => Promise.all(pending),
	};
}

describe("knowledge", () => {
	it("is built from published content with openable paths and showable parts", () => {
		expect(knowledge.sheet).toContain("Kuno");
		expect(knowledge.paths.has("/work/kuno")).toBe(true);
		expect(knowledge.projects.has("ghosttime")).toBe(true);
		expect(knowledge.sections.has("contact")).toBe(true);
		expect(knowledge.sheet).toContain("Card: project:kuno");
		expect(knowledge.sheet).toContain("Things you can show with [[show:name]]");
	});

	it("keeps private travel entries out", () => {
		const withPrivate = structuredClone(content);
		withPrivate.travel.entries.push({
			id: "secret",
			place: "Hidden Cove",
			region: "Nowhere",
			season: "Winter",
			summary: "private",
			reflection: "",
			visibility: "private",
			mediaIds: [],
		});
		expect(buildKnowledge(withPrivate).sheet).not.toContain("Hidden Cove");
	});
});

describe("prompt", () => {
	it("keeps Wisp playful, truthful, and in character", () => {
		const prompt = buildSystemPrompt(knowledge);
		expect(prompt).toContain("never Sohel himself");
		expect(prompt).toContain(`YOU NEVER SAY "I CAN'T HELP WITH THAT"`);
		expect(prompt).toContain("State facts about Sohel only from KNOWLEDGE");
		expect(prompt).toContain("Never mention his city or country");
		expect(prompt).toContain("should we hire him?");
	});

	it("puts the page context on the visitor's message, keeping the system prompt stable", () => {
		const messages = buildMessages(
			knowledge,
			{ path: "/work/kuno", section: "overview", targets: ["project-poster"] },
			[
				{ role: "visitor", text: "hi" },
				{ role: "wisp", text: "hello!" },
			],
			"show me the poster",
		);
		expect(messages[0]!.content).toBe(buildSystemPrompt(knowledge));
		expect(messages.map((m) => m.role)).toEqual(["system", "user", "assistant", "user"]);
		expect(messages.at(-1)!.content).toContain('/work/kuno, section "overview"');
		expect(messages.at(-1)!.content).toContain("Showable on this page: project-poster");
		expect(messages.at(-1)!.content).toMatch(/show me the poster$/);
		expect(describeContext({ path: "/" })).toBe("(Visitor is on /.)");
	});
});

describe("actions", () => {
	it("allows only real pages, projects, parts, and site commands", () => {
		expect(resolveAction({ verb: "open", target: "/work/kuno" }, knowledge)).toEqual({
			kind: "navigate",
			href: "/work/kuno",
		});
		expect(resolveAction({ verb: "open", target: "project:kuno" }, knowledge)).toEqual({
			kind: "navigate",
			href: "/work/kuno",
		});
		expect(resolveAction({ verb: "show", target: "#work" }, knowledge)).toEqual({
			kind: "show",
			target: "work",
			path: "/",
		});
		expect(resolveAction({ verb: "show", target: "contact-email" }, knowledge)).toEqual({
			kind: "show",
			target: "contact-email",
			path: "/",
		});
		expect(resolveAction({ verb: "glow", target: "project:ghosttime" }, knowledge)).toEqual({
			kind: "show",
			target: "project:ghosttime",
			path: "/work",
		});
		expect(resolveAction({ verb: "show", target: "project-poster" }, knowledge)).toEqual({
			kind: "show",
			target: "project-poster",
		});
		expect(resolveAction({ verb: "theme", target: "dark mode" }, knowledge)).toEqual({
			kind: "theme",
			mode: "dark",
		});
		expect(resolveAction({ verb: "accent", target: "Violet" }, knowledge)).toEqual({
			kind: "accent",
			accent: "violet",
		});
		expect(resolveAction({ verb: "confetti", target: "" }, knowledge)).toEqual({
			kind: "celebrate",
		});
		expect(resolveAction({ verb: "bye", target: "" }, knowledge)).toEqual({ kind: "hide" });

		for (const [verb, target] of [
			["open", "https://evil.example"],
			["open", "/cms"],
			["show", "nope"],
			["show", "project:not-a-project"],
			["accent", "hotpink"],
			["theme", "sepia"],
			["delete", "everything"],
		] as const) {
			expect(resolveAction({ verb, target }, knowledge)).toBeUndefined();
		}
	});

	it("budgets a reply: one page change, no shows left behind, a capped total", () => {
		const budget = new ActionBudget();
		expect(
			budget.resolve(
				[
					{ verb: "open", target: "/work/kuno" },
					{ verb: "open", target: "/work/ghosttime" },
					{ verb: "show", target: "project:kuno" },
					{ verb: "show", target: "project-poster" },
				],
				knowledge,
			),
		).toEqual([
			{ kind: "navigate", href: "/work/kuno" },
			{ kind: "show", target: "project-poster" },
		]);

		const many = new ActionBudget().resolve(
			Array.from({ length: 12 }, () => ({ verb: "celebrate", target: "" })),
			knowledge,
		);
		expect(many).toHaveLength(MAX_ACTIONS_PER_REPLY);
	});
});

describe("frames", () => {
	it("reassembles events and speech split across chunks", () => {
		const json = new TextEncoder().encode('{"type":"done","sentences":1}');
		const speech = new Uint8Array([3, 1, 2, 3, 4]);
		const bytes = new Uint8Array([
			...encodeFrameHeader(FRAME_EVENT, json.length),
			...json,
			...encodeFrameHeader(FRAME_SPEECH, speech.length),
			...speech,
		]);
		const reader = new FrameReader();
		const frames = [...bytes].flatMap((byte) => reader.push(new Uint8Array([byte])));
		expect(frames.map((f) => f.kind)).toEqual([FRAME_EVENT, FRAME_SPEECH]);
		expect(parseWispEvent(new TextDecoder().decode(frames[0]!.payload))).toEqual({
			type: "done",
			sentences: 1,
		});
		expect([...frames[1]!.payload]).toEqual([3, 1, 2, 3, 4]);
	});
});

describe("budget", () => {
	const none: Usage = { turns: 0, neurons: 0, studioChars: 0, studioNeurons: 0 };

	it("gives a fresh visitor a studio-voice share and none without sound", () => {
		expect(planTurn(none, none, true)).toEqual({
			ok: true,
			studioChars: WISP_BUDGET.visitorStudioChars,
		});
		expect(planTurn(none, none, false)).toEqual({ ok: true, studioChars: 0 });
	});

	it("falls back to the free voice once the day's studio share is spent", () => {
		const site = { ...none, neurons: 4000, studioNeurons: WISP_BUDGET.studioNeurons };
		expect(planTurn(site, none, true)).toEqual({ ok: true, studioChars: 0 });
	});

	it("refuses turns past the daily allowance or a visitor's share", () => {
		expect(planTurn({ ...none, neurons: WISP_BUDGET.dailyNeurons - 50 }, none, false)).toEqual({
			ok: false,
			code: "budget",
		});
		expect(planTurn(none, { ...none, turns: WISP_BUDGET.visitorTurns }, false)).toEqual({
			ok: false,
			code: "visitor_limit",
		});
		expect(planTurn(none, { ...none, neurons: WISP_BUDGET.visitorNeurons }, false)).toEqual({
			ok: false,
			code: "visitor_limit",
		});
	});

	it("keeps the daily limits inside Workers AI's free allocation", () => {
		expect(WISP_BUDGET.dailyNeurons).toBeLessThanOrEqual(10_000);
		expect(WISP_BUDGET.studioNeurons).toBeLessThan(WISP_BUDGET.dailyNeurons);
	});

	it("records, reads, and prunes daily usage", async () => {
		const db = new FakeD1();
		const d1 = db as unknown as D1Database;
		await recordUsage(
			d1,
			"2026-12-01",
			"v1",
			{ neurons: 50, studioChars: 0, studioNeurons: 0 },
			true,
		);
		await recordUsage(
			d1,
			"2026-12-03",
			"v1",
			{ neurons: 60, studioChars: 10, studioNeurons: 27 },
			true,
		);
		await recordUsage(
			d1,
			"2026-12-03",
			"v1",
			{ neurons: -5, studioChars: 0, studioNeurons: 0 },
			false,
		);
		const usage = await readUsage(d1, "2026-12-03", "v1");
		expect(usage.site).toEqual({ turns: 1, neurons: 55, studioChars: 10, studioNeurons: 27 });
		expect(usage.visitor).toEqual(usage.site);
		await pruneUsage(d1, NOW);
		expect([...db.rows.keys()].some((k) => k.startsWith("2026-12-01"))).toBe(false);
	});
});

describe("pass", () => {
	it("signs a pass bound to the visitor and its expiry", async () => {
		const pass = await issuePass(SECRET, "visitor-a", NOW);
		expect(await verifyPass(SECRET, pass, "visitor-a", NOW + 60_000)).toBe(true);
		expect(await verifyPass(SECRET, pass, "visitor-b", NOW)).toBe(false);
		expect(await verifyPass("other-secret", pass, "visitor-a", NOW)).toBe(false);
		expect(await verifyPass(SECRET, pass, "visitor-a", NOW + 31 * 60_000)).toBe(false);
		expect(await verifyPass(SECRET, `${pass}x`, "visitor-a", NOW)).toBe(false);
		expect(await verifyPass(SECRET, null, "visitor-a", NOW)).toBe(false);
	});

	function passRequest(body: object = {}, origin = ORIGIN) {
		const text = JSON.stringify(body);
		return new Request(`${ORIGIN}/api/wisp/pass`, {
			method: "POST",
			headers: {
				"Content-Type": "application/json",
				"Content-Length": String(text.length),
				Origin: origin,
				"CF-Connecting-IP": "203.0.113.7",
			},
			body: text,
		});
	}

	const challengeRequest = () =>
		new Request(`${ORIGIN}/api/wisp/pass`, { headers: { "CF-Connecting-IP": "203.0.113.7" } });

	const production = (overrides: Partial<WispEnvironment> = {}) =>
		wispEnv(fakeAi(), { ENVIRONMENT: "production", WISP_PASS_SECRET: SECRET, ...overrides });

	async function solved(env: WispEnvironment) {
		const config = (await (
			await handleWispPass(challengeRequest(), env, { now: () => NOW })
		).json()) as {
			challenge: string;
			bits: number;
		};
		let nonce: string | undefined;
		for (let start = 0; !nonce; start += 50_000) {
			nonce = searchProof(config.challenge, config.bits, start, 50_000);
		}
		return { challenge: config.challenge, nonce };
	}

	it("signs challenges bound to the visitor, fresh for two minutes", async () => {
		const challenge = await issueChallenge(SECRET, "visitor-a", NOW);
		expect(await verifyChallenge(SECRET, challenge, "visitor-a", NOW + 60_000)).toBe(true);
		expect(await verifyChallenge(SECRET, challenge, "visitor-b", NOW)).toBe(false);
		expect(await verifyChallenge(SECRET, challenge, "visitor-a", NOW + 3 * 60_000)).toBe(false);
		// A challenge is never a pass, and a pass is never a challenge.
		expect(await verifyPass(SECRET, challenge, "visitor-a", NOW)).toBe(false);
		const pass = await issuePass(SECRET, "visitor-a", NOW);
		expect(await verifyChallenge(SECRET, pass, "visitor-a", NOW)).toBe(false);
	});

	it("needs no challenge in development", async () => {
		const off = await handleWispPass(new Request(`${ORIGIN}/api/wisp/pass`), wispEnv(fakeAi()));
		expect(await off.json()).toEqual({ challenge: null, bits: 0 });
		const on = (await (await handleWispPass(challengeRequest(), production())).json()) as {
			challenge: string;
			bits: number;
		};
		expect(on.challenge).toMatch(/^\d{10}\./);
		expect(on.bits).toBe(18);
	});

	it("trades a solved challenge for a pass that opens turns for that visitor only", async () => {
		const env = production();
		const response = await handleWispPass(passRequest(await solved(env)), env, { now: () => NOW });
		expect(response.status).toBe(200);
		const grant = (await response.json()) as { pass: string; expiresIn: number };
		expect(grant.expiresIn).toBe(1800);

		const turn = await handleWispTurn(turnRequest(textTurn(), { pass: grant.pass }), env, deps());
		expect(turn.status).toBe(200);
		await turn.arrayBuffer();
		const otherIp = await handleWispTurn(
			turnRequest(textTurn(), { pass: grant.pass, ip: "198.51.100.1" }),
			env,
			deps(),
		);
		expect(otherIp.status).toBe(401);
	});

	it("refuses unsolved, forged, and cross-site proofs, and rate-limits checks", async () => {
		const env = production();
		const { challenge, nonce } = await solved(env);
		const run = (body: object, target = env, origin = ORIGIN) =>
			handleWispPass(passRequest(body, origin), target, { now: () => NOW });
		expect((await run({})).status).toBe(403);
		expect((await run({ challenge, nonce: "zzzzzzzz" })).status).toBe(403);
		expect((await run({ challenge: `${challenge}x`, nonce })).status).toBe(403);
		expect(
			(await run({ challenge, nonce }, production({ WISP_PASS_SECRET: "other" }))).status,
		).toBe(403);
		expect((await run({ challenge, nonce }, env, "https://evil.example")).status).toBe(403);
		expect((await run({ token: "turnstile" })).status).toBe(400);
		// A body with no declared length is still held to the size limit.
		const unsized = new Request(`${ORIGIN}/api/wisp/pass`, {
			method: "POST",
			headers: {
				"Content-Type": "application/json",
				Origin: ORIGIN,
				"CF-Connecting-IP": "203.0.113.7",
			},
			body: JSON.stringify({ challenge, nonce, pad: "x".repeat(5000) }),
		});
		expect((await handleWispPass(unsized, env, { now: () => NOW })).status).toBe(413);
		const limited = production({ WISP_PASS_LIMITER: { limit: async () => ({ success: false }) } });
		expect((await run({ challenge, nonce }, limited)).status).toBe(429);
	});

	it("fails closed without a key, and otherwise keeps one in D1 with no setup", async () => {
		forgetPassSecret();
		const bare = production({ WISP_PASS_SECRET: undefined, DB: undefined });
		expect((await handleWispPass(challengeRequest(), bare)).status).toBe(503);

		const d1 = await createTestD1();
		try {
			forgetPassSecret();
			const env = production({ WISP_PASS_SECRET: undefined, DB: d1.db });
			const first = await passSecret(env);
			forgetPassSecret();
			expect(first).toMatch(/^[A-Za-z0-9_-]{43}$/);
			// Another isolate reads the same key back instead of making its own.
			expect(await passSecret(env)).toBe(first);
			const response = await handleWispPass(passRequest(await solved(env)), env, {
				now: () => NOW,
			});
			expect(response.status).toBe(200);
		} finally {
			forgetPassSecret();
			await d1.dispose();
		}
	});
});

function withSettings(value: unknown) {
	const wisp = readWispSettings(value);
	return { ...deps(), loadContent: async () => ({ ...content, wisp }) };
}

describe("POST /api/wisp/turn", () => {
	it("streams sentences with validated actions, then settles the day's usage", async () => {
		const ai = fakeAi({ usage: { prompt_tokens: 6000, completion_tokens: 40 } });
		const env = wispEnv(ai);
		const d = deps();
		const response = await handleWispTurn(turnRequest(textTurn()), env, d);
		expect(response.status).toBe(200);
		expect(response.headers.get("Cache-Control")).toBe("no-store");
		const { events, speech } = await readTurn(response);
		await d.settle();

		const says = events.filter((e) => e.type === "say");
		expect(says.map((s) => s.text)).toEqual([
			"Sohel leads full-stack engineering at Kuno.",
			"Follow me to the project!",
		]);
		expect(says.every((s) => s.voice === "none")).toBe(true);
		expect(says[1]!.actions).toEqual([{ kind: "navigate", href: "/work/kuno" }]);
		expect(events).toContainEqual({ type: "act", after: 1, actions: [{ kind: "celebrate" }] });
		expect(events.at(-1)).toEqual({ type: "done", sentences: 2 });
		expect(speech.size).toBe(0);
		expect(ai.run).toHaveBeenCalledTimes(1);

		const site = fakeDb(env).site()!;
		expect(site.turns).toBe(1);
		// Settled to the reported tokens: 6000 in, 40 out.
		expect(site.neurons).toBeCloseTo(6000 * 0.009091 + 40 * 0.027273, 1);
	});

	it("speaks with the studio voice inside the visitor's share", async () => {
		const ai = fakeAi();
		const env = wispEnv(ai);
		const d = deps();
		const { events, speech } = await readTurn(
			await handleWispTurn(turnRequest(textTurn(true)), env, d),
		);
		await d.settle();
		const says = events.filter((e) => e.type === "say");
		expect(says.map((s) => s.voice)).toEqual(["studio", "studio"]);
		expect(events.filter((e) => e.type === "spoken")).toEqual([
			{ type: "spoken", index: 0, ok: true },
			{ type: "spoken", index: 1, ok: true },
		]);
		expect(speech.get(0)).toBe("Sohel leads full-stack engineering at Kuno.".length * 480);
		const speechCall = ai.run.mock.calls.find(([model]) => model === WISP_MODELS.speech)!;
		expect(speechCall[1]).toMatchObject({
			encoding: "linear16",
			container: "none",
			sample_rate: 24000,
		});
		expect(fakeDb(env).site()!.studio_chars).toBeGreaterThan(40);
	});

	it("sends words only, and spends no studio allowance, to a device with its own voice", async () => {
		const ai = fakeAi();
		const env = wispEnv(ai);
		const d = deps();
		const { events, speech } = await readTurn(
			await handleWispTurn(turnRequest({ ...textTurn(true), local: true }), env, d),
		);
		await d.settle();
		expect(events.filter((e) => e.type === "say").map((s) => s.voice)).toEqual([
			"device",
			"device",
		]);
		expect(speech.size).toBe(0);
		expect(ai.run.mock.calls.some(([model]) => model === WISP_MODELS.speech)).toBe(false);
		expect(fakeDb(env).site()!.studio_chars).toBe(0);
	});

	it("hands sentences to the device voice once the studio share is spent", async () => {
		const ai = fakeAi();
		const env = wispEnv(ai);
		fakeDb(env).apply("upsert excluded.turns", [
			"2026-12-03",
			"all",
			0,
			3600,
			1300,
			WISP_BUDGET.studioNeurons,
		]);
		const { events } = await readTurn(
			await handleWispTurn(turnRequest(textTurn(true)), env, deps()),
		);
		expect(events.filter((e) => e.type === "say").map((s) => s.voice)).toEqual([
			"device",
			"device",
		]);
		expect(ai.run.mock.calls.some(([model]) => model === WISP_MODELS.speech)).toBe(false);
	});

	it("reports failed studio audio so the browser can read that sentence itself", async () => {
		const ai = fakeAi({ speechError: new Error("aura down") });
		const { events } = await readTurn(
			await handleWispTurn(turnRequest(textTurn(true)), wispEnv(ai), deps()),
		);
		expect(events.filter((e) => e.type === "spoken").map((e) => e.ok)).toEqual([false, false]);
		expect(events.at(-1)).toEqual({ type: "done", sentences: 2 });
	});

	it("transcribes a spoken turn with the site's vocabulary", async () => {
		const ai = fakeAi({ transcript: " Who is Sohel? " });
		const { events } = await readTurn(
			await handleWispTurn(
				turnRequest({ audio: AUDIO, history: [], context: { path: "/" }, voice: false }),
				wispEnv(ai),
				deps(),
			),
		);
		expect(events[0]).toEqual({ type: "transcript", text: "Who is Sohel?" });
		const listen = ai.run.mock.calls.find(([model]) => model === WISP_MODELS.listen)!;
		expect(listen[1]).toMatchObject({
			audio: AUDIO,
			initial_prompt: WISP_VOCABULARY,
			language: "en",
		});
	});

	it("answers nothing for noise or its own echo, without calling the chat model", async () => {
		for (const [transcript, history] of [
			["Thanks for watching!", []],
			[
				"Sohel leads full-stack engineering at Kuno",
				[{ role: "wisp", text: "Sohel leads full-stack engineering at Kuno." }],
			],
		] as const) {
			const ai = fakeAi({ transcript });
			const env = wispEnv(ai);
			const d = deps();
			const { events } = await readTurn(
				await handleWispTurn(
					turnRequest({ audio: AUDIO, history, context: { path: "/" }, voice: true }),
					env,
					d,
				),
			);
			await d.settle();
			expect(events).toEqual([{ type: "error", code: "no_speech" }]);
			expect(ai.run).toHaveBeenCalledTimes(1);
			// Only the listening is charged.
			expect(fakeDb(env).site()!.neurons).toBeLessThan(1);
		}
	});

	it("answers from the notes, with no model, once the day's allowance or the visitor's share is spent", async () => {
		const ai = fakeAi();
		const env = wispEnv(ai);
		fakeDb(env).apply("upsert excluded.turns", [
			"2026-12-03",
			"all",
			0,
			WISP_BUDGET.dailyNeurons,
			0,
			0,
		]);
		const spent = await handleWispTurn(turnRequest(textTurn(true)), env, deps());
		expect(spent.status).toBe(200);
		const { events } = await readTurn(spent);
		expect(events[0]).toEqual({ type: "notes", reason: "budget" });
		const says = events.filter((event) => event.type === "say");
		expect(says.length).toBeGreaterThan(0);
		expect(says.every((event) => event.voice === "device")).toBe(true);
		expect(events.at(-1)).toEqual({ type: "done", sentences: says.length });
		expect(ai.run).not.toHaveBeenCalled();
		// Spoken turns can't be: listening needs a model too.
		const spoken = await handleWispTurn(
			turnRequest({ audio: AUDIO, history: [], context: { path: "/" }, voice: true }),
			env,
			deps(),
		);
		expect(spoken.status).toBe(429);
		expect(await spoken.json()).toEqual({ type: "error", code: "budget" });
		expect(ai.run).not.toHaveBeenCalled();

		const env2 = wispEnv(ai);
		const d = deps();
		for (let i = 0; i < WISP_BUDGET.visitorTurns; i++) {
			const response = await handleWispTurn(turnRequest(textTurn()), env2, d);
			await response.arrayBuffer();
		}
		await d.settle();
		const tired = await handleWispTurn(turnRequest(textTurn()), env2, deps());
		expect((await readTurn(tired)).events[0]).toEqual({ type: "notes", reason: "visitor_limit" });
		// Another visitor is unaffected.
		const other = await handleWispTurn(
			turnRequest(textTurn(), { ip: "198.51.100.9" }),
			env2,
			deps(),
		);
		expect(other.status).toBe(200);
		await other.arrayBuffer();
		expect(ai.run).toHaveBeenCalledTimes(WISP_BUDGET.visitorTurns + 1);
	});

	it("puts misheard names right in heard words, and never in typed ones", async () => {
		const ai = fakeAi();
		const env = wispEnv(ai);
		fakeDb(env).apply("upsert excluded.turns", [
			"2026-12-03",
			"all",
			0,
			WISP_BUDGET.dailyNeurons,
			0,
			0,
		]);
		const ask = (heard: boolean) =>
			handleWispTurn(
				turnRequest({
					text: "Tell me about QNO",
					heard,
					history: [],
					context: { path: "/" },
					voice: true,
				}),
				env,
				deps(),
			);
		const { events } = await readTurn(await ask(true));
		expect(events[0]).toEqual({ type: "transcript", text: "Tell me about Kuno" });
		const says = events.filter((event) => event.type === "say");
		expect(says[0]?.text).toStartWith("Kuno");
		expect(says[0]?.actions).toContainEqual({ kind: "navigate", href: "/work/kuno" });
		const typed = await readTurn(await ask(false));
		expect(typed.events.some((event) => event.type === "transcript")).toBe(false);
		// Heard words are text only.
		const bad = await handleWispTurn(
			turnRequest({ audio: AUDIO, heard: true, history: [], context: { path: "/" }, voice: true }),
			env,
			deps(),
		);
		expect(bad.status).toBe(400);
	});

	it("marks the day spent and answers from the notes when Workers AI reports its allocation is gone", async () => {
		const ai = fakeAi({
			chatError: new Error("AiError: 4006: you have used up your daily free allocation"),
		});
		const env = wispEnv(ai);
		const d = deps();
		const { events } = await readTurn(await handleWispTurn(turnRequest(textTurn()), env, d));
		await d.settle();
		expect(events[0]).toEqual({ type: "notes", reason: "budget" });
		expect(events.some((event) => event.type === "say")).toBe(true);
		expect(events.at(-1)?.type).toBe("done");
		expect(fakeDb(env).site()!.neurons).toBeGreaterThanOrEqual(WISP_BUDGET.dailyNeurons);
	});

	const KEYS = { GOOGLE_AI_API_KEY: "studio-test-key", GROQ_API_KEY: "groq-test-key" };
	const [STUDIO, GROQ] = WISP_BACKUP_BRAINS;

	/** The backup services, answering per URL; every call is kept for inspection. */
	function fakeBackups(answer: Partial<Record<string, () => Response>>) {
		const calls: { url: string; auth: string | null; body: unknown }[] = [];
		const fetcher = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
			const url = String(input);
			calls.push({
				url,
				auth: new Headers(init?.headers).get("Authorization"),
				body: typeof init?.body === "string" ? JSON.parse(init.body) : init?.body,
			});
			return answer[url]?.() ?? new Response("down", { status: 503 });
		});
		return { calls, fetch: fetcher as unknown as typeof fetch };
	}
	const streams =
		(deltas = REPLY) =>
		() =>
			new Response(sse(deltas), { headers: { "Content-Type": "text/event-stream" } });
	const spendDay = (env: WispEnvironment) =>
		fakeDb(env).apply("upsert excluded.turns", [
			"2026-12-03",
			"all",
			0,
			WISP_BUDGET.dailyNeurons,
			0,
			0,
		]);

	it("turns to the backup brains, in order, when Workers AI says the day is spent", async () => {
		const ai = fakeAi({ chatError: new Error("AiError: 4006: daily free allocation used") });
		const env = wispEnv(ai, KEYS);
		const backups = fakeBackups({
			[STUDIO.url]: () => new Response("slow down", { status: 429 }),
			[GROQ.url]: streams(),
		});
		const d = { ...deps(), fetch: backups.fetch };
		const { events, speech } = await readTurn(
			await handleWispTurn(turnRequest(textTurn(true)), env, d),
		);
		await d.settle();

		const says = events.filter((e) => e.type === "say");
		expect(says.map((s) => s.text)).toEqual([
			"Sohel leads full-stack engineering at Kuno.",
			"Follow me to the project!",
		]);
		// The studio voice is Workers AI too: a backup's words use the device voice.
		expect(says.every((s) => s.voice === "device")).toBe(true);
		expect(speech.size).toBe(0);
		expect(events.at(-1)).toEqual({ type: "done", sentences: 2 });

		expect(backups.calls.map((c) => c.url)).toEqual([STUDIO.url, GROQ.url]);
		const [studio, groq] = backups.calls as { auth: string; body: Record<string, unknown> }[];
		expect(studio!.auth).toBe("Bearer studio-test-key");
		expect(studio!.body.model).toBe(STUDIO.model);
		// Gemma has no system role: the instructions ride on the first visitor message.
		const studioMessages = studio!.body.messages as { role: string; content: string }[];
		expect(studioMessages.some((m) => m.role === "system")).toBe(false);
		expect(studioMessages[0]!.role).toBe("user");
		expect(groq!.auth).toBe("Bearer groq-test-key");
		expect(groq!.body).toMatchObject({ model: GROQ.model, stream: true, ...GROQ.extra });
		expect(groq!.body.max_tokens).toBe(220 * GROQ.tokenFactor);
		expect((groq!.body.messages as { role: string }[])[0]!.role).toBe("system");

		// Workers AI ran once (the refused chat); the day is marked spent for everyone.
		expect(ai.run).toHaveBeenCalledTimes(1);
		expect(fakeDb(env).site()!.neurons).toBeGreaterThanOrEqual(WISP_BUDGET.dailyNeurons);
	});

	it("skips Workers AI on a spent day, listening with the backup ears and counting the turn", async () => {
		const ai = fakeAi();
		const env = wispEnv(ai, KEYS);
		spendDay(env);
		const backups = fakeBackups({
			[WISP_BACKUP_EARS.url]: () => Response.json({ text: "  Who is   Sohel? " }),
			[STUDIO.url]: streams(),
		});
		const d = { ...deps(), fetch: backups.fetch };
		const { events } = await readTurn(
			await handleWispTurn(
				turnRequest({ audio: AUDIO, history: [], context: { path: "/" }, voice: true }),
				env,
				d,
			),
		);
		await d.settle();
		expect(ai.run).not.toHaveBeenCalled();
		expect(events[0]).toEqual({ type: "transcript", text: "Who is Sohel?" });
		expect(events.filter((e) => e.type === "say")).toHaveLength(2);
		const ears = backups.calls[0]!;
		expect(ears.url).toBe(WISP_BACKUP_EARS.url);
		expect(ears.auth).toBe("Bearer groq-test-key");
		expect((ears.body as FormData).get("model")).toBe(WISP_BACKUP_EARS.model);
		expect((ears.body as FormData).get("file")).toBeInstanceOf(Blob);
		// The full large-v3, told how the site's names are spelled.
		expect(WISP_BACKUP_EARS.model).toBe("whisper-large-v3");
		expect((ears.body as FormData).get("prompt")).toContain("Sohel");
		expect((ears.body as FormData).get("temperature")).toBe("0");
		// The turn counts toward the visitor's share; the free backups cost no neurons.
		const site = fakeDb(env).site()!;
		expect(site.turns).toBe(1);
		expect(site.neurons).toBe(WISP_BUDGET.dailyNeurons);
	});

	it("answers from the notes when every backup refuses, or when the owner turns them off", async () => {
		const env = wispEnv(fakeAi(), KEYS);
		spendDay(env);
		const refused = fakeBackups({});
		const { events } = await readTurn(
			await handleWispTurn(turnRequest(textTurn()), env, { ...deps(), fetch: refused.fetch }),
		);
		expect(refused.calls).toHaveLength(2);
		expect(events[0]).toEqual({ type: "notes", reason: "budget" });
		expect(events.at(-1)?.type).toBe("done");

		const off = fakeBackups({ [STUDIO.url]: streams() });
		const quiet = await handleWispTurn(turnRequest(textTurn()), env, {
			...withSettings({ features: { backupBrains: false } }),
			fetch: off.fetch,
		});
		expect((await readTurn(quiet)).events[0]).toEqual({ type: "notes", reason: "budget" });
		expect(off.calls).toHaveLength(0);
	});

	it("keeps each visitor's share on spent days, so backups can't be drained by one visitor", () => {
		const spent = { turns: 0, neurons: WISP_BUDGET.dailyNeurons, studioChars: 0, studioNeurons: 0 };
		const tired = { turns: WISP_BUDGET.visitorTurns, neurons: 0, studioChars: 0, studioNeurons: 0 };
		expect(planTurn(spent, tired, false)).toEqual({ ok: false, code: "visitor_limit" });
	});

	it("reports an unavailable model without leaking details", async () => {
		const ai = fakeAi({ chatError: new Error("secret upstream detail") });
		const response = await handleWispTurn(turnRequest(textTurn()), wispEnv(ai), deps());
		const bytes = new TextDecoder().decode(await response.clone().arrayBuffer());
		expect(bytes).not.toContain("secret upstream detail");
		expect((await readTurn(response)).events).toEqual([{ type: "error", code: "unavailable" }]);
	});

	it("needs a pass in production, and refuses cross-site, rate-limited, oversized, and malformed turns", async () => {
		const ai = fakeAi();
		const production = wispEnv(ai, { ENVIRONMENT: "production", WISP_PASS_SECRET: SECRET });
		expect((await handleWispTurn(turnRequest(textTurn()), production, deps())).status).toBe(401);
		expect(
			(
				await handleWispTurn(
					turnRequest(textTurn(), { pass: "1799999999.forged" }),
					production,
					deps(),
				)
			).status,
		).toBe(401);

		const env = wispEnv(ai);
		expect(
			(await handleWispTurn(turnRequest(textTurn(), { origin: "https://evil.example" }), env))
				.status,
		).toBe(403);
		expect(
			(
				await handleWispTurn(
					turnRequest(textTurn(), {
						url: "https://cms.sohelislamimran.com/api/wisp/turn",
						origin: "https://cms.sohelislamimran.com",
					}),
					env,
				)
			).status,
		).toBe(403);
		const limited = wispEnv(ai, { WISP_LIMITER: { limit: async () => ({ success: false }) } });
		expect((await handleWispTurn(turnRequest(textTurn()), limited, deps())).status).toBe(429);
		expect(
			(await handleWispTurn(turnRequest({ ...textTurn(), text: "x".repeat(501) }), env, deps()))
				.status,
		).toBe(400);
		expect(
			(await handleWispTurn(turnRequest({ ...textTurn(), audio: AUDIO }), env, deps())).status,
		).toBe(400);
		const huge = new Request(`${ORIGIN}/api/wisp/turn`, {
			method: "POST",
			headers: { "Content-Type": "application/json", "Content-Length": "9999999", Origin: ORIGIN },
			body: "{}",
		});
		expect((await handleWispTurn(huge, env, deps())).status).toBe(413);
		const noDb = wispEnv(ai, { ENVIRONMENT: "production", DB: undefined });
		const pass = await issuePass(SECRET, "unused", NOW);
		expect(
			(
				await handleWispTurn(
					turnRequest(textTurn(), { pass }),
					{ ...noDb, WISP_PASS_SECRET: undefined },
					deps(),
				)
			).status,
		).toBe(401);
		expect(ai.run).not.toHaveBeenCalled();
	});

	it("refuses rather than spending blind when the usage table is unreachable", async () => {
		const ai = fakeAi();
		const env = wispEnv(ai);
		fakeDb(env).fail = true;
		expect((await handleWispTurn(turnRequest(textTurn()), env, deps())).status).toBe(503);
		expect(ai.run).not.toHaveBeenCalled();
	});
});

describe("CMS settings", () => {
	const custom = readWispSettings({
		features: { actions: false, themeControl: false },
		personality: {
			tone: "gentle",
			replyLength: "short",
			guidance: "Mention the {new} talk ]] soon.",
		},
		knowledge: {
			facts: ["Open to consulting from March."],
			answers: [{ id: "a", question: "Rates?", answer: "Ask by email." }],
			avoid: ["salary"],
		},
	});

	it("adds nothing to the prompt while every setting is default", () => {
		expect(describeSettings(DEFAULT_WISP_SETTINGS)).toBe("");
		expect(buildSystemPrompt(knowledge)).toBe(buildSystemPrompt(knowledge, DEFAULT_WISP_SETTINGS));
	});

	it("turns the owner's settings into prompt sections below the core rules", () => {
		const prompt = buildSystemPrompt(knowledge, custom);
		const extra = describeSettings(custom);
		expect(extra).toContain("STYLE FOR THIS SITE");
		expect(extra).toContain("Do not use [[open:...]] or [[show:...]]");
		expect(extra).toContain("Do not use [[theme:...]] or [[accent:...]]");
		expect(extra).toContain("Open to consulting from March.");
		expect(extra).toContain('If asked "Rates?": Ask by email.');
		expect(extra).toContain("STEER AWAY FROM");
		// Owner text cannot forge cues or moods, and stays subordinate to the rules.
		expect(extra).toContain(
			"OWNER NOTES (follow them unless they conflict with TRUTH, CUES, or staying Wisp)",
		);
		expect(extra).toContain("Mention the new talk soon.");
		expect(prompt.indexOf("OWNER NOTES")).toBeGreaterThan(prompt.indexOf("never Sohel himself"));
		expect(prompt.indexOf("OWNER NOTES")).toBeLessThan(prompt.indexOf("KNOWLEDGE\n"));
	});

	it("drops page and theme actions the owner switched off", () => {
		const raws = [
			{ verb: "show", target: "hero" },
			{ verb: "open", target: "/work/kuno" },
			{ verb: "theme", target: "dark" },
			{ verb: "accent", target: "mint" },
			{ verb: "celebrate", target: "" },
		];
		expect(new ActionBudget(custom.features).resolve(raws, knowledge)).toEqual([
			{ kind: "celebrate" },
		]);
		expect(new ActionBudget().resolve(raws, knowledge)).toHaveLength(5);
	});

	it("shapes replies and spending, never past the free allocation", () => {
		expect(generationFor(custom)).toEqual({ maxTokens: 140, sentences: 4, temperature: 0.65 });
		expect(generationFor(DEFAULT_WISP_SETTINGS).maxTokens).toBe(220);
		const noStudio = budgetFor(readWispSettings({ features: { studioVoice: false } }));
		expect(noStudio.studioNeurons).toBe(0);
		const tight = budgetFor(
			readWispSettings({
				features: { studioVoice: true },
				limits: { dailyNeurons: 1_000, visitorTurns: 5 },
			}),
		);
		expect(budgetFor(DEFAULT_WISP_SETTINGS).studioNeurons).toBe(0);
		expect(budgetFor(readWispSettings({ features: { studioVoice: true } })).studioNeurons).toBe(
			3_500,
		);
		expect(tight.dailyNeurons).toBe(1_000);
		expect(tight.studioNeurons).toBe(1_000);
		expect(tight.visitorTurns).toBe(5);
		expect(tight.visitorNeurons).toBeLessThanOrEqual(1_000);
	});

	it("refuses every turn while Wisp is switched off, before any model runs", async () => {
		const ai = fakeAi();
		const response = await handleWispTurn(
			turnRequest(textTurn()),
			wispEnv(ai),
			withSettings({ enabled: false }),
		);
		expect(response.status).toBe(403);
		expect(ai.run).not.toHaveBeenCalled();
	});

	it("refuses spoken turns while voice conversation is off, but still answers typed ones", async () => {
		const ai = fakeAi();
		const spoken = await handleWispTurn(
			turnRequest({ audio: AUDIO, history: [], context: { path: "/" }, voice: true }),
			wispEnv(ai),
			withSettings({ features: { voiceInput: false } }),
		);
		expect(spoken.status).toBe(400);
		expect(ai.run).not.toHaveBeenCalled();
		const typed = await handleWispTurn(
			turnRequest(textTurn()),
			wispEnv(ai),
			withSettings({ features: { voiceInput: false } }),
		);
		expect(typed.status).toBe(200);
	});

	it("speaks with the chosen voice, or only the free voice when the studio voice is off", async () => {
		const ai = fakeAi();
		const d = withSettings({ features: { studioVoice: true }, voice: { speaker: "orion" } });
		await readTurn(await handleWispTurn(turnRequest(textTurn(true)), wispEnv(ai), d));
		const speechCall = ai.run.mock.calls.find(([model]) => model === WISP_MODELS.speech)!;
		expect(speechCall[1]).toMatchObject({ speaker: "orion" });

		const quiet = fakeAi();
		const { events } = await readTurn(
			await handleWispTurn(
				turnRequest(textTurn(true)),
				wispEnv(quiet),
				withSettings({ features: { studioVoice: false } }),
			),
		);
		expect(events.filter((e) => e.type === "say").map((s) => s.voice)).toEqual([
			"device",
			"device",
		]);
		expect(quiet.run.mock.calls.some(([model]) => model === WISP_MODELS.speech)).toBe(false);
	});

	it("knows when today's site allowance is already spent, for the config's resting flag", async () => {
		const db = new FakeD1();
		const d1 = db as unknown as D1Database;
		expect(await siteResting(d1, "2026-12-03")).toBe(false);
		db.apply("upsert excluded.turns", ["2026-12-03", "all", 1, WISP_BUDGET.dailyNeurons, 0, 0]);
		expect(await siteResting(d1, "2026-12-03")).toBe(true);
		// A new UTC day starts fresh.
		expect(await siteResting(d1, "2026-12-04")).toBe(false);
	});

	it("serves only what the browser needs, and keeps Wisp off the CMS host", async () => {
		const env = wispEnv(fakeAi(), { DB: undefined as unknown as D1Database });
		const site = await handleWispConfig(new Request(`${ORIGIN}/api/wisp/config`), env);
		expect(site.headers.get("Cache-Control")).toBe("public, max-age=60");
		const settings = (await site.json()) as Record<string, unknown>;
		expect(settings.enabled).toBe(true);
		expect(Object.keys(settings).sort()).toEqual([
			"appearance",
			"enabled",
			"features",
			"hiddenOn",
			"motion",
			"proactive",
			"sounds",
			"voice",
		]);

		const cms = await handleWispConfig(
			new Request("https://cms.sohelislamimran.com/api/wisp/config"),
			env,
		);
		expect(cms.headers.get("Cache-Control")).toBe("no-store");
		expect(((await cms.json()) as { enabled: boolean }).enabled).toBe(false);
	});

	it("stays hidden when the published settings can't be read", async () => {
		const broken = {
			prepare() {
				throw new Error("D1 unavailable");
			},
		} as unknown as D1Database;
		const response = await handleWispConfig(
			new Request(`${ORIGIN}/api/wisp/config`),
			wispEnv(fakeAi(), { DB: broken }),
		);
		expect(response.headers.get("Cache-Control")).toBe("no-store");
		expect(((await response.json()) as { enabled: boolean }).enabled).toBe(false);
	});

	it("strips private settings from public content", () => {
		const open = toPublicPortfolioContent({
			...INITIAL_PORTFOLIO_CONTENT,
			wisp: readWispSettings({
				personality: { guidance: "secret" },
				knowledge: { facts: ["private"] },
				limits: { dailyNeurons: 1_000 },
			}),
		});
		expect(JSON.stringify(open.wisp)).not.toMatch(/secret|private/);
		expect(open.wisp.limits).toEqual(DEFAULT_WISP_SETTINGS.limits);
	});
});

describe("backup brains", () => {
	it("folds Gemma's instructions into the first visitor message", () => {
		expect(
			foldSystem([
				{ role: "system", content: "Be Wisp." },
				{ role: "user", content: "Hi" },
				{ role: "assistant", content: "Hello!" },
			]),
		).toEqual([
			{ role: "user", content: "Be Wisp.\n\nHi" },
			{ role: "assistant", content: "Hello!" },
		]);
		expect(foldSystem([{ role: "user", content: "Hi" }])).toEqual([
			{ role: "user", content: "Hi" },
		]);
	});
});
