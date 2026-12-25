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
	type WispBrief,
	type WispEvent,
	type WispNotesReason,
	type WispTurnRequest,
	type WispVoice,
} from "../../lib/wisp/protocol";
import {
	DEFAULT_WISP_SETTINGS,
	publicWispSettings,
	type WispSpeaker,
} from "../../lib/wisp/settings";
import { wispTurnRequest } from "./schemas.server";
import { getWispPublication, type WispPublication } from "../cms-storage.server";
import {
	chargeTurn,
	holdStudio,
	chatNeurons,
	estimateTokens,
	listenNeurons,
	markExhausted,
	planTurn,
	recordUsage,
	speechNeurons,
	utcDay,
	withoutCharge,
	type TurnPlan,
} from "./budget.server";
import {
	WISP_BACKUP_TURNS,
	WISP_BUDGET,
	WISP_MODELS,
	budgetFor,
	chatModelFor,
	generationFor,
	listeningPrompt,
	vocabularyFor,
} from "./config.server";
import {
	dailyVisitorKey,
	devWithoutAi,
	isAllowedOrigin,
	isRateLimited,
	jsonError,
	noStore,
	visitorKey,
	workersAiAllowed,
	type WispDependencies,
	type WispEnvironment,
} from "./guard.server";
import { hearNames } from "../../lib/wisp/names";
import { voiceCommand } from "../../lib/wisp/commands";
import { knowledgeFor } from "./knowledge.server";
import { meAnswer } from "../../lib/me/answers";
import { notesAnswer } from "./notes.server";
import { hasValidPass } from "./pass.server";
import { buildMessages, type ChatMessage } from "./prompt.server";
import { isQuotaError, streamReply, type TokenUsage } from "./reply.server";
import {
	backupBrains,
	backupEars,
	brainReady,
	primaryBrain,
	type BrainOptions,
	type Listener,
} from "./brains.server";

const encoder = new TextEncoder();
const SPEECH_CONCURRENCY = 3;
const SPEECH_CHUNK = 16_384;
const SELF_SPEAKER = "orion" satisfies WispSpeaker;

type WispAi = NonNullable<WispEnvironment["AI"]>;
const SPEECH_FIRST_MS = 8_000;
const SPEECH_STALL_MS = 5_000;

