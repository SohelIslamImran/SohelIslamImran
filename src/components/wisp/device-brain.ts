import type { WispBrief } from "../../lib/wisp/protocol";

/**
 * Wisp's last brain: the model some browsers already carry. In desktop Chrome
 * that is Gemini Nano, behind the Prompt API (`LanguageModel`). It answers
 * when no server brain can (the day is spent, or every backup is resting),
 * from the same prompt the server's brains get (`notes.brief`), so Wisp keeps
 * talking in its own voice and with what it knows instead of falling back on
 * its prepared notes. Free, and the conversation never leaves the device.
 *
 * Used only when the model is already on the device (`availability()` is
 * "available"): Wisp never starts its multi-gigabyte download. The prompt's
 * instructions are prefilled once into a base session; each turn forks it
 * (`clone()`), so a turn costs only the conversation and the question. A turn
 * that overflows the context drops the oldest exchanges first.
 *
 * Nothing here runs on browsers without the API: `find()` resolves null.
 */

type Availability = "unavailable" | "downloadable" | "downloading" | "available";

interface PromptMessage {
	role: "system" | "user" | "assistant";
	content: string;
}

interface PromptSession {
	promptStreaming(
		input: string | PromptMessage[],
		options?: { signal?: AbortSignal },
	): ReadableStream<string>;
	clone(options?: { signal?: AbortSignal }): Promise<PromptSession>;
	destroy(): void;
	contextWindow?: number;
	contextUsage?: number;
	measureContextUsage?(
		input: string | PromptMessage[],
		options?: { signal?: AbortSignal },
	): Promise<number>;
}

interface PromptApi {
	availability(options?: object): Promise<Availability>;
	create(options?: object): Promise<PromptSession>;
}

/** The same options for `availability()` and `create()`, as Chrome asks. */
const OPTIONS = {
	expectedInputs: [{ type: "text", languages: ["en"] }],
	expectedOutputs: [{ type: "text", languages: ["en"] }],
} as const;

/**
 * `promise`, or a rejection once `signal` aborts (the model is too slow, or the
 * visitor moved on), even if the model ignores the signal; what arrives after
 * that goes to `late` (a session is destroyed).
 */
function until<T>(promise: Promise<T>, signal: AbortSignal, late?: (value: T) => void): Promise<T> {
	return new Promise<T>((resolve, reject) => {
		const stop = () => reject(signal.reason ?? new DOMException("Aborted", "AbortError"));
		if (signal.aborted) stop();
		signal.addEventListener("abort", stop, { once: true });
		promise.then(
			(value) => {
				signal.removeEventListener("abort", stop);
				if (signal.aborted) late?.(value);
				else resolve(value);
			},
			(error: unknown) => {
				signal.removeEventListener("abort", stop);
				reject(error);
			},
		);
	});
}

function promptApi(): PromptApi | undefined {
	if (typeof self === "undefined") return undefined;
	const api = (self as unknown as { LanguageModel?: PromptApi }).LanguageModel;
	return api && typeof api.availability === "function" ? api : undefined;
}

/** Wisp's instructions, prefilled once; `ready` once the prefill is done. */
interface Base {
	system: string;
	session: Promise<PromptSession>;
	ready?: boolean;
}

export class DeviceBrain {
	#api: PromptApi;
	#base: Base | undefined;
	#disposed = false;

	private constructor(api: PromptApi) {
		this.#api = api;
	}

	/** The device's own model, if it has one ready right now (never downloads one). */
	static async find(): Promise<DeviceBrain | null> {
		const api = promptApi();
		if (!api) return null;
		try {
			return (await api.availability(OPTIONS)) === "available" ? new DeviceBrain(api) : null;
		} catch {
			return null;
		}
	}

	/** Prefills Wisp's instructions once; later turns fork the result. */
	#session(system: string): Promise<PromptSession> {
		if (this.#base?.system !== system) {
			void this.#base?.session.then((old) => old.destroy()).catch(() => {});
			const session = this.#api.create({
				...OPTIONS,
				initialPrompts: [{ role: "system", content: system }],
			});
			const base: Base = { system, session };
			this.#base = base;
			session.then(
				(made) => {
					base.ready = true;
					// Replaced or let go while it was prefilling: nothing will use it.
					if (this.#base !== base) made.destroy();
				},
				() => {
					// A failed prefill is tried again on the next turn.
					if (this.#base === base) this.#base = undefined;
				},
			);
		}
		return this.#base.session;
	}

	/** Lets a prefill go that is taking too long, so the next turn starts a fresh one. */
	#forget(session: Promise<PromptSession>) {
		if (this.#base?.session === session && !this.#base.ready) this.#base = undefined;
	}

	/** Starts prefilling Wisp's instructions before a turn needs them. */
	warm(system: string) {
		this.#session(system).catch(() => {});
	}

	/**
	 * Streams the model's answer to `brief` as text deltas, cues and all (the
	 * caller reads them with `CueStream`). Throws if the model can't answer.
	 */
	async *answer(brief: WispBrief, signal: AbortSignal): AsyncGenerator<string> {
		if (this.#disposed) throw new Error("device brain disposed");
		const prefill = this.#session(brief.system);
		let base: PromptSession;
		try {
			base = await until(prefill, signal);
		} catch (error) {
			if (signal.aborted) this.#forget(prefill);
			throw error;
		}
		const turn = await until(base.clone({ signal }), signal, (late) => late.destroy());
		try {
			const messages = await until(fit(turn, brief.messages, signal), signal);
			const reader = turn.promptStreaming(messages, { signal }).getReader();
			try {
				for (;;) {
					const { done, value } = await until(reader.read(), signal);
					if (done || signal.aborted) return;
					if (value) yield value;
				}
			} finally {
				reader.cancel().catch(() => {});
			}
		} finally {
			turn.destroy();
		}
	}

	/** Frees the model's sessions (Wisp is going away). */
	dispose() {
		this.#disposed = true;
		const base = this.#base;
		this.#base = undefined;
		void base?.session.then((session) => session.destroy()).catch(() => {});
	}
}

/** Drops the oldest exchanges until the conversation fits beside the instructions. */
async function fit(
	session: PromptSession,
	messages: WispBrief["messages"],
	signal: AbortSignal,
): Promise<PromptMessage[]> {
	let kept: PromptMessage[] = [...messages];
	const room = (session.contextWindow ?? Infinity) - (session.contextUsage ?? 0);
	if (!Number.isFinite(room) || !session.measureContextUsage) return kept;
	// Room for the answer too (Wisp's replies are a few sentences).
	const answer = 400;
	while (kept.length > 1 && (await session.measureContextUsage(kept, { signal })) + answer > room) {
		kept = kept.slice(kept[1]?.role === "assistant" ? 2 : 1);
		while (kept.length > 1 && kept[0]?.role === "assistant") kept = kept.slice(1);
	}
	return kept;
}
