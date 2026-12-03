import { CueStream, type Sentence } from "../../lib/wisp/markup";
import type { WispAction, WispContext, WispHistoryItem, WispMood } from "../../lib/wisp/protocol";
import { DEFAULT_WISP_SETTINGS, type WispSettings } from "../../lib/wisp/settings";
import { ActionBudget } from "./actions.server";
import { WISP_MODELS, generationFor } from "./config.server";
import type { WispKnowledge } from "./knowledge.server";
import { buildMessages } from "./prompt.server";

export type ReplyPiece =
	| { kind: "sentence"; text: string; mood: WispMood; actions: WispAction[] }
	/** Actions written after the last sentence: they fire when Wisp finishes speaking. */
	| { kind: "trailing"; actions: WispAction[] };

export interface ReplyRequest {
	knowledge: WispKnowledge;
	context: WispContext;
	history: readonly WispHistoryItem[];
	question: string;
	/** The CMS settings (tone, length, guidance, extra knowledge, allowed actions). */
	settings?: WispSettings;
	signal?: AbortSignal;
	/** Token counts, when the model reports them (used for budget accounting). */
	onUsage?: (usage: TokenUsage) => void;
}

export interface TokenUsage {
	input: number;
	output: number;
}

/**
 * Workers AI refuses with error 4006 once the account's daily allocation is
 * spent; Wisp then says it needs a nap instead of claiming to be offline.
 */
export function isQuotaError(error: unknown): boolean {
	const message = error instanceof Error ? error.message : String(error);
	return /\b4006\b|daily free allocation|neurons/i.test(message);
}

/** Reads Workers AI's server-sent events and yields text deltas, whichever shape the model uses. */
export async function* textDeltas(
	stream: ReadableStream<Uint8Array>,
	onUsage?: (usage: TokenUsage) => void,
): AsyncGenerator<string> {
	const reader = stream.getReader();
	const decoder = new TextDecoder();
	let buffer = "";
	try {
		for (;;) {
			const { done, value } = await reader.read();
			if (done) break;
			buffer += decoder.decode(value, { stream: true });
			let newline: number;
			while ((newline = buffer.indexOf("\n")) >= 0) {
				const line = buffer.slice(0, newline).trim();
				buffer = buffer.slice(newline + 1);
				if (!line.startsWith("data:")) continue;
				const data = line.slice(5).trim();
				if (data === "[DONE]") return;
				try {
					const event = JSON.parse(data) as {
						response?: string;
						choices?: { delta?: { content?: string | null } }[];
						usage?: { prompt_tokens?: number; completion_tokens?: number };
					};
					if (event.usage && onUsage) {
						onUsage({
							input: Number(event.usage.prompt_tokens) || 0,
							output: Number(event.usage.completion_tokens) || 0,
						});
					}
					const delta = event.response ?? event.choices?.[0]?.delta?.content ?? "";
					if (delta) yield delta;
				} catch {
					// Partial or keep-alive lines are skipped.
				}
			}
		}
	} finally {
		reader.cancel().catch(() => {});
	}
}

/**
 * Streams Wisp's reply as speakable sentences, each with its validated actions.
 * Stops quietly when `signal` aborts (the visitor interrupted or kept talking).
 */
export async function* streamReply(
	ai: Pick<Ai, "run">,
	request: ReplyRequest,
): AsyncGenerator<ReplyPiece> {
	const { knowledge, context, history, question, signal, onUsage } = request;
	const settings = request.settings ?? DEFAULT_WISP_SETTINGS;
	const generation = generationFor(settings);
	const stream = (await ai.run(
		WISP_MODELS.chat,
		{
			messages: buildMessages(knowledge, context, history, question, settings),
			stream: true,
			max_tokens: generation.maxTokens,
			temperature: generation.temperature,
			chat_template_kwargs: { enable_thinking: false },
		} as never,
		signal ? { signal } : undefined,
	)) as unknown as ReadableStream<Uint8Array>;

	const cues = new CueStream();
	const budget = new ActionBudget(settings.features);
	const toPiece = (sentence: Sentence): ReplyPiece => ({
		kind: "sentence",
		text: sentence.text,
		mood: sentence.mood,
		actions: budget.resolve(sentence.actions, knowledge),
	});

	for await (const delta of textDeltas(stream, onUsage)) {
		if (signal?.aborted) return;
		for (const sentence of cues.push(delta).sentences) yield toPiece(sentence);
	}
	if (signal?.aborted) return;
	const last = cues.end();
	for (const sentence of last.sentences) yield toPiece(sentence);
	const trailing = budget.resolve(last.trailing, knowledge);
	if (trailing.length) yield { kind: "trailing", actions: trailing };
}
