import { CueStream, type Sentence } from "../../lib/wisp/markup";
import type { WispAction, WispContext, WispHistoryItem, WispMood } from "../../lib/wisp/protocol";
import { DEFAULT_WISP_SETTINGS, type WispSettings } from "../../lib/wisp/settings";
import { ActionBudget } from "./actions.server";
import type { ChatRunner } from "./brains.server";
import { generationFor } from "./config.server";
import type { WispKnowledge } from "./knowledge.server";
import { type ChatMessage, buildMessages, canPlay } from "./prompt.server";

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
	/** The prompt, when the caller built it already (to price the turn); built here otherwise. */
	messages?: ChatMessage[];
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
	return /\b4006\b|daily free allocation/i.test(message);
}

/** Reads Workers AI's server-sent events and yields text deltas, whichever shape the model uses. */
export async function* textDeltas(
	stream: ReadableStream<Uint8Array>,
	onUsage?: (usage: TokenUsage) => void,
): AsyncGenerator<string> {
	const decoder = new TextDecoder();
	let buffer = "";
	/** The deltas in the buffer's whole lines; true once the end marker is seen. */
	function* drain(): Generator<string, boolean> {
		let newline: number;
		while ((newline = buffer.indexOf("\n")) >= 0) {
			const line = buffer.slice(0, newline).trim();
			buffer = buffer.slice(newline + 1);
			if (!line.startsWith("data:")) continue;
			const data = line.slice(5).trim();
			if (data === "[DONE]") return true;
			let event: {
				response?: string;
				choices?: { delta?: { content?: string | null } }[];
				usage?: { prompt_tokens?: number; completion_tokens?: number };
			};
			try {
				event = JSON.parse(data);
			} catch {
				// Partial or keep-alive lines are skipped.
				continue;
			}
			if (event.usage && onUsage) {
				onUsage({
					input: Number(event.usage.prompt_tokens) || 0,
					output: Number(event.usage.completion_tokens) || 0,
				});
			}
			const delta = event.response ?? event.choices?.[0]?.delta?.content ?? "";
			if (delta) yield delta;
		}
		return false;
	}
	// Leaving early (the end marker, or the reader stopped) cancels the stream.
	for await (const value of stream) {
		buffer += decoder.decode(value, { stream: true });
		if (yield* drain()) return;
	}
	// At the end, a last line without its newline still counts.
	buffer += `${decoder.decode()}\n`;
	yield* drain();
}

/**
 * Streams Wisp's reply as speakable sentences, each with its validated actions.
 * Stops quietly when `signal` aborts (the visitor interrupted or kept talking).
 */
export async function* streamReply(
	chat: ChatRunner,
	request: ReplyRequest,
): AsyncGenerator<ReplyPiece> {
	const { knowledge, context, history, question, signal, onUsage } = request;
	const settings = request.settings ?? DEFAULT_WISP_SETTINGS;
	const stream = await chat(
		request.messages ?? buildMessages(knowledge, context, history, question, settings),
		generationFor(settings),
		signal,
	);

	const cues = new CueStream();
	const budget = new ActionBudget({ ...settings.features, play: canPlay(settings) }, context.path);
	const toPiece = (sentence: Sentence): ReplyPiece => ({
		kind: "sentence",
		text: sentence.text,
		mood: sentence.mood,
		actions: budget.resolve(sentence.actions, knowledge),
	});

	try {
		for await (const delta of textDeltas(stream, onUsage)) {
			if (signal?.aborted) return;
			for (const sentence of cues.push(delta).sentences) yield toPiece(sentence);
		}
	} catch (error) {
		// The brain broke off: a sentence it had finished still counts (it waits for the next
		// words to be sure it ended); half of one doesn't.
		if (!signal?.aborted) {
			for (const sentence of cues.end().sentences) {
				if (/[.!?…]["'”’)\]]*$/u.test(sentence.text)) yield toPiece(sentence);
			}
		}
		throw error;
	}
	if (signal?.aborted) return;
	const last = cues.end();
	for (const sentence of last.sentences) yield toPiece(sentence);
	const trailing = budget.resolve(last.trailing, knowledge);
	if (trailing.length) yield { kind: "trailing", actions: trailing };
}
