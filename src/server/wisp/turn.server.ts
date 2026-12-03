import type { FallbackLine } from "../../lib/wisp/fallback";
import { isLikelyEcho, isNoiseTranscript, toSpeechText } from "../../lib/wisp/markup";
import {
	encodeFrameHeader,
	FRAME_EVENT,
	FRAME_SPEECH,
	MAX_TURN_BYTES,
	MIC_SAMPLE_RATE,
	PASS_HEADER,
	SPEECH_SAMPLE_RATE,
	WISP_LIMITS,
	type WispEvent,
	type WispTurnRequest,
	type WispVoice,
} from "../../lib/wisp/protocol";
import { DEFAULT_WISP_SETTINGS } from "../../lib/wisp/settings";
import { wispTurnRequest } from "./schemas.server";
import { getWispPublication, type WispPublication } from "../cms-storage.server";
import {
	chatNeurons,
	estimateTokens,
	listenNeurons,
	markExhausted,
	planTurn,
	readUsage,
	recordUsage,
	speechNeurons,
	utcDay,
	type TurnPlan,
} from "./budget.server";
import {
	WISP_BUDGET,
	WISP_MODELS,
	WISP_VOCABULARY,
	budgetFor,
	generationFor,
} from "./config.server";
import {
	dailyVisitorKey,
	isAllowedOrigin,
	isRateLimited,
	jsonError,
	noStore,
	visitorKey,
	type WispDependencies,
	type WispEnvironment,
} from "./guard.server";
import { knowledgeFor } from "./knowledge.server";
import { notesAnswer } from "./notes.server";
import { hasValidPass } from "./pass.server";
import { buildMessages } from "./prompt.server";
import { isQuotaError, streamReply, type TokenUsage } from "./reply.server";

/**
 * One conversational turn: `POST /api/wisp/turn`.
 *
 *   pass → rate limit → daily budget → (Whisper) → Gemma → (Aura-2 per sentence)
 *
 * When the day's allowance is spent (Wisp's budget or Cloudflare's free
 * allocation), typed turns are answered from Wisp's notes instead
 * (`notes.server.ts`), which costs no AI. Spoken turns can't be: listening is
 * a model too.
 *
 * Everything that can refuse happens before the response starts, as a JSON
 * error with a status. After that the response streams frames (see protocol):
 * a `say` event the moment each sentence is written, then that sentence's
 * studio speech while the model writes the next one.
 *
 * Cost safety: the turn is charged before any model runs (so abandoned or
 * parallel turns still count) and corrected after. Nothing here logs request
 * content: visitors' words never leave the request.
 */

const encoder = new TextEncoder();
/** Aura requests in flight per turn. */
const SPEECH_CONCURRENCY = 3;
/** Speech frame payload size; small enough to start playback quickly. */
const SPEECH_CHUNK = 16_384;

type WispAi = NonNullable<WispEnvironment["AI"]>;

function frame(kind: number, payload: Uint8Array): Uint8Array {
	const out = new Uint8Array(4 + payload.length);
	out.set(encodeFrameHeader(kind, payload.length));
	out.set(payload, 4);
	return out;
}

function eventFrame(event: WispEvent): Uint8Array {
	return frame(FRAME_EVENT, encoder.encode(JSON.stringify(event)));
}

function speechFrame(index: number, pcm: Uint8Array): Uint8Array {
	const payload = new Uint8Array(1 + pcm.length);
	payload[0] = index;
	payload.set(pcm, 1);
	return frame(FRAME_SPEECH, payload);
}

function notesEvents(
	lines: FallbackLine[],
	reason: "budget" | "visitor_limit",
	voice: boolean,
): WispEvent[] {
	const said = lines.slice(0, WISP_LIMITS.sentences);
	return [
		{ type: "notes", reason },
		...said.map((line, index): WispEvent => ({
			type: "say",
			index,
			text: line.text,
			mood: line.mood,
			actions: line.actions,
			voice: voice ? "device" : "none",
		})),
		{ type: "done", sentences: said.length },
	];
}

/** A whole reply from Wisp's notes, in the same frames as a model reply. */
function notesResponse(events: WispEvent[]): Response {
	const chunks = events.map(eventFrame);
	const body = new Uint8Array(chunks.reduce((total, chunk) => total + chunk.length, 0));
	let at = 0;
	for (const chunk of chunks) {
		body.set(chunk, at);
		at += chunk.length;
	}
	return new Response(body, {
		headers: {
			...noStore,
			"Content-Type": "application/octet-stream",
			"X-Content-Type-Options": "nosniff",
		},
	});
}

