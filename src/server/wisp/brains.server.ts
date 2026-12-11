import type { WispSettings } from "../../lib/wisp/settings";
import {
	PAID_ONLY_COUNTRIES,
	WISP_BACKUP_BRAINS,
	WISP_BACKUP_EARS,
	WISP_BRAIN_PATIENCE,
	WISP_BRAIN_REST,
	WISP_MODELS,
} from "./config.server";
import type { ChatMessage } from "./prompt.server";

/**
 * Where Wisp's answers come from. Cloudflare's Workers AI first (Gemma, within
 * the free daily allocation), then free backup brains that speak the OpenAI
 * chat format (`WISP_BACKUP_BRAINS`): Gemma on Google AI Studio and on
 * OpenRouter, then Groq's gpt-oss. Each needs its own key as a Worker secret;
 * a brain without a key is skipped. The CMS switch `features.backupBrains`
 * turns them all off. After every brain, Wisp's notes still answer, and a
 * browser with its own model (Chrome's built-in Gemini Nano) can answer from
 * the same prompt (`notes.brief`, `components/wisp/device-brain.ts`).
 *
 * Every brain is held to `WISP_BRAIN_PATIENCE`: one that is slow to start or
 * stalls is given up on, so the next can answer while the visitor still
 * waits. One that refuses (rate limit, bad key, outage) or stalls rests for a
 * while (`BrainHealth`), so later turns go straight to one that answers. The
 * rest is kept in the isolate's memory: cheap, and forgotten when it ends.
 *
 * Nothing here logs what is sent: questions go to the brain and nowhere else.
 */

export interface Generation {
	maxTokens: number;
	temperature: number;
}

/** Streams a chat reply as server-sent events (Workers AI or OpenAI shape; `textDeltas` reads both). */
export type ChatRunner = (
	messages: ChatMessage[],
	generation: Generation,
	signal?: AbortSignal,
) => Promise<ReadableStream<Uint8Array>>;

/** A brain Wisp can ask, by name; brains in one `pool` share a provider's allowance. */
export interface Brain {
	name: string;
	pool: string;
	run: ChatRunner;
}

export type Secrets = Partial<
	Record<"GOOGLE_AI_API_KEY" | "GROQ_API_KEY" | "OPENROUTER_API_KEY", string>
>;

/** A brain refused (rate limit, outage, bad key) or stalled. The next one is tried. */
export class BrainError extends Error {
	readonly status: number | undefined;
	/** Milliseconds the service asked Wisp to wait (Retry-After). */
	readonly retryAfterMs: number | undefined;
	constructor(message: string, status?: number, retryAfterMs?: number) {
		super(message);
		this.status = status;
		this.retryAfterMs = retryAfterMs;
	}
}

/** Retry-After as milliseconds: seconds or an HTTP date. */
export function retryAfterMs(raw: string | null, now = Date.now()): number | undefined {
	const value = raw?.trim();
	if (!value) return undefined;
	const seconds = Number(value);
	if (Number.isFinite(seconds)) return Math.max(0, seconds * 1000);
	const at = Date.parse(value);
	return Number.isFinite(at) ? Math.max(0, at - now) : undefined;
}

/** How long a brain rests after `error`, or 0 when it should not (Wisp gave up on the turn). */
export function restFor(error: unknown): number {
	const rest = WISP_BRAIN_REST;
	if (!(error instanceof BrainError)) return rest.failedMs;
	if (error.status === 429) {
		const asked = error.retryAfterMs ?? rest.limitedMs;
		return Math.min(rest.maxMs, Math.max(rest.minMs, asked));
	}
	if (error.status === 401 || error.status === 402 || error.status === 403) return rest.refusedMs;
	return rest.failedMs;
}

/**
 * Which brains are resting, and until when. One per isolate by default, so a
 * refusal one visitor met spares the next visitor the wait.
 */
export class BrainHealth {
	/** `since` orders rests against calls (`mark`); the clock only says when they end. */
	#rests = new Map<string, { until: number; since: number }>();
	#sequence = 0;

	/** A point in this health's history: a call's start, for `recovered`. */
	mark(): number {
		return this.#sequence;
	}

