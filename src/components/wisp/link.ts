import {
	FRAME_EVENT,
	FRAME_SPEECH,
	FrameReader,
	PASS_HEADER,
	parseWispEvent,
	type WispContext,
	type WispErrorCode,
	type WispEvent,
	type WispHistoryItem,
	type WispPassConfig,
	type WispPassGrant,
} from "../../lib/wisp/protocol";

let turnstileModule: Promise<typeof import("./turnstile") | null> | undefined;

/** The Turnstile loader, fetched once when a visitor is about to talk (or null offline). */
function loadTurnstile() {
	turnstileModule ??= import("./turnstile").catch(() => {
		turnstileModule = undefined;
		return null;
	});
	return turnstileModule;
}

export interface TurnBody {
	text?: string;
	audio?: string;
	history: WispHistoryItem[];
	context: WispContext;
	voice: boolean;
	/** This device speaks with its own on-device voice (words only, please). */
	local?: boolean;
}

export interface TurnHandlers {
	onEvent: (event: WispEvent) => void;
	onSpeech: (index: number, pcm: Uint8Array) => void;
}

/** How a turn ended. `ok` means the stream completed (it may still carry an error event). */
export type TurnOutcome = "ok" | "aborted" | WispErrorCode;

/** Renew a little before the pass expires, so a turn never carries a stale one. */
const PASS_MARGIN_MS = 60_000;

/**
 * The browser end of Wisp's API: one short request per turn, plus the pass
 * that proves the visitor passed the bot check.
 */
export class TurnClient {
	#pass: { value: string; expires: number } | undefined;
	#getting: Promise<string | undefined> | undefined;
	#config: Promise<WispPassConfig | undefined> | undefined;

	#loadConfig(): Promise<WispPassConfig | undefined> {
		this.#config ??= fetch("/api/wisp/pass", { headers: { Accept: "application/json" } })
			.then((response) => (response.ok ? (response.json() as Promise<WispPassConfig>) : undefined))
			.catch(() => undefined)
			.then((config) => {
				if (!config) this.#config = undefined;
				return config;
			});
		return this.#config;
	}

	/** Warm up before the first turn: fetch the config, Turnstile, and a pass. */
	prepare() {
		void this.#loadConfig().then((config) => {
			// The Turnstile loader is its own small chunk: only visitors about to talk need it.
			if (config?.siteKey) void loadTurnstile().then((turnstile) => turnstile?.preloadTurnstile());
		});
	}

	/** Resolves a valid pass, or undefined when one can't be had (bot check failed, misconfigured). */
	ensurePass(): Promise<string | undefined> {
		const pass = this.#pass;
		if (pass && pass.expires - PASS_MARGIN_MS > Date.now()) return Promise.resolve(pass.value);
		this.#getting ??= this.#fetchPass().finally(() => {
			this.#getting = undefined;
		});
		return this.#getting;
	}

	async #fetchPass(): Promise<string | undefined> {
		const config = await this.#loadConfig();
		if (!config) return undefined;
		let token: string | undefined;
		if (config.siteKey) {
			try {
				const turnstile = await loadTurnstile();
				if (!turnstile) return undefined;
				token = await turnstile.turnstileToken(config.siteKey);
			} catch {
				return undefined;
			}
		}
		try {
			const response = await fetch("/api/wisp/pass", {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify(token ? { token } : {}),
			});
			if (!response.ok) return undefined;
			const grant = (await response.json()) as WispPassGrant;
			this.#pass = { value: grant.pass, expires: Date.now() + grant.expiresIn * 1000 };
			return grant.pass;
		} catch {
			return undefined;
		}
	}

	/** Runs one turn, streaming events and speech to `handlers`. */
	async turn(body: TurnBody, handlers: TurnHandlers, signal: AbortSignal): Promise<TurnOutcome> {
		for (let attempt = 0; attempt < 2; attempt++) {
			const pass = await this.ensurePass();
			if (signal.aborted) return "aborted";
			if (!pass) return "pass_required";
			let response: Response;
			try {
				response = await fetch("/api/wisp/turn", {
					method: "POST",
					headers: { "Content-Type": "application/json", [PASS_HEADER]: pass },
					body: JSON.stringify(body),
					signal,
				});
			} catch {
				return signal.aborted ? "aborted" : "unavailable";
			}
			if (response.status === 401) {
				// Expired or bound to an old IP (the visitor changed networks): one fresh check.
				this.#pass = undefined;
				continue;
			}
			if (!response.ok || !response.body) {
				const error = (await response.json().catch(() => undefined)) as
					{ code?: WispErrorCode } | undefined;
				return error?.code ?? "unavailable";
			}
			const reader = response.body.getReader();
			const frames = new FrameReader();
			const decoder = new TextDecoder();
			try {
				for (;;) {
					const { done, value } = await reader.read();
					if (done) break;
					for (const frame of frames.push(value)) {
						if (frame.kind === FRAME_EVENT) {
							const event = parseWispEvent(decoder.decode(frame.payload));
							if (event) handlers.onEvent(event);
						} else if (frame.kind === FRAME_SPEECH && frame.payload.length > 1) {
							handlers.onSpeech(frame.payload[0]!, frame.payload.subarray(1));
						}
					}
				}
			} catch {
				return signal.aborted ? "aborted" : "unavailable";
			}
			return "ok";
		}
		return "pass_required";
	}
}
