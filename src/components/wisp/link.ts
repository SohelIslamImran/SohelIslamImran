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

const PROOF_TIMEOUT_MS = 20_000;

async function solve(challenge: string, bits: number): Promise<string | undefined> {
	try {
		const worker = new Worker(new URL("./proof.worker.ts", import.meta.url), { type: "module" });
		return await new Promise<string | undefined>((resolve) => {
			const timer = setTimeout(() => finish(undefined), PROOF_TIMEOUT_MS);
			const finish = (nonce: string | undefined) => {
				clearTimeout(timer);
				worker.terminate();
				resolve(nonce);
			};
			worker.onmessage = ({ data }: MessageEvent<string | null>) => finish(data ?? undefined);
			worker.onerror = () => finish(undefined);
			worker.postMessage({ challenge, bits });
		});
	} catch {
		const { searchProof } = await import("../../lib/wisp/proof");
		for (let start = 0; start < 1 << 26; start += 20_000) {
			const nonce = searchProof(challenge, bits, start, 20_000);
			if (nonce !== undefined) return nonce;
			await new Promise((resolve) => setTimeout(resolve, 0));
		}
		return undefined;
	}
}

export interface TurnBody {
	text?: string;
	audio?: string;
	history: WispHistoryItem[];
	context: WispContext;
	voice: boolean;
	local?: boolean;
	heard?: boolean;
	speculative?: boolean;
	thinks?: boolean;
}

export interface TurnHandlers {
	onEvent: (event: WispEvent) => void;
	onSpeech: (index: number, pcm: Uint8Array) => void;
}

export type TurnOutcome = "ok" | "cut" | "aborted" | WispErrorCode;

const PASS_MARGIN_MS = 60_000;

export class TurnClient {
	#pass: { value: string; expires: number } | undefined;
	#getting: Promise<string | undefined> | undefined;

	#loadChallenge(): Promise<WispPassConfig | undefined> {
		return fetch("/api/wisp/pass", { headers: { Accept: "application/json" } })
			.then((response) => (response.ok ? (response.json() as Promise<WispPassConfig>) : undefined))
			.catch(() => undefined);
	}

	prepare() {
		void this.ensurePass();
	}

	ensurePass(): Promise<string | undefined> {
		const pass = this.#pass;
		if (pass && pass.expires - PASS_MARGIN_MS > Date.now()) return Promise.resolve(pass.value);
		this.#getting ??= this.#fetchPass().finally(() => {
			this.#getting = undefined;
		});
		return this.#getting;
	}

	async #fetchPass(): Promise<string | undefined> {
		const config = await this.#loadChallenge();
		if (!config) return undefined;
		let proof: { challenge: string; nonce: string } | undefined;
		if (config.challenge) {
			const nonce = await solve(config.challenge, config.bits);
			if (!nonce) return undefined;
			proof = { challenge: config.challenge, nonce };
		}
		try {
			const response = await fetch("/api/wisp/pass", {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify(proof ?? {}),
			});
			if (!response.ok) return undefined;
			const grant = (await response.json()) as WispPassGrant;
			this.#pass = { value: grant.pass, expires: Date.now() + grant.expiresIn * 1000 };
			return grant.pass;
		} catch {
			return undefined;
		}
	}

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
			let ended = false;
			try {
				for (;;) {
					const { done, value } = await reader.read();
					if (done) break;
					for (const frame of frames.push(value)) {
						if (frame.kind === FRAME_EVENT) {
							const event = parseWispEvent(decoder.decode(frame.payload));
							if (event?.type === "done" || event?.type === "error") ended = true;
							if (event) handlers.onEvent(event);
						} else if (frame.kind === FRAME_SPEECH && frame.payload.length > 1) {
							handlers.onSpeech(frame.payload[0]!, frame.payload.subarray(1));
						}
					}
				}
			} catch {
				return signal.aborted ? "aborted" : ended ? "ok" : "cut";
			}
			return ended ? "ok" : "cut";
		}
		return "pass_required";
	}
}
