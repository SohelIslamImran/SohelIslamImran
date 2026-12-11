import type { WispBrief } from "../../lib/wisp/protocol";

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

const OPTIONS = {
	expectedInputs: [{ type: "text", languages: ["en"] }],
	expectedOutputs: [{ type: "text", languages: ["en"] }],
} as const;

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

	static async find(): Promise<DeviceBrain | null> {
		const api = promptApi();
		if (!api) return null;
		try {
			return (await api.availability(OPTIONS)) === "available" ? new DeviceBrain(api) : null;
		} catch {
			return null;
		}
	}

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
					if (this.#base !== base) made.destroy();
				},
				() => {
					if (this.#base === base) this.#base = undefined;
				},
			);
		}
		return this.#base.session;
	}

	#forget(session: Promise<PromptSession>) {
		if (this.#base?.session === session && !this.#base.ready) this.#base = undefined;
	}

	warm(system: string) {
		this.#session(system).catch(() => {});
	}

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

	dispose() {
		this.#disposed = true;
		const base = this.#base;
		this.#base = undefined;
		void base?.session.then((session) => session.destroy()).catch(() => {});
	}
}

async function fit(
	session: PromptSession,
	messages: WispBrief["messages"],
	signal: AbortSignal,
): Promise<PromptMessage[]> {
	let kept: PromptMessage[] = [...messages];
	const room = (session.contextWindow ?? Infinity) - (session.contextUsage ?? 0);
	if (!Number.isFinite(room) || !session.measureContextUsage) return kept;
	const answer = 400;
	while (kept.length > 1 && (await session.measureContextUsage(kept, { signal })) + answer > room) {
		kept = kept.slice(kept[1]?.role === "assistant" ? 2 : 1);
		while (kept.length > 1 && kept[0]?.role === "assistant") kept = kept.slice(1);
	}
	return kept;
}
