import { fixNames, localEarsAllowed, readLocalEarsManifest } from "../../lib/wisp/moonshine";
import { ASSET_ROOT, deviceTraits, dropOldCaches, fillCache } from "./asset-cache";
import type { EarsReply, EarsRequest } from "./local-ears.worker";

/**
 * Wisp's on-device ears: Moonshine Tiny (Useful Sensors, MIT) in a worker, so
 * a capable visitor's device turns their speech into words itself. Only the
 * words go to Wisp's server; the audio never leaves the device. It also costs
 * no AI allowance, so Wisp can listen on days the allowance is spent.
 *
 * Fetched once, after the visitor's first tap that opens the microphone (and
 * only when the CMS allows it and the device can take it): ~21 MB of gzipped
 * parts, unpacked into Cache Storage. Later visits load from disk.
 */

export type LocalEarsState =
	"idle" | "downloading" | "loading" | "ready" | "failed" | "unsupported";

const CACHE_PREFIX = "wisp-ears-";
/** The ears version this device loaded before: the session may count on it next visit. */
export const EARS_READY_KEY = "wisp.localEars.readyFor";
const SLOW_KEY = "wisp.localEars.slowSince";
const SLOW_RETRY_MS = 30 * 24 * 60 * 60 * 1000;
/** Slower than this (ms of work per ms of speech) and the visitor waits too long for an answer. */
const MAX_WORK_RATIO = 1.5;

function remember(key: string, value: string | null) {
	try {
		if (value === null) localStorage.removeItem(key);
		else localStorage.setItem(key, value);
	} catch {
		// Private mode: decided again next visit.
	}
}

function slowRecently(): boolean {
	try {
		return Date.now() - Number(localStorage.getItem(SLOW_KEY) ?? 0) < SLOW_RETRY_MS;
	} catch {
		return false;
	}
}

export class LocalEars {
	#state: LocalEarsState = "idle";
	#worker: Worker | undefined;
	#preparing: Promise<void> | undefined;
	#abort = new AbortController();
	#pending = new Map<number, (text: string | null) => void>();
	#ids = 0;
	onStateChange?: (state: LocalEarsState) => void;

	get state(): LocalEarsState {
		return this.#state;
	}

	get ready(): boolean {
		return this.#state === "ready";
	}

	/** Still on its way: worth waiting for when nothing else can listen. */
	get coming(): boolean {
		return this.#state === "idle" || this.#state === "downloading" || this.#state === "loading";
	}

	#setState(state: LocalEarsState) {
		this.#state = state;
		this.onStateChange?.(state);
	}

	/** Starts the background download and load. Safe to call more than once. */
	prepare(): Promise<void> {
		this.#preparing ??= this.#prepare().catch(() => {
			if (this.#state !== "unsupported") this.#setState("failed");
			this.#worker?.terminate();
			this.#worker = undefined;
		});
		return this.#preparing;
	}

	/** Resolves with whether the ears are ready, once they are (or never will be). */
	async settled(): Promise<boolean> {
		await this.prepare();
		return this.ready;
	}

	async #prepare() {
		if (slowRecently() || !localEarsAllowed(await deviceTraits())) {
			this.#setState("unsupported");
			return;
		}
		const signal = this.#abort.signal;
		const response = await fetch(`${ASSET_ROOT}/ears.json`, { cache: "no-cache", signal });
		const manifest = response.ok ? readLocalEarsManifest(await response.json()) : null;
		if (!manifest) {
			this.#setState("unsupported");
			return;
		}
		const cacheName = `${CACHE_PREFIX}${manifest.version}`;
		await dropOldCaches(CACHE_PREFIX, cacheName);
		const cache = await caches.open(cacheName);
		const base = `${location.origin}${ASSET_ROOT}/${manifest.version}`;
		const urls = {
			encoder: `${base}/encoder.onnx`,
			decoder: `${base}/decoder.onnx`,
			vocab: `${base}/vocab.json`,
		};
		const { files } = manifest;
		await fillCache(
			cache,
			manifest.version,
			[
				[urls.encoder, files["encoder.onnx"]],
				[urls.decoder, files["decoder.onnx"]],
				[urls.vocab, files["vocab.json"]],
			],
			signal,
			() => this.#setState("downloading"),
		);
		if (signal.aborted) throw new Error("disposed");

		this.#setState("loading");
		const worker = new Worker(new URL("./local-ears.worker.ts", import.meta.url), {
			type: "module",
			name: "wisp-ears",
		});
		this.#worker = worker;
		const loaded = new Promise<boolean>((resolve) => {
			worker.onmessage = ({ data }: MessageEvent<EarsReply>) => {
				if (data.type === "heard") {
					this.#pending.get(data.id)?.(data.text);
					this.#pending.delete(data.id);
				} else resolve(data.type === "loaded");
			};
			worker.onerror = () => resolve(false);
		});
		const request: EarsRequest = {
			type: "load",
			ortBase: `${location.origin}${ASSET_ROOT}/${manifest.ort}/`,
			cacheName,
			urls,
		};
		worker.postMessage(request);
		if (!(await loaded) || signal.aborted) throw new Error("load failed");
		remember(EARS_READY_KEY, manifest.version);
		this.#setState("ready");
	}

	/**
	 * Words for one utterance (16 kHz mono), with Sohel's and Wisp's names put
	 * right; null if the ears couldn't hear. A device that turns out too slow
	 * is remembered, and its later utterances go to the other ears.
	 */
	hear(samples: Float32Array): Promise<string | null> {
		const worker = this.#worker;
		if (!worker || !this.ready) return Promise.resolve(null);
		const id = ++this.#ids;
		const started = performance.now();
		const speechMs = (samples.length / 16) | 0;
		return new Promise<string | null>((resolve) => {
			this.#pending.set(id, resolve);
			const request: EarsRequest = { type: "hear", id, samples };
			worker.postMessage(request, [samples.buffer]);
		}).then((text) => {
			if (performance.now() - started > Math.max(2_500, speechMs * MAX_WORK_RATIO)) {
				remember(SLOW_KEY, String(Date.now()));
				remember(EARS_READY_KEY, null);
				this.#setState("failed");
			}
			return text === null ? null : fixNames(text);
		});
	}

	dispose() {
		this.#abort.abort();
		this.#worker?.terminate();
		this.#worker = undefined;
		for (const resolve of this.#pending.values()) resolve(null);
		this.#pending.clear();
	}
}
