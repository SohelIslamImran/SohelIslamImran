import type { WispSettings } from "../../lib/wisp/settings";
import { WISP_BACKUP_BRAINS, WISP_BACKUP_EARS, WISP_MODELS } from "./config.server";
import type { ChatMessage } from "./prompt.server";

/**
 * Where Wisp's answers come from. Cloudflare's Workers AI first (Gemma, within
 * the free daily allocation), then, only once that is spent, free backup
 * brains that speak the OpenAI chat format (`WISP_BACKUP_BRAINS`): Gemma on
 * Google AI Studio, then Groq. Each needs its own key as a Worker secret; a
 * brain without a key is skipped. The CMS switch `features.backupBrains`
 * turns them all off. After every brain, Wisp's notes still answer.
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

export type Secrets = Partial<Record<"GOOGLE_AI_API_KEY" | "GROQ_API_KEY", string>>;

/** A backup brain refused (rate limit, outage, bad key). The next one is tried. */
export class BrainError extends Error {}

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

type Brain = (typeof WISP_BACKUP_BRAINS)[number];

function openAiChat(brain: Brain, key: string, fetcher: typeof fetch): ChatRunner {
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
			throw new BrainError(`${brain.name} ${response.status}`);
		}
		return response.body;
	};
}

/** The backup brains this Worker can use right now, in order. */
export function backupBrains(
	env: Secrets,
	settings: WispSettings,
	fetcher: typeof fetch = fetch,
): ChatRunner[] {
	if (!settings.features.backupBrains) return [];
	return WISP_BACKUP_BRAINS.flatMap((brain) => {
		const key = env[brain.key];
		return key ? [openAiChat(brain, key, fetcher)] : [];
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