/** Seconds of audio in a base64 16 kHz PCM16 WAV. */
function audioSeconds(base64: string): number {
	const padding = base64.endsWith("==") ? 2 : base64.endsWith("=") ? 1 : 0;
	const bytes = (base64.length / 4) * 3 - padding;
	return Math.max(0, bytes - 44) / (MIC_SAMPLE_RATE * 2);
}

/** Workers AI returns audio in a few shapes depending on the model version. */
function toAudioStream(result: unknown): ReadableStream<Uint8Array> | undefined {
	if (result instanceof ReadableStream) return result as ReadableStream<Uint8Array>;
	if (result instanceof Response) return result.body ?? undefined;
	let bytes: Uint8Array | undefined;
	if (result instanceof Uint8Array) bytes = result;
	else if (result instanceof ArrayBuffer) bytes = new Uint8Array(result);
	else if (result && typeof (result as { audio?: unknown }).audio === "string") {
		const binary = atob((result as { audio: string }).audio);
		bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0));
	}
	if (!bytes) return undefined;
	const body = bytes;
	return new ReadableStream({
		start(controller) {
			controller.enqueue(body);
			controller.close();
		},
	});
}

/** Strips a WAV header if the model wrapped the PCM in one. */
function stripWavHeader(chunk: Uint8Array): Uint8Array {
	if (chunk.length < 12 || String.fromCharCode(...chunk.subarray(0, 4)) !== "RIFF") return chunk;
	for (let i = 12; i + 8 <= Math.min(chunk.length, 512); i++) {
		if (
			chunk[i] === 0x64 &&
			chunk[i + 1] === 0x61 &&
			chunk[i + 2] === 0x74 &&
			chunk[i + 3] === 0x61
		) {
			return chunk.subarray(i + 8);
		}
	}
	return chunk.subarray(44);
}

