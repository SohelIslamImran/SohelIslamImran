import {
	LOCAL_EARS_STORAGE_BYTES,
	fixNames,
	localEarsAllowed,
	readLocalEarsManifest,
} from "../../lib/wisp/moonshine";
import type { WispDeviceEars } from "../../lib/wisp/settings";
import {
	WHISTLE_KEYWORDS,
	WHISTLE_STORAGE_BYTES,
	readWhistleManifest,
} from "../../lib/wisp/whistle";
import { ASSET_ROOT, deviceTraits, dropOldCaches, fillCache } from "./asset-cache";
import type { EarsReply, EarsRequest } from "./local-ears.worker";
import type { WhistleRequest } from "./whistle-ears.worker";

/**
 * Wisp's on-device ears, in a worker, so a capable visitor's device turns
 * their speech into words itself on a day the server can't listen. Only the
 * words go to Wisp's server; the audio never leaves the device, and it costs
 * no AI allowance. The CMS picks the recogniser: Moonshine Base (Useful
 * Sensors, MIT; ~49 MB of gzipped parts, on ONNX Runtime) or Whistle (Cactus,
 * Apache 2.0; ~17 MB, its own engine), compared in `lib/wisp/whistle.ts`.
 *
 * Fetched once, when the microphone opens on such a day (and only when the
 * CMS allows it and the device can take it), unpacked into Cache Storage.
 * Later visits load from disk.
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
/** However short the utterance, an answer later than this means the worker is stuck. */
const HEAR_TIMEOUT_MS = 8_000;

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
	readonly model: WispDeviceEars;
	#state: LocalEarsState = "idle";
	#worker: Worker | undefined;
	#preparing: Promise<void> | undefined;
	#abort = new AbortController();
	#pending = new Map<number, (text: string | null) => void>();
	#ids = 0;
	onStateChange?: (state: LocalEarsState) => void;

	constructor(model: WispDeviceEars = "moonshine") {
		this.model = model;
	}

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
		const storage = this.model === "whistle" ? WHISTLE_STORAGE_BYTES : LOCAL_EARS_STORAGE_BYTES;
		if (slowRecently() || !localEarsAllowed(await deviceTraits(), storage)) {
			this.#setState("unsupported");
			return;
		}
		const signal = this.#abort.signal;
		const started =
			this.model === "whistle"
				? await this.#startWhistle(signal)
				: await this.#startMoonshine(signal);
		if (!started) {
			this.#setState("unsupported");
			return;
		}
		const { worker, request, version } = started;
		this.#worker = worker;
		const loaded = new Promise<boolean>((resolve) => {
			worker.onmessage = ({ data }: MessageEvent<EarsReply>) => {
				if (data.type === "heard") {
					this.#pending.get(data.id)?.(data.text);
					this.#pending.delete(data.id);
				} else resolve(data.type === "loaded");
			};
			worker.onerror = () => {
				resolve(false);
				// It crashed after loading (out of memory, say): what it was hearing comes back empty.
				if (this.#state === "ready") this.#fail();
			};
		});
		worker.postMessage(request);
		if (!(await loaded) || signal.aborted) throw new Error("load failed");
		remember(EARS_READY_KEY, version);
		this.#setState("ready");
	}

	async #manifest(name: string, signal: AbortSignal): Promise<unknown> {
		const response = await fetch(`${ASSET_ROOT}/${name}`, { cache: "no-cache", signal });
		return response.ok ? response.json() : null;
	}

	async #cacheFor(version: string): Promise<{ cache: Cache; cacheName: string; base: string }> {
		const cacheName = `${CACHE_PREFIX}${version}`;
		await dropOldCaches(CACHE_PREFIX, cacheName);
		return {
			cache: await caches.open(cacheName),
			cacheName,
			base: `${location.origin}${ASSET_ROOT}/${version}`,
		};
	}

	async #startMoonshine(signal: AbortSignal) {
		const manifest = readLocalEarsManifest(await this.#manifest("ears.json", signal));
		if (!manifest) return null;
		const { cache, cacheName, base } = await this.#cacheFor(manifest.version);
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
		const request: EarsRequest = {
			type: "load",
			ortBase: `${location.origin}${ASSET_ROOT}/${manifest.ort}/`,
			cacheName,
			model: manifest.model,
			urls,
		};
		return { worker, request, version: manifest.version };
	}

	async #startWhistle(signal: AbortSignal) {
		const manifest = readWhistleManifest(await this.#manifest("whistle.json", signal));
		if (!manifest) return null;
		const { cache, cacheName, base } = await this.#cacheFor(manifest.version);
		const urls = { model: `${base}/whistle.cact`, wasm: `${base}/cactus.wasm` };
		await fillCache(
			cache,
			manifest.version,
			[
				[urls.model, manifest.files["whistle.cact"]],
				[urls.wasm, manifest.files["cactus.wasm"]],
			],
			signal,
			() => this.#setState("downloading"),
		);
		if (signal.aborted) throw new Error("disposed");
		this.#setState("loading");
		const worker = new Worker(new URL("./whistle-ears.worker.ts", import.meta.url), {
			type: "module",
			name: "wisp-ears",
		});
		const request: WhistleRequest = {
			type: "load",
			runtime: `${base}/${manifest.runtime}`,
			cacheName,
			urls,
			keywords: WHISTLE_KEYWORDS,
		};
		return { worker, request, version: manifest.version };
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
			// A worker that never answers is as good as a slow one: the utterance goes elsewhere.
			const timer = setTimeout(
				() => this.#pending.delete(id) && resolve(null),
				Math.max(HEAR_TIMEOUT_MS, speechMs * MAX_WORK_RATIO * 2),
			);
			this.#pending.set(id, (text) => {
				clearTimeout(timer);
				resolve(text);
			});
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

	#fail() {
		this.#setState("failed");
		this.#worker?.terminate();
		this.#worker = undefined;
		this.#settlePending();
	}

	#settlePending() {
		const pending = [...this.#pending.values()];
		this.#pending.clear();
		for (const resolve of pending) resolve(null);
	}

	dispose() {
		this.#abort.abort();
		this.#worker?.terminate();
		this.#worker = undefined;
		this.#settlePending();
	}
}