	ready(pool: string, now: number): boolean {
		const rest = this.#rests.get(pool);
		if (rest === undefined) return true;
		if (rest.until > now) return false;
		this.#rests.delete(pool);
		return true;
	}

	rest(pool: string, ms: number, now: number) {
		if (ms <= 0) return;
		const until = Math.max(this.#rests.get(pool)?.until ?? 0, now + ms);
		this.#rests.set(pool, { until, since: ++this.#sequence });
	}

	/** A call begun at `mark` answered well: rests set before it are over, newer ones stand. */
	recovered(pool: string, mark: number) {
		const rest = this.#rests.get(pool);
		if (rest && rest.since <= mark) this.#rests.delete(pool);
	}
}

/** What one server-sent line from a brain holds. */
interface Seen {
	/** Words for the visitor. */
	words?: boolean;
	/** Words or reasoning: the brain is working, not just keeping the line open. */
	progress?: boolean;
	/** The stream's end marker. */
	done?: boolean;
	/** The service refused part-way (OpenRouter sends a 200, then an error event). */
	error?: BrainError;
}

function present(value: unknown): boolean {
	return typeof value === "string" && value.trim().length > 0;
}

/** Reads one SSE line in the Workers AI or OpenAI shape (`textDeltas` reads the words). */
export function seeLine(line: string, name: string): Seen {
	if (!line.startsWith("data:")) return {};
	const data = line.slice(5).trim();
	if (data === "[DONE]") return { done: true };
	let event: {
		response?: unknown;
		choices?: { delta?: { content?: unknown; reasoning?: unknown; reasoning_content?: unknown } }[];
		error?: { message?: unknown; code?: unknown; status?: unknown } | string;
	};
	try {
		event = JSON.parse(data);
	} catch {
		return {};
	}
	if (event?.error) {
		const error = typeof event.error === "object" ? event.error : {};
		const status = [error.code, error.status].map(Number).find((n) => n >= 400 && n < 600);
		return { error: new BrainError(`${name} refused mid-stream`, status) };
	}
	const delta = event?.choices?.[0]?.delta;
	const words = present(event?.response) || present(delta?.content);
	return {
		words,
		progress: words || present(delta?.reasoning) || present(delta?.reasoning_content),
	};
}

const sharedHealth = new BrainHealth();

/**
 * Holds `run` to the patience limits: no first words (or reasoning) within
 * `firstMs`, or a gap longer than `stallMs` between them, ends its stream
 * with a `BrainError`; keep-alive lines don't count. A refusal part-way (an
 * SSE error event) or a stream that ends without a word fails the same way,
 * so the next brain answers. A failure rests its pool; a stream that ends
 * well clears it. The visitor leaving (`signal`) rests nothing.
 */
export function guarded(
	brain: Brain,
	health: BrainHealth,
	now: () => number,
	patience: { firstMs: number; stallMs: number } = WISP_BRAIN_PATIENCE,
): ChatRunner {
	return async (messages, generation, signal) => {
		const startedAt = health.mark();
		const upstream = new AbortController();
		const stalled = new BrainError(`${brain.name} stalled`);
		let expire = () => {};
		// Rejects once the brain is too slow or the visitor leaves: raced against every
		// wait, so even a service that ignores the abort can't hold the turn.
		const expired = new Promise<never>((_, reject) => {
			expire = () => reject(stalled);
		});
		expired.catch(() => {});
		const leave = () => {
			expire();
			upstream.abort();
		};
		signal?.addEventListener("abort", leave, { once: true });
		if (signal?.aborted) leave();
		let timer: ReturnType<typeof setTimeout> | undefined;
		const arm = (ms: number) => {
			clearTimeout(timer);
			timer = setTimeout(() => {
				expire();
				upstream.abort();
			}, ms);
		};
		const finish = () => {
			clearTimeout(timer);
			signal?.removeEventListener("abort", leave);
		};
		const fail = (error: unknown): unknown => {
			finish();
			upstream.abort();
			if (!signal?.aborted) health.rest(brain.pool, restFor(error), now());
			return error;
		};
		arm(patience.firstMs);
		let source: ReadableStream<Uint8Array>;
		const started = brain.run(messages, generation, upstream.signal);
		try {
			source = await Promise.race([started, expired]);
		} catch (error) {
			// A stream that turns up after Wisp gave up is closed, freeing its connection.
			started.then((late) => late.cancel().catch(() => {})).catch(() => {});
			throw fail(error);
		}
		const reader = source.getReader();
		/** The reader stopped early (enough sentences, or the visitor left): nothing failed. */
		let cancelled = false;
		const decoder = new TextDecoder();
		let pending = "";
		let spoke = false;
		const silent = () => new BrainError(`${brain.name} said nothing`);
		/** A failure found after words in the same chunk: those words go first. */
		let failure: BrainError | undefined;
		const encoder = new TextEncoder();
		/**
		 * Reads the lines a chunk completes (`lines`, passed on whole: each byte once,
		 * and a line split across chunks only once it is complete), whether the brain
		 * made progress, and a refusal (`lines` then holds what came before it).
		 */
		const look = (text: string): { progress: boolean; lines: string; error?: BrainError } => {
			pending += text;
			let progress = false;
			let lines = "";
			let newline: number;
			while ((newline = pending.indexOf("\n")) >= 0) {
				const line = pending.slice(0, newline + 1);
				const seen = seeLine(line.trim(), brain.name);
				pending = pending.slice(newline + 1);
				const error = seen.error ?? (seen.done && !spoke ? silent() : undefined);
				if (error) return { progress, lines, error };
				spoke ||= !!seen.words;
				progress ||= !!seen.progress;
				lines += line;
			}
			return { progress, lines };
		};
		return new ReadableStream<Uint8Array>({
			async pull(controller) {
				const stop = (error: unknown) => {
					reader.cancel().catch(() => {});
					controller.error(fail(error));
				};
				if (failure) {
					stop(failure);
					return;
				}
				// Read until there is a whole line to pass on (a pull must enqueue, close or fail).
				for (;;) {
					let result: Awaited<ReturnType<typeof reader.read>>;
					try {
						result = await Promise.race([reader.read(), expired]);
					} catch (error) {
						if (!cancelled) stop(error);
						return;
					}
					if (cancelled) return;
					// At the end, a last line without its newline still counts.
					const { progress, lines, error } = look(
						result.done ? `${decoder.decode()}\n` : decoder.decode(result.value, { stream: true }),
					);
					if (error) {
						if (!lines) {
							stop(error);
							return;
						}
						// Pass on what came before the refusal, then fail on the next read
						// (an errored stream drops whatever is still queued).
						failure = error;
						controller.enqueue(encoder.encode(lines));
						return;
					}
					if (result.done) {
						if (!spoke) {
							stop(silent());
							return;
						}
						finish();
						health.recovered(brain.pool, startedAt);
						if (lines) controller.enqueue(encoder.encode(lines));
						controller.close();
						return;
					}
					if (progress) arm(patience.stallMs);
					if (lines) {
						controller.enqueue(encoder.encode(lines));
						return;
					}
				}
			},
			cancel(reason) {
				cancelled = true;
				finish();
				upstream.abort();
				return reader.cancel(reason).catch(() => {});
			},
		});
	};
}

export function workersChat(ai: Pick<Ai, "run">): ChatRunner {
	return async (messages, generation, signal) =>
		(await ai.run(
			WISP_MODELS.chat,
			{
				messages,
				stream: true,
				max_tokens: generation.maxTokens,
				temperature: generation.temperature,
				chat_template_kwargs: { enable_thinking: false },
			} as never,
			signal ? { signal } : undefined,
		)) as unknown as ReadableStream<Uint8Array>;
}

/**
 * Gemma has no system role: its instructions go at the top of the first
 * visitor message instead (Google's own advice for Gemma).
 */
export function foldSystem(messages: ChatMessage[]): ChatMessage[] {
	const system = messages
		.filter((m) => m.role === "system")
		.map((m) => m.content)
		.join("\n\n");
	const rest = messages.filter((m) => m.role !== "system");
	if (!system) return rest;
	if (rest[0]?.role === "user") {
		return [{ role: "user", content: `${system}\n\n${rest[0].content}` }, ...rest.slice(1)];
	}
	return [{ role: "user", content: system }, ...rest];
}

type BackupBrain = (typeof WISP_BACKUP_BRAINS)[number];

function openAiChat(brain: BackupBrain, key: string, fetcher: typeof fetch): ChatRunner {
	return async (messages, generation, signal) => {
		const response = await fetcher(brain.url, {
			method: "POST",
			headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
			body: JSON.stringify({
				model: brain.model,
				messages: brain.noSystemRole ? foldSystem(messages) : messages,
				stream: true,
				// Reasoning models spend part of the allowance thinking before they answer.
				max_tokens: generation.maxTokens * brain.tokenFactor,
				temperature: generation.temperature,
				...brain.extra,
			}),
			signal,
		});
		if (!response.ok || !response.body) {
			await response.body?.cancel().catch(() => {});
			throw new BrainError(
				`${brain.name} ${response.status}`,
				response.status,
				retryAfterMs(response.headers.get("Retry-After")),
			);
		}
		return response.body;
	};
}

export interface BrainOptions {
	fetcher?: typeof fetch;
	/** The visitor's country (`request.cf.country`), for brains whose free tier excludes it. */
	country?: string | undefined;
	health?: BrainHealth;
	now?: () => number;
}

/** Gemma on Workers AI, held to the same patience as the backups. */
export function primaryBrain(ai: Pick<Ai, "run">, options: BrainOptions = {}): Brain {
	const brain = { name: "workers-ai", pool: "workers-ai", run: workersChat(ai) };
	return { ...brain, run: guarded(brain, options.health ?? sharedHealth, options.now ?? Date.now) };
}

/** Whether a brain is resting right now (it refused or stalled a moment ago). */
export function brainReady(brain: Brain, options: BrainOptions = {}): boolean {
	return (options.health ?? sharedHealth).ready(brain.pool, (options.now ?? Date.now)());
}

/** The backup brains this Worker can use for this visitor right now, in order. */
export function backupBrains(
	env: Secrets,
	settings: WispSettings,
	options: BrainOptions = {},
): Brain[] {
	if (!settings.features.backupBrains) return [];
	const health = options.health ?? sharedHealth;
	const now = options.now ?? Date.now;
	// Unknown counts as near: a free tier that excludes some countries is used only
	// where the visitor is known to be outside them.
	const country = options.country?.toUpperCase();
	const near = !country || country === "XX" || country === "T1" || PAID_ONLY_COUNTRIES.has(country);
	return WISP_BACKUP_BRAINS.flatMap((config) => {
		const key = env[config.key];
		if (!key || (near && config.paidOnlyNear) || !health.ready(config.pool, now())) return [];
		const brain = {
			name: config.name,
			pool: config.pool,
			run: openAiChat(config, key, options.fetcher ?? fetch),
		};
		return [{ ...brain, run: guarded(brain, health, now) }];
	});
}

/** Transcribes a base64 WAV utterance (returns the text). */
export type Listener = (audio: string, signal?: AbortSignal) => Promise<string>;

/**
 * Groq's free Whisper: the ears for devices that can't listen on their own,
 * once Workers AI is spent. Undefined without a key or with backups off.
 */
export function backupEars(
	env: Secrets,
	settings: WispSettings,
	fetcher: typeof fetch = fetch,
	/** What to expect: the names, and what Wisp just said (`listeningPrompt`). */
	prompt = "Wisp",
): Listener | undefined {
	const key = env[WISP_BACKUP_EARS.key];
	if (!key || !settings.features.backupBrains) return undefined;
	return async (audio, signal) => {
		const form = new FormData();
		const bytes = Uint8Array.from(atob(audio), (c) => c.charCodeAt(0));
		form.append("file", new Blob([bytes], { type: "audio/wav" }), "turn.wav");
		form.append("model", WISP_BACKUP_EARS.model);
		form.append("language", "en");
		// The names Wisp hears most, and what it just said, as Workers AI's Whisper gets them too.
		form.append("prompt", prompt);
		form.append("temperature", "0");
		form.append("response_format", "json");
		const response = await fetcher(WISP_BACKUP_EARS.url, {
			method: "POST",
			headers: { Authorization: `Bearer ${key}` },
			body: form,
			signal,
		});
		if (!response.ok) throw new BrainError(`ears ${response.status}`);
		const result = (await response.json()) as { text?: unknown };
		return typeof result.text === "string" ? result.text.replace(/\s+/g, " ").trim() : "";
	};
}