/** A tiny semaphore so a long reply does not open six Aura requests at once. */
class Slots {
	#free: number;
	#waiting: (() => void)[] = [];
	constructor(count: number) {
		this.#free = count;
	}
	async take(): Promise<() => void> {
		if (this.#free > 0) this.#free--;
		else await new Promise<void>((resolve) => this.#waiting.push(resolve));
		let released = false;
		return () => {
			if (released) return;
			released = true;
			const next = this.#waiting.shift();
			if (next) next();
			else this.#free++;
		};
	}
}

async function transcribe(ai: WispAi, audio: string, signal: AbortSignal): Promise<string> {
	const result = (await ai.run(
		WISP_MODELS.listen,
		{
			audio,
			task: "transcribe",
			language: "en",
			vad_filter: true,
			initial_prompt: WISP_VOCABULARY,
		} as never,
		{ signal },
	)) as { text?: unknown };
	return typeof result?.text === "string" ? result.text.replace(/\s+/g, " ").trim() : "";
}

function startSpeech(ai: WispAi, text: string, speaker: string, signal: AbortSignal) {
	return ai
		.run(
			WISP_MODELS.speech,
			{
				text,
				speaker,
				encoding: "linear16",
				container: "none",
				sample_rate: SPEECH_SAMPLE_RATE,
			} as never,
			{ signal },
		)
		.then(toAudioStream);
}

async function planFor(
	env: WispEnvironment,
	day: string,
	visitor: string,
	wantsVoice: boolean,
	budget: typeof WISP_BUDGET,
): Promise<TurnPlan> {
	if (!env.DB) {
		// Local development without D1 only; production refuses earlier.
		return {
			ok: true,
			studioChars: wantsVoice && budget.studioNeurons > 0 ? budget.visitorStudioChars : 0,
		};
	}
	const usage = await readUsage(env.DB, day, visitor);
	return planTurn(usage.site, usage.visitor, wantsVoice, budget);
}

async function loadPublication(
	env: WispEnvironment,
	deps: WispDependencies,
): Promise<WispPublication> {
	if (deps.loadContent) {
		const content = await deps.loadContent(env);
		return { revision: 0, content, wisp: content.wisp ?? DEFAULT_WISP_SETTINGS };
	}
	return getWispPublication(env);
}

export async function handleWispTurn(
	request: Request,
	env: WispEnvironment,
	deps: WispDependencies = {},
): Promise<Response> {
	if (request.method !== "POST") return jsonError(405, "bad_request", { Allow: "POST" });
	if (!isAllowedOrigin(request, env)) return jsonError(403, "forbidden");
	const length = Number(request.headers.get("Content-Length"));
	if (!Number.isFinite(length) || length <= 0 || length > MAX_TURN_BYTES) {
		return jsonError(413, "bad_request");
	}
	if (!(request.headers.get("Content-Type") ?? "").toLowerCase().startsWith("application/json")) {
		return jsonError(415, "bad_request");
	}
	const now = (deps.now ?? Date.now)();
	if (!(await hasValidPass(request, env, PASS_HEADER, now))) {
		return jsonError(401, "pass_required");
	}
	if (await isRateLimited(`turn:${await visitorKey(request)}`, env.WISP_LIMITER)) {
		return jsonError(429, "rate_limited", { "Retry-After": "30" });
	}
	if (!env.AI) return jsonError(503, "unavailable");
	if (!env.DB && env.ENVIRONMENT === "production") return jsonError(503, "unavailable");

	let body: WispTurnRequest;
	try {
		const parsed = wispTurnRequest.safeParse(JSON.parse(await request.text()));
		if (!parsed.success) return jsonError(400, "bad_request");
		body = parsed.data;
	} catch {
		return jsonError(400, "bad_request");
	}

	let publication: WispPublication;
	try {
		publication = await loadPublication(env, deps);
	} catch {
		return jsonError(503, "unavailable");
	}
	const settings = publication.wisp;
	// The CMS can switch Wisp, or just its microphone, off at any time.
	if (!settings.enabled) return jsonError(403, "forbidden");
	if (body.audio && !settings.features.voiceInput) return jsonError(400, "bad_request");
	const knowledge = knowledgeFor(publication.content);
	const generation = generationFor(settings);

	const day = utcDay(now);
	const visitor = await dailyVisitorKey(request, day);
	let plan: TurnPlan;
	try {
		// A device with its own voice gets words only: no studio audio, no studio allowance.
		const wantsStudio = body.voice && !body.local;
		plan = await planFor(env, day, visitor, wantsStudio, budgetFor(settings));
	} catch {
		// Cannot see the budget: refuse rather than spend blind.
		return jsonError(503, "unavailable");
	}
	if (!plan.ok) {
		// Typed questions still get an answer, from the notes, at no AI cost.
		if (body.text && !body.audio) {
			const lines = notesAnswer(publication.content, settings, body.text, body.context.path);
			return notesResponse(notesEvents(lines, plan.code, body.voice));
		}
		return jsonError(429, plan.code);
	}

	// Up-front charge: listening plus a pessimistic chat estimate.
	const listenSeconds = body.audio ? audioSeconds(body.audio) : 0;
	const promptChars = buildMessages(
		knowledge,
		body.context,
		body.history,
		body.text ?? "x".repeat(200),
		settings,
	)
		.map((message) => message.content.length)
		.reduce((a, b) => a + b, 0);
	const estimate =
		listenNeurons(listenSeconds) + chatNeurons(estimateTokens(promptChars), generation.maxTokens);
	const db = env.DB;
	const keepAlive = deps.waitUntil ?? ((promise: Promise<unknown>) => void promise);
	if (db) {
		try {
			await recordUsage(
				db,
				day,
				visitor,
				{ neurons: estimate, studioChars: 0, studioNeurons: 0 },
				true,
			);
		} catch {
			return jsonError(503, "unavailable");
		}
	}

	const ai = env.AI;
	const abort = new AbortController();
	const { signal } = abort;
	request.signal?.addEventListener?.("abort", () => abort.abort(), { once: true });
	const { readable, writable } = new TransformStream<Uint8Array, Uint8Array>();
	const writer = writable.getWriter();
	let output = Promise.resolve();
	/** Writes are queued so frames never interleave; a failed write means the visitor left. */
	const write = (bytes: Uint8Array) => {
		output = output.then(() =>
			signal.aborted
				? undefined
				: writer.write(bytes).catch(() => {
						abort.abort();
					}),
		);
		return output;
	};
	const send = (event: WispEvent) => write(eventFrame(event));

	const run = async () => {
		let usage: TokenUsage | undefined;
		let replyChars = 0;
		let studioChars = 0;
		let exhausted = false;
		let chatStarted = false;
		let question = body.text ?? "";
		let said = 0;
		try {
			if (body.audio) {
				question = (await transcribe(ai, body.audio, signal)).slice(0, WISP_LIMITS.textChars);
				const lastWisp =
					[...body.history].reverse().find((item) => item.role === "wisp")?.text ?? "";
				if (isNoiseTranscript(question) || isLikelyEcho(question, lastWisp)) {
					await send({ type: "error", code: "no_speech" });
					return;
				}
				await send({ type: "transcript", text: question });
			}

			const slots = new Slots(SPEECH_CONCURRENCY);
			let studioLeft = plan.studioChars;
			let studioOpen = studioLeft > 0;
			let speech = Promise.resolve();
			let index = 0;

			chatStarted = true;
			for await (const piece of streamReply(ai, {
				knowledge,
				context: body.context,
				history: body.history,
				question,
				settings,
				signal,
				onUsage: (u) => (usage = u),
			})) {
				if (signal.aborted) break;
				if (piece.kind === "trailing") {
					await send({ type: "act", after: index - 1, actions: piece.actions });
					continue;
				}
				if (index >= Math.min(generation.sentences, WISP_LIMITS.sentences)) break;
				const i = index++;
				said = index;
				replyChars += piece.text.length;
				const spoken = toSpeechText(piece.text);
				// One voice per reply: once the studio share runs out, the rest uses the device voice.
				if (studioOpen && spoken.length > studioLeft) studioOpen = false;
				const voice: WispVoice = studioOpen ? "studio" : body.voice ? "device" : "none";
				await send({
					type: "say",
					index: i,
					text: piece.text,
					mood: piece.mood,
					actions: piece.actions,
					voice,
				});
				if (voice !== "studio") continue;
				studioLeft -= spoken.length;
				studioChars += spoken.length;
				const release = slots.take();
				const audio = release.then(() => startSpeech(ai, spoken, settings.voice.speaker, signal));
				audio.catch(() => {});
				speech = speech.then(async () => {
					const done = await release;
					let ok = false;
					try {
						const stream = await audio;
						if (!stream) return;
						const reader = stream.getReader();
						let first = true;
						let carry: Uint8Array | undefined;
						for (;;) {
							const { done: end, value } = await reader.read();
							if (end || signal.aborted) break;
							let chunk = first ? stripWavHeader(value) : value;
							first = false;
							if (carry) {
								const joined = new Uint8Array(carry.length + chunk.length);
								joined.set(carry);
								joined.set(chunk, carry.length);
								chunk = joined;
								carry = undefined;
							}
							// Keep frames on whole 16-bit samples.
							if (chunk.length % 2) {
								carry = chunk.slice(chunk.length - 1);
								chunk = chunk.subarray(0, chunk.length - 1);
							}
							// `write` queues in call order, so the frames stay in sequence.
							const frames: Promise<void>[] = [];
							for (let at = 0; at < chunk.length; at += SPEECH_CHUNK) {
								frames.push(write(speechFrame(i, chunk.subarray(at, at + SPEECH_CHUNK))));
							}
							await Promise.all(frames);
							ok = true;
						}
					} catch (error) {
						if (isQuotaError(error)) exhausted = true;
					} finally {
						done();
						if (!signal.aborted) await send({ type: "spoken", index: i, ok });
					}
				});
			}
			await speech;
			if (!signal.aborted) await send({ type: "done", sentences: index });
		} catch (error) {
			// Details stay out of logs and responses: they may include visitor words.
			if (isQuotaError(error)) exhausted = true;
			if (!signal.aborted) {
				if (exhausted && question && said === 0) {
					// Cloudflare's allocation ran out under this turn: answer from the notes instead.
					const lines = notesAnswer(publication.content, settings, question, body.context.path);
					await Promise.all(notesEvents(lines, "budget", body.voice).map(send));
				} else {
					await send({ type: "error", code: exhausted ? "budget" : "unavailable" });
				}
			}
		} finally {
			await output.catch(() => {});
			await writer.close().catch(() => {});
			if (db) {
				const chat = !chatStarted
					? 0
					: usage
						? chatNeurons(usage.input, usage.output)
						: chatNeurons(estimateTokens(promptChars), estimateTokens(replyChars + 40));
				const actual = listenNeurons(listenSeconds) + chat;
				const studioNeurons = speechNeurons(studioChars);
				const settle = Promise.all([
					recordUsage(
						db,
						day,
						visitor,
						{ neurons: actual - estimate + studioNeurons, studioChars, studioNeurons },
						false,
					),
					exhausted ? markExhausted(db, day) : undefined,
				]).catch(() => {});
				keepAlive(settle);
				await settle;
			}
		}
	};
	keepAlive(run());

	return new Response(readable, {
		headers: {
			...noStore,
			"Content-Type": "application/octet-stream",
			"X-Content-Type-Options": "nosniff",
		},
	});
}
