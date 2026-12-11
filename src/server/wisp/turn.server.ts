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
import { DEFAULT_WISP_SETTINGS, publicWispSettings } from "../../lib/wisp/settings";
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
	type WispDependencies,
	type WispEnvironment,
} from "./guard.server";
import { hearNames } from "../../lib/wisp/names";
import { voiceCommand } from "../../lib/wisp/commands";
import { knowledgeFor } from "./knowledge.server";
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

/**
 * One conversational turn: `POST /api/wisp/turn`.
 *
 *   pass (while the body arrives) → rate limit
 *     → published content ∥ up-front charge (one D1 batch that also reads the day's totals)
 *     → (Whisper) → Gemma → (Aura-2 per sentence)
 *
 * A voice command, typed or spoken ("dark mode", "scroll down"), never reaches
 * a model: the response is its transcript and the browser runs it
 * (`lib/wisp/commands.ts`).
 *
 * Brains, in order: Gemma on Workers AI, then the free backup brains
 * (`brains.server.ts`), each skipped while it rests after a refusal or stall.
 * The backups also answer once the visitor has had their share of Workers AI,
 * up to twice that many turns. When no brain answers (the day is spent, or
 * every brain is resting or failing), typed turns are answered from Wisp's
 * notes (`notes.server.ts`), which costs no AI, with Wisp's prompt attached
 * when the device has a model of its own to answer from (`notes.brief`).
 * Spoken turns can't be: listening is a model too, so the device listens.
 *
 * Everything that can refuse happens before the response starts, as a JSON
 * error with a status. After that the response streams frames (see protocol):
 * a `say` event the moment each sentence is written, then that sentence's
 * studio speech while the model writes the next one.
 *
 * Cost safety: the turn is charged a reserve before any model runs (so
 * abandoned or parallel turns still count) and settled after. A turn that
 * never asked a brain (refused, left early, noise, a command) gets its turn
 * back; turns the browser starts early (`speculative`) are rate-limited on
 * their own count. Nothing here logs request content: visitors' words never
 * leave the request.
 */

const encoder = new TextEncoder();
/** Aura requests in flight per turn. */
const SPEECH_CONCURRENCY = 3;
/** Speech frame payload size; small enough to start playback quickly. */
const SPEECH_CHUNK = 16_384;

type WispAi = NonNullable<WispEnvironment["AI"]>;
/** Studio speech: the longest wait for a sentence's first audio, then between pieces. */
const SPEECH_FIRST_MS = 8_000;
const SPEECH_STALL_MS = 5_000;

/** What `promise` gives, or undefined if it takes longer than `ms` or `signal` aborts. */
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

/** The prompt a brain would have had, for the device's own model (`notes.brief`). */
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

/** A whole reply known up front (Wisp's notes, a command), in the same frames as a model reply. */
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
	// A turn that ended (or failed) while this sentence waited for a slot starts no billable speech.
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