async function within<T>(
	promise: Promise<T>,
	ms: number,
	signal?: AbortSignal,
): Promise<T | undefined> {
	let timer: ReturnType<typeof setTimeout> | undefined;
	let leave = () => {};
	const late = new Promise<undefined>((resolve) => {
		timer = setTimeout(() => resolve(undefined), Math.max(0, ms));
		leave = () => resolve(undefined);
		signal?.addEventListener("abort", leave, { once: true });
		if (signal?.aborted) leave();
	});
	try {
		return await Promise.race([promise, late]);
	} finally {
		clearTimeout(timer);
		signal?.removeEventListener("abort", leave);
	}
}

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
	reason: WispNotesReason,
	voice: boolean,
	corrected?: string,
	brief?: WispBrief,
): WispEvent[] {
	const said = lines.slice(0, WISP_LIMITS.sentences);
	return [
		...(corrected ? [{ type: "transcript", text: corrected } satisfies WispEvent] : []),
		{ type: "notes", reason, ...(brief && { brief }) },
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

export function briefOf(messages: readonly ChatMessage[]): WispBrief {
	return {
		system: messages
			.filter((m) => m.role === "system")
			.map((m) => m.content)
			.join("\n\n"),
		messages: messages.flatMap((m) =>
			m.role === "system" ? [] : [{ role: m.role, content: m.content }],
		),
	};
}

function eventsResponse(events: WispEvent[]): Response {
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

function audioSeconds(base64: string): number {
	const padding = base64.endsWith("==") ? 2 : base64.endsWith("=") ? 1 : 0;
	const bytes = (base64.length / 4) * 3 - padding;
	return Math.max(0, bytes - 44) / (MIC_SAMPLE_RATE * 2);
}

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

async function transcribe(
	ai: WispAi,
	audio: string,
	prompt: string,
	signal: AbortSignal,
): Promise<string> {
	const result = (await ai.run(
		WISP_MODELS.listen,
		{
			audio,
			task: "transcribe",
			language: "en",
			vad_filter: true,
			initial_prompt: prompt,
		} as never,
		{ signal },
	)) as { text?: unknown };
	return typeof result?.text === "string" ? result.text.replace(/\s+/g, " ").trim() : "";
}

function startSpeech(ai: WispAi, text: string, speaker: string, signal: AbortSignal) {
	if (signal.aborted) return Promise.resolve(undefined);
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

const promptChars = (messages: readonly ChatMessage[]) =>
	messages.reduce((total, message) => total + message.content.length, 0);

const isCommand = (text: string) => voiceCommand(text) !== null;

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
	const [passed, raw] = await Promise.all([
		hasValidPass(request, env, PASS_HEADER, now),
		request.text().catch(() => undefined),
	]);
	if (!passed) return jsonError(401, "pass_required");

	let body: WispTurnRequest;
	try {
		const parsed = raw === undefined ? undefined : wispTurnRequest.safeParse(JSON.parse(raw));
		if (!parsed?.success) return jsonError(400, "bad_request");
		body = parsed.data;
	} catch {
		return jsonError(400, "bad_request");
	}
	const limiterKey = `${body.speculative ? "turn-eager" : "turn"}:${await visitorKey(request)}`;
	if (await isRateLimited(limiterKey, env.WISP_LIMITER)) {
		return jsonError(429, "rate_limited", { "Retry-After": "30" });
	}
	const remoteAiOptIn = workersAiAllowed(env);
	if (!env.AI && remoteAiOptIn) return jsonError(503, "unavailable");
	if (!env.DB && env.ENVIRONMENT === "production") return jsonError(503, "unavailable");

	const day = utcDay(now);
	const db = env.DB;
	const devNoAi = devWithoutAi(env);
	const backupOptIn = env.WISP_FREE_BACKUPS === "1";
	const keepAlive = deps.waitUntil ?? ((promise: Promise<unknown>) => void promise);
	const reserve = WISP_BUDGET.turnReserve;
	const typedCommand = !body.audio && !!body.text && isCommand(body.text);
	const visitorDay = dailyVisitorKey(request, day);
	const [loaded, charged] = await Promise.allSettled([
		loadPublication(env, deps),
		db && !devNoAi && !typedCommand && (remoteAiOptIn || backupOptIn)
			? visitorDay.then((visitor) => chargeTurn(db, day, visitor, reserve))
			: Promise.resolve(undefined),
	]);
	const visitor = await visitorDay;
	if (charged.status === "rejected") return jsonError(503, "unavailable");
	const usage = charged.value;
	let held = usage ? reserve : 0;
	const refund = () => {
		if (!db || !held) return;
		const neurons = held;
		held = 0;
		keepAlive(
			recordUsage(
				db,
				day,
				visitor,
				{ neurons: -neurons, studioChars: 0, studioNeurons: 0 },
				-1,
			).catch(() => {}),
		);
	};
	if (loaded.status === "rejected") {
		refund();
		return jsonError(503, "unavailable");
	}
	const publication = loaded.value;
	const settings = publication.wisp;
	const answerModel = settings.features.answerModel ?? "automatic";
	const chatRateModel = answerModel === "llama" ? "llama" : "gemma";
	const workersAi =
		remoteAiOptIn && !!env.AI && answerModel !== "notes" && answerModel !== "device";
	if (!settings.enabled) {
		refund();
		return jsonError(403, "forbidden");
	}
	if (body.audio && !settings.features.voiceInput) {
		refund();
		return jsonError(400, "bad_request");
	}
	if (typedCommand) {
		return eventsResponse([
			{ type: "transcript", text: body.text! },
			{ type: "done", sentences: 0 },
		]);
	}
	const knowledge = knowledgeFor(publication.content);
	const generation = generationFor(settings);
	const vocabulary = vocabularyFor(knowledge);
	const lastWisp = [...body.history].reverse().find((item) => item.role === "wisp")?.text ?? "";
	const heardPrompt = listeningPrompt(vocabulary, lastWisp);
	let corrected: string | undefined;
	if (body.heard && body.text) {
		const fixed = hearNames(body.text, knowledge.names);
		if (fixed !== body.text) body = { ...body, text: (corrected = fixed) };
	}

	const fetcher = deps.fetch ?? fetch;
	const brainOptions: BrainOptions = {
		fetcher,
		country: (request as { cf?: { country?: unknown } }).cf?.country as string | undefined,
		health: deps.brainHealth,
		now: deps.now,
	};
	const backups =
		devNoAi || answerModel !== "automatic" ? [] : backupBrains(env, settings, brainOptions);
	const spareEars =
		devNoAi || answerModel !== "automatic"
			? undefined
			: backupEars(env, settings, fetcher, heardPrompt);
	const primary = workersAi
		? primaryBrain(env.AI!, brainOptions, chatModelFor(settings))
		: undefined;
	const primaryResting = !primary || !brainReady(primary, brainOptions);
	const briefFor = (question: string) =>
		body.thinks && settings.features.deviceBrain && answerModel !== "notes"
			? briefOf(
					buildMessages(
						knowledge,
						body.context,
						body.history,
						question,
						publicWispSettings(settings),
					),
				)
			: undefined;
	const budget = budgetFor(settings);
	const wantsStudio = body.voice && !body.local;
	const plan: TurnPlan =
		devNoAi || !workersAi
			? { ok: false, code: "budget" }
			: usage
				? planTurn(
						withoutCharge(usage.site, reserve),
						withoutCharge(usage.visitor, reserve),
						wantsStudio,
						budget,
					)
				: {
						ok: true,
						studioChars: wantsStudio && budget.studioNeurons > 0 ? budget.visitorStudioChars : 0,
					};
	const notesFor = (question: string) =>
		body.context.as === "sohel"
			? meAnswer(publication.content, question, body.history)
			: notesAnswer(publication.content, settings, question, body.context.path, {
					...body.context,
					history: body.history,
				});
	const overflow =
		!plan.ok &&
		plan.code === "visitor_limit" &&
		!!usage &&
		withoutCharge(usage.visitor, reserve).turns < budget.visitorTurns + WISP_BACKUP_TURNS;
	const backupVisitor = usage && withoutCharge(usage.visitor, reserve);
	const backupTurnAllowed =
		!!backupVisitor &&
		backupVisitor.turns < budget.visitorTurns + WISP_BACKUP_TURNS &&
		backupVisitor.neurons + reserve <= budget.visitorNeurons;
	const backupOnly =
		!plan.ok &&
		((plan.code === "budget" &&
			(workersAi || backupTurnAllowed) &&
			(backups.length > 0 || !!spareEars)) ||
			(overflow && backups.length > 0));
	if (!plan.ok && !backupOnly) {
		refund();
		if (body.text && !body.audio) {
			const lines = notesFor(body.text);
			const brief = briefFor(body.text);
			return eventsResponse(notesEvents(lines, plan.code, body.voice, corrected, brief));
		}
		return jsonError(429, plan.code);
	}
	if (backupOnly && body.audio && !spareEars) {
		refund();
		return jsonError(429, plan.ok ? "budget" : plan.code);
	}

	let messages =
		body.text && !body.audio
			? buildMessages(knowledge, body.context, body.history, body.text, settings)
			: undefined;
	const listenSeconds = body.audio ? audioSeconds(body.audio) : 0;
	const estimate = backupOnly
		? 0
		: listenNeurons(listenSeconds) +
			(messages
				? chatNeurons(estimateTokens(promptChars(messages)), generation.maxTokens, chatRateModel)
				: 0);
	if (db && held && estimate > held) {
		try {
			await recordUsage(db, day, visitor, {
				neurons: estimate - held,
				studioChars: 0,
				studioNeurons: 0,
			});
			held = estimate;
		} catch {
			refund();
			return jsonError(503, "unavailable");
		}
	}

	let studioAllowed = plan.ok ? plan.studioChars : 0;
	let studioHeld = 0;
	if (db && usage && studioAllowed > 0) {
		try {
			const before = await holdStudio(db, day, visitor, studioAllowed);
			studioHeld = studioAllowed;
			const again = planTurn(
				withoutCharge(before.site, reserve),
				withoutCharge(before.visitor, reserve),
				true,
				budget,
			);
			studioAllowed = again.ok ? Math.min(studioAllowed, again.studioChars) : 0;
		} catch {
			studioAllowed = 0;
		}
	}

	const ai = env.AI;
	const abort = new AbortController();
	const { signal } = abort;
	request.signal?.addEventListener?.("abort", () => abort.abort(), { once: true });
	const { readable, writable } = new TransformStream<Uint8Array, Uint8Array>();
	const writer = writable.getWriter();
	let output = Promise.resolve();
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
		let tokens: TokenUsage | undefined;
		let replyChars = 0;
		let studioChars = 0;
		let speech = Promise.resolve();
		let quotaHit = false;
		let workersListened = false;
		let workersChatted = false;
		let asked = false;
		let question = body.text ?? "";
		let said = 0;
		try {
			if (body.audio) {
				const listeners: Listener[] = [
					...(backupOnly || !ai
						? []
						: [(audio: string) => transcribe(ai, audio, heardPrompt, signal)]),
					...(spareEars ? [spareEars] : []),
				];
				let heard: string | undefined;
				for (const [n, listen] of listeners.entries()) {
					if (n > 0 || backupOnly) asked = true;
					try {
						heard = await listen(body.audio, signal);
						workersListened = n === 0 && !backupOnly;
						break;
					} catch (error) {
						if (signal.aborted) return;
						if (isQuotaError(error)) quotaHit = true;
					}
				}
				if (heard === undefined) {
					await send({ type: "error", code: quotaHit || backupOnly ? "budget" : "unavailable" });
					return;
				}
				question = hearNames(heard, knowledge.names).slice(0, WISP_LIMITS.textChars);
				if (isNoiseTranscript(question) || isLikelyEcho(question, lastWisp)) {
					await send({ type: "error", code: "no_speech" });
					return;
				}
				await send({ type: "transcript", text: question });
				if (isCommand(question)) {
					await send({ type: "done", sentences: 0 });
					return;
				}
				messages = buildMessages(knowledge, body.context, body.history, question, settings);
			} else if (corrected) {
				await send({ type: "transcript", text: corrected });
			}
			if (signal.aborted) return;

			const slots = new Slots(SPEECH_CONCURRENCY);
			let studioLeft = studioAllowed;
			let studioOpen = studioLeft > 0;
			let index = 0;
			let answered = false;

			const skipPrimary = backupOnly || quotaHit || primaryResting;
			const brains = [...(skipPrimary || !primary ? [] : [primary]), ...backups];
			const primaryAt = skipPrimary || !primary ? -1 : 0;
			for (const [n, brain] of brains.entries()) {
				const primary = n === primaryAt;
				if (!primary && !brainReady(brain, brainOptions)) continue;
				const chat = brain.run;
				if (!primary) studioOpen = false;
				workersChatted ||= primary;
				asked = true;
				try {
					for await (const piece of streamReply(chat, {
						knowledge,
						context: body.context,
						history: body.history,
						question,
						settings,
						messages,
						signal,
						onUsage: primary ? (u) => (tokens = u) : undefined,
					})) {
						if (signal.aborted) break;
						if (piece.kind === "trailing") {
							if (index === 0) continue;
							await send({ type: "act", after: index - 1, actions: piece.actions });
							continue;
						}
						if (index >= Math.min(generation.sentences, WISP_LIMITS.sentences)) break;
						const i = index++;
						said = index;
						if (primary) replyChars += piece.text.length;
						const spoken = toSpeechText(piece.text);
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
						const release = slots.take();
						let firstBy = Infinity;
						const audio = release.then(() => {
							if (signal.aborted) return undefined;
							firstBy = Date.now() + SPEECH_FIRST_MS;
							studioChars += spoken.length;
							if (!ai) return undefined;
							return startSpeech(
								ai,
								spoken,
								body.context.as === "sohel" ? SELF_SPEAKER : settings.voice.speaker,
								signal,
							);
						});
						audio.catch(() => {});
						speech = speech.then(async () => {
							const done = await release;
							let ok = false;
							try {
								const stream = await within(audio, firstBy - Date.now(), signal);
								if (!stream) {
									audio.then((late) => late?.cancel().catch(() => {})).catch(() => {});
									return;
								}
								const reader = stream.getReader();
								let first = true;
								let sounding = false;
								let carry: Uint8Array | undefined;
								for (;;) {
									const read: Awaited<ReturnType<typeof reader.read>> | undefined = await within(
										reader.read(),
										sounding ? SPEECH_STALL_MS : firstBy - Date.now(),
										signal,
									);
									if (!read) {
										reader.cancel().catch(() => {});
										break;
									}
									const { done: end, value } = read;
									if (end) ok = true;
									if (end || signal.aborted) break;
									let chunk: Uint8Array = first ? stripWavHeader(value) : value;
									first = false;
									sounding ||= chunk.length > 0;
									if (carry) {
										const joined = new Uint8Array(carry.length + chunk.length);
										joined.set(carry);
										joined.set(chunk, carry.length);
										chunk = joined;
										carry = undefined;
									}
									if (chunk.length % 2) {
										carry = chunk.slice(chunk.length - 1);
										chunk = chunk.subarray(0, chunk.length - 1);
									}
									const frames: Promise<void>[] = [];
									for (let at = 0; at < chunk.length; at += SPEECH_CHUNK) {
										frames.push(write(speechFrame(i, chunk.subarray(at, at + SPEECH_CHUNK))));
									}
									await Promise.all(frames);
								}
							} catch (error) {
								if (isQuotaError(error)) quotaHit = true;
							} finally {
								done();
								if (!signal.aborted) await send({ type: "spoken", index: i, ok });
							}
						});
					}
					if (said === 0 && !signal.aborted) continue;
					answered = true;
					break;
				} catch (error) {
					if (signal.aborted) return;
					if (primary && isQuotaError(error)) {
						quotaHit = true;
						workersChatted = false;
					}
					if (said > 0) {
						answered = true;
						break;
					}
				}
			}
			if (!answered) {
				if (question && !signal.aborted) {
					const reason: WispNotesReason =
						quotaHit || backupOnly
							? !plan.ok && plan.code === "visitor_limit"
								? "visitor_limit"
								: "budget"
							: "unavailable";
					const lines = notesFor(question);
					await Promise.all(
						notesEvents(lines, reason, body.voice, undefined, briefFor(question)).map(send),
					);
				} else if (!signal.aborted) {
					await send({ type: "error", code: "unavailable" });
				}
				return;
			}
			await speech;
			if (!signal.aborted) await send({ type: "done", sentences: index });
		} catch (error) {
			if (isQuotaError(error)) quotaHit = true;
			if (!signal.aborted) await send({ type: "error", code: quotaHit ? "budget" : "unavailable" });
			abort.abort();
		} finally {
			await speech.catch(() => {});
			await output.catch(() => {});
			await writer.close().catch(() => {});
			if (db && (held || studioHeld || quotaHit)) {
				const chat = !workersChatted
					? 0
					: tokens
						? chatNeurons(tokens.input, tokens.output, chatRateModel)
						: chatNeurons(
								estimateTokens(messages ? promptChars(messages) : 0),
								estimateTokens(replyChars + 40),
								chatRateModel,
							);
				const actual = (workersListened ? listenNeurons(listenSeconds) : 0) + chat;
				const studioNeurons = speechNeurons(studioChars) - speechNeurons(studioHeld);
				const settle = Promise.all([
					held || studioHeld
						? recordUsage(
								db,
								day,
								visitor,
								{
									neurons: actual - held + studioNeurons,
									studioChars: studioChars - studioHeld,
									studioNeurons,
								},
								asked || !held ? 0 : -1,
							)
						: undefined,
					quotaHit ? markExhausted(db, day) : undefined,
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
