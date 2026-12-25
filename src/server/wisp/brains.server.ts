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

export interface Generation {
	maxTokens: number;
	temperature: number;
}

export type ChatRunner = (
	messages: ChatMessage[],
	generation: Generation,
	signal?: AbortSignal,
) => Promise<ReadableStream<Uint8Array>>;

export interface Brain {
	name: string;
	pool: string;
	run: ChatRunner;
}

export type Secrets = Partial<
	Record<"GOOGLE_AI_API_KEY" | "GROQ_API_KEY" | "OPENROUTER_API_KEY" | "WISP_FREE_BACKUPS", string>
>;

export class BrainError extends Error {
	readonly status: number | undefined;
	readonly retryAfterMs: number | undefined;
	constructor(message: string, status?: number, retryAfterMs?: number) {
		super(message);
		this.status = status;
		this.retryAfterMs = retryAfterMs;
	}
}

export function retryAfterMs(raw: string | null, now = Date.now()): number | undefined {
	const value = raw?.trim();
	if (!value) return undefined;
	const seconds = Number(value);
	if (Number.isFinite(seconds)) return Math.max(0, seconds * 1000);
	const at = Date.parse(value);
	return Number.isFinite(at) ? Math.max(0, at - now) : undefined;
}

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

export class BrainHealth {
	#rests = new Map<string, { until: number; since: number }>();
	#sequence = 0;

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

	recovered(pool: string, mark: number) {
		const rest = this.#rests.get(pool);
		if (rest && rest.since <= mark) this.#rests.delete(pool);
	}
}

interface Seen {
	words?: boolean;
	progress?: boolean;
	done?: boolean;
	error?: BrainError;
}

function present(value: unknown): boolean {
	return typeof value === "string" && value.trim().length > 0;
}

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
			started.then((late) => late.cancel().catch(() => {})).catch(() => {});
			throw fail(error);
		}
		const reader = source.getReader();
		let cancelled = false;
		const decoder = new TextDecoder();
		let pending = "";
		let spoke = false;
		const silent = () => new BrainError(`${brain.name} said nothing`);
		let failure: BrainError | undefined;
		const encoder = new TextEncoder();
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
				for (;;) {
					let result: Awaited<ReturnType<typeof reader.read>>;
					try {
						result = await Promise.race([reader.read(), expired]);
					} catch (error) {
						if (!cancelled) stop(error);
						return;
					}
					if (cancelled) return;
					const { progress, lines, error } = look(
						result.done ? `${decoder.decode()}\n` : decoder.decode(result.value, { stream: true }),
					);
					if (error) {
						if (!lines) {
							stop(error);
							return;
						}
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

export function workersChat(ai: Pick<Ai, "run">, model: string = WISP_MODELS.chat): ChatRunner {
	return async (messages, generation, signal) =>
		(await ai.run(
			model,
			{
				messages,
				stream: true,
				max_tokens: generation.maxTokens,
				temperature: generation.temperature,
				...(model === WISP_MODELS.chat && { chat_template_kwargs: { enable_thinking: false } }),
			} as never,
			signal ? { signal } : undefined,
		)) as unknown as ReadableStream<Uint8Array>;
}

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
	country?: string | undefined;
	health?: BrainHealth;
	now?: () => number;
}

export function primaryBrain(
	ai: Pick<Ai, "run">,
	options: BrainOptions = {},
	model: string = WISP_MODELS.chat,
): Brain {
	const brain = {
		name: model === WISP_MODELS.chatLlama ? "workers-ai-llama" : "workers-ai",
		pool: "workers-ai",
		run: workersChat(ai, model),
	};
	return { ...brain, run: guarded(brain, options.health ?? sharedHealth, options.now ?? Date.now) };
}

export function brainReady(brain: Brain, options: BrainOptions = {}): boolean {
	return (options.health ?? sharedHealth).ready(brain.pool, (options.now ?? Date.now)());
}

export function backupBrains(
	env: Secrets,
	settings: WispSettings,
	options: BrainOptions = {},
): Brain[] {
	if (!settings.features.backupBrains || env.WISP_FREE_BACKUPS !== "1") return [];
	const health = options.health ?? sharedHealth;
	const now = options.now ?? Date.now;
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

export type Listener = (audio: string, signal?: AbortSignal) => Promise<string>;

export function backupEars(
	env: Secrets,
	settings: WispSettings,
	fetcher: typeof fetch = fetch,
	prompt = "Wisp",
): Listener | undefined {
	const key = env[WISP_BACKUP_EARS.key];
	if (!key || !settings.features.backupBrains || env.WISP_FREE_BACKUPS !== "1") return undefined;
	return async (audio, signal) => {
		const form = new FormData();
		const bytes = Uint8Array.from(atob(audio), (c) => c.charCodeAt(0));
		form.append("file", new Blob([bytes], { type: "audio/wav" }), "turn.wav");
		form.append("model", WISP_BACKUP_EARS.model);
		form.append("language", "en");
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