/** The words of a turn are a voice command the browser runs itself (`commands.ts`). */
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
	// The body arrives while the pass is checked.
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
	// A turn the browser started early, before the visitor finished, is limited on its own
	// count, so the ones it abandons don't use up the visitor's.
	const limiterKey = `${body.speculative ? "turn-eager" : "turn"}:${await visitorKey(request)}`;
	if (await isRateLimited(limiterKey, env.WISP_LIMITER)) {
		return jsonError(429, "rate_limited", { "Retry-After": "30" });
	}
	if (!env.AI) return jsonError(503, "unavailable");
	if (!env.DB && env.ENVIRONMENT === "production") return jsonError(503, "unavailable");

	const day = utcDay(now);
	const db = env.DB;
	const devNoAi = devWithoutAi(env);
	const keepAlive = deps.waitUntil ?? ((promise: Promise<unknown>) => void promise);
	const reserve = WISP_BUDGET.turnReserve;
	// Typed words that are a command ("dark mode", "scroll down") need no model and cost nothing.
	const typedCommand = !body.audio && !!body.text && isCommand(body.text);
	const visitorDay = dailyVisitorKey(request, day);
	// The published content and the turn's up-front charge (which reads the day's totals) in parallel.
	const [loaded, charged] = await Promise.allSettled([
		loadPublication(env, deps),
		db && !devNoAi && !typedCommand
			? visitorDay.then((visitor) => chargeTurn(db, day, visitor, reserve))
			: Promise.resolve(undefined),
	]);
	const visitor = await visitorDay;
	// Cannot see the budget: refuse rather than spend blind (a failed batch charged nothing).
	if (charged.status === "rejected") return jsonError(503, "unavailable");
	const usage = charged.value;
	/** Neurons charged for this turn so far; settled when it ends. */
	let held = usage ? reserve : 0;
	/** Gives the charge back, for a turn that won't run. */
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
	// The CMS can switch Wisp, or just its microphone, off at any time.
	if (!settings.enabled) {
		refund();
		return jsonError(403, "forbidden");
	}
	if (body.audio && !settings.features.voiceInput) {
		refund();
		return jsonError(400, "bad_request");
	}
	// The browser hears the transcript, sees a command, and runs it (or, switched off in
	// the CMS, whispers that it can't); nothing else happens.
	if (typedCommand) {
		return eventsResponse([
			{ type: "transcript", text: body.text! },
			{ type: "done", sentences: 0 },
		]);
	}
	const knowledge = knowledgeFor(publication.content);
	const generation = generationFor(settings);
	const vocabulary = vocabularyFor(knowledge);
	/** What the visitor is answering, if anything: Whisper hears them in that context. */
	const lastWisp = [...body.history].reverse().find((item) => item.role === "wisp")?.text ?? "";
	const heardPrompt = listeningPrompt(vocabulary, lastWisp);
	// Heard on the device: put misheard names right, and tell the visitor what was understood.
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
	const backups = devNoAi ? [] : backupBrains(env, settings, brainOptions);
	const spareEars = devNoAi ? undefined : backupEars(env, settings, fetcher, heardPrompt);
	const primary = primaryBrain(env.AI, brainOptions);
	/** Workers AI is resting after a stall or an outage a moment ago: the backups answer first. */
	const primaryResting = !brainReady(primary, brainOptions);
	/**
	 * The device's own model can answer when no brain does: send it the prompt with the
	 * notes. Built from the public settings only: the owner's private notes, lore, extra
	 * knowledge and topics to avoid never leave the Worker.
	 */
	const briefFor = (question: string) =>
		body.thinks && settings.features.deviceBrain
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
	// A device with its own voice gets words only: no studio audio, no studio allowance.
	const wantsStudio = body.voice && !body.local;
	const plan: TurnPlan = devNoAi
		? { ok: false, code: "budget" }
		: usage
			? planTurn(
					withoutCharge(usage.site, reserve),
					withoutCharge(usage.visitor, reserve),
					wantsStudio,
					budget,
				)
			: // Local development without D1 only; production refuses earlier.
				{
					ok: true,
					studioChars: wantsStudio && budget.studioNeurons > 0 ? budget.visitorStudioChars : 0,
				};
	/**
	 * This visitor has had their share of Workers AI, but not yet a few more
	 * turns (`WISP_BACKUP_TURNS`): the free backups still answer them (they cost
	 * no neurons).
	 */
	const overflow =
		!plan.ok &&
		plan.code === "visitor_limit" &&
		!!usage &&
		withoutCharge(usage.visitor, reserve).turns < budget.visitorTurns + WISP_BACKUP_TURNS;
	/** Workers AI can't be used for this turn: only the free backups (if any) and the notes answer. */
	const backupOnly =
		!plan.ok &&
		((plan.code === "budget" && (backups.length > 0 || !!spareEars)) ||
			(overflow && backups.length > 0));
	if (!plan.ok && !backupOnly) {
		refund();
		// Typed questions still get an answer, from the notes, at no AI cost.
		if (body.text && !body.audio) {
			const lines = notesAnswer(publication.content, settings, body.text, body.context.path);
			const brief = briefFor(body.text);
			return eventsResponse(notesEvents(lines, plan.code, body.voice, corrected, brief));
		}
		return jsonError(429, plan.code);
	}
	if (backupOnly && body.audio && !spareEars) {
		refund();
		return jsonError(429, plan.ok ? "budget" : plan.code);
	}

	// Typed: the prompt is built once, now, priced, and handed to the brain. Spoken: after listening.
	let messages =
		body.text && !body.audio
			? buildMessages(knowledge, body.context, body.history, body.text, settings)
			: undefined;
	const listenSeconds = body.audio ? audioSeconds(body.audio) : 0;
	const estimate = backupOnly
		? 0
		: listenNeurons(listenSeconds) +
			(messages ? chatNeurons(estimateTokens(promptChars(messages)), generation.maxTokens) : 0);
	// The reserve covers a turn several times over; one that could cost more pays the rest first.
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

	// The studio voice this turn may use, held before it speaks so parallel turns can't all
	// take the same share; planned again from the totals with every earlier hold counted.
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
			// Couldn't hold it: the device voice speaks this turn.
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
		let tokens: TokenUsage | undefined;
		/** Characters Workers AI said (a backup's words cost it nothing). */
		let replyChars = 0;
		/** Studio-voice characters actually sent to Workers AI. */
		let studioChars = 0;
		/** Studio sentences in order; awaited before the turn settles, even when it fails. */
		let speech = Promise.resolve();
		/** Workers AI said the account's allowance is gone during this turn. */
		let quotaHit = false;
		let workersListened = false;
		let workersChatted = false;
		/** A brain was asked: the turn counts. Otherwise (left early, noise, a command) it's given back. */
		let asked = false;
		let question = body.text ?? "";
		let said = 0;
		try {
			if (body.audio) {
				// Whisper on Workers AI, then (once that is spent) the backup ears.
				const listeners: Listener[] = [
					...(backupOnly ? [] : [(audio: string) => transcribe(ai, audio, heardPrompt, signal)]),
					...(spareEars ? [spareEars] : []),
				];
				let heard: string | undefined;
				for (const [n, listen] of listeners.entries()) {
					// The backup ears' allowance is shared too: a turn sent to them counts, even
					// one that turns out to be noise or a command, or that the visitor leaves.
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
				// A spoken command: the browser runs it when it reads the transcript.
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

			// Gemma on Workers AI, then the free backup brains, in order, until one answers.
			const skipPrimary = backupOnly || quotaHit || primaryResting;
			const brains = [...(skipPrimary ? [] : [primary]), ...backups];
			const primaryAt = skipPrimary ? -1 : 0;
			for (const [n, brain] of brains.entries()) {
				const primary = n === primaryAt;
				// A brain that refused a moment ago (on this turn or another) rests.
				if (!primary && !brainReady(brain, brainOptions)) continue;
				const chat = brain.run;
				// The studio voice is Workers AI too: a backup brain's words use the device voice.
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
							// Actions with no sentence are a reply that wasn't: the next brain answers.
							if (index === 0) continue;
							await send({ type: "act", after: index - 1, actions: piece.actions });
							continue;
						}
						if (index >= Math.min(generation.sentences, WISP_LIMITS.sentences)) break;
						const i = index++;
						said = index;
						if (primary) replyChars += piece.text.length;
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
						const release = slots.take();
						/** One deadline from asking for the voice to its first sound. */
						let firstBy = Infinity;
						const audio = release.then(() => {
							if (signal.aborted) return undefined;
							firstBy = Date.now() + SPEECH_FIRST_MS;
							studioChars += spoken.length;
							return startSpeech(ai, spoken, settings.voice.speaker, signal);
						});
						audio.catch(() => {});
						speech = speech.then(async () => {
							const done = await release;
							// Whole: the stream reached its end. A stream that failed part-way
							// says so, and the browser shows that sentence's words.
							let ok = false;
							try {
								// A voice that doesn't start in time is let go (and its stream, if it comes).
								const stream = await within(audio, firstBy - Date.now(), signal);
								if (!stream) {
									audio.then((late) => late?.cancel().catch(() => {})).catch(() => {});
									return;
								}
								const reader = stream.getReader();
								let first = true;
								/** Some sound has come: from here on, only the stall deadline applies. */
								let sounding = false;
								let carry: Uint8Array | undefined;
								for (;;) {
									// A stream that goes quiet ends the sentence as not whole.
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
								}
							} catch (error) {
								if (isQuotaError(error)) quotaHit = true;
							} finally {
								done();
								if (!signal.aborted) await send({ type: "spoken", index: i, ok });
							}
						});
					}
					// A brain that ended without a sentence didn't answer: the next one tries.
					if (said === 0 && !signal.aborted) continue;
					answered = true;
					break;
				} catch (error) {
					if (signal.aborted) return;
					if (primary && isQuotaError(error)) {
						quotaHit = true;
						workersChatted = false;
					}
					// Half an answer stays half (a second brain would start over in another
					// voice): what was said ends the reply.
					if (said > 0) {
						answered = true;
						break;
					}
				}
			}
			if (!answered) {
				if (question && !signal.aborted) {
					// No brain could answer: Wisp's notes do, at no AI cost (or the device's own
					// model, from the prompt sent with them).
					const reason: WispNotesReason =
						quotaHit || backupOnly
							? !plan.ok && plan.code === "visitor_limit"
								? "visitor_limit"
								: "budget"
							: "unavailable";
					const lines = notesAnswer(publication.content, settings, question, body.context.path);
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
			// Details stay out of logs and responses: they may include visitor words.
			if (isQuotaError(error)) quotaHit = true;
			if (!signal.aborted) await send({ type: "error", code: quotaHit ? "budget" : "unavailable" });
			// Sentences still waiting for the studio voice start nothing more.
			abort.abort();
		} finally {
			await speech.catch(() => {});
			await output.catch(() => {});
			await writer.close().catch(() => {});
			if (db && (held || studioHeld || quotaHit)) {
				const chat = !workersChatted
					? 0
					: tokens
						? chatNeurons(tokens.input, tokens.output)
						: chatNeurons(
								estimateTokens(messages ? promptChars(messages) : 0),
								estimateTokens(replyChars + 40),
							);
				const actual = (workersListened ? listenNeurons(listenSeconds) : 0) + chat;
				// What the studio voice really used, less what was held for it up front.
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
