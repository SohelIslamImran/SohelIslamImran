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
export function retryAfterMs(value: string | null, now = Date.now()): number | undefined {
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
	#until = new Map<string, number>();

	ready(pool: string, now: number): boolean {
		const until = this.#until.get(pool);
		if (until === undefined) return true;
		if (until > now) return false;
		this.#until.delete(pool);
		return true;
	}

	rest(pool: string, ms: number, now: number) {
		if (ms <= 0) return;
		this.#until.set(pool, Math.max(this.#until.get(pool) ?? 0, now + ms));
	}

	recovered(pool: string) {
		this.#until.delete(pool);
	}
}

const sharedHealth = new BrainHealth();

/**
 * Holds `run` to the patience limits: no first bytes within `firstMs`, or a
 * gap longer than `stallMs` between pieces, ends its stream with a
 * `BrainError`. A refusal or a stall rests its pool; a stream that ends well
 * clears it. The visitor leaving (`signal`) rests nothing.
 */
export function guarded(
	brain: Brain,
	health: BrainHealth,
	now: () => number,
	patience: { firstMs: number; stallMs: number } = WISP_BRAIN_PATIENCE,
): ChatRunner {
	return async (messages, generation, signal) => {
		const upstream = new AbortController();
		const leave = () => upstream.abort();
		signal?.addEventListener("abort", leave, { once: true });
		const stalled = new BrainError(`${brain.name} stalled`);
		let expire = () => {};
		// Rejects once the brain is too slow: raced against every wait, so even a
		// service that ignores the abort can't hold the turn.
		const expired = new Promise<never>((_, reject) => {
			expire = () => reject(stalled);
		});
		expired.catch(() => {});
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
		try {
			source = await Promise.race([brain.run(messages, generation, upstream.signal), expired]);
		} catch (error) {
			throw fail(error);
		}
		const reader = source.getReader();
		/** The reader stopped early (enough sentences, or the visitor left): nothing failed. */
		let cancelled = false;
		return new ReadableStream<Uint8Array>({
			async pull(controller) {
				let result: Awaited<ReturnType<typeof reader.read>>;
				try {
					result = await Promise.race([reader.read(), expired]);
				} catch (error) {
					if (cancelled) return;
					reader.cancel().catch(() => {});
					controller.error(fail(error));
					return;
				}
				if (cancelled) return;
				if (result.done) {
					finish();
					health.recovered(brain.pool);
					controller.close();
					return;
				}
				arm(patience.stallMs);
				controller.enqueue(result.value);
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
	const near = !!options.country && PAID_ONLY_COUNTRIES.has(options.country.toUpperCase());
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
