import {
	LOCAL_EARS_STORAGE_BYTES,
	fixNames,
	localEarsAllowed,
	readLocalEarsManifest,
} from "../../lib/wisp/moonshine";
import { readKirinkiManifest, KIRINKI_STORAGE_BYTES } from "../../lib/wisp/kirinki-assets";
import type { KirinkiRequest, KirinkiUrls } from "../../lib/wisp/kirinki";
import type { WispDeviceEars } from "../../lib/wisp/settings";
import {
	WHISTLE_KEYWORDS,
	WHISTLE_STORAGE_BYTES,
	readWhistleManifest,
} from "../../lib/wisp/whistle";
import { ASSET_ROOT, deviceTraits, dropOldCaches, fillCache } from "./asset-cache";
import type { EarsReply, EarsRequest } from "./local-ears.worker";
import type { WhistleRequest } from "./whistle-ears.worker";

export type LocalEarsState =
	"idle" | "downloading" | "loading" | "ready" | "failed" | "unsupported";

const CACHE_PREFIX = "wisp-ears-";
export const EARS_READY_KEY = "wisp.localEars.readyFor";
const SLOW_KEY = "wisp.localEars.slowSince";
const SLOW_RETRY_MS = 30 * 24 * 60 * 60 * 1000;
const MAX_WORK_RATIO = 1.5;
const HEAR_TIMEOUT_MS = 8_000;

function remember(key: string, value: string | null) {
	try {
		if (value === null) localStorage.removeItem(key);
		else localStorage.setItem(key, value);
	} catch {
		void 0;
	}
}

function slowRecently(model: WispDeviceEars): boolean {
	try {
		return Date.now() - Number(localStorage.getItem(SLOW_KEY + ":" + model) ?? 0) < SLOW_RETRY_MS;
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
	progress = 0;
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

	get coming(): boolean {
		return this.#state === "idle" || this.#state === "downloading" || this.#state === "loading";
	}

	#setState(state: LocalEarsState) {
		this.#state = state;
		this.onStateChange?.(state);
	}

	prepare(): Promise<void> {
		this.#preparing ??= this.#prepare().catch(() => {
			if (this.#state !== "unsupported") this.#setState("failed");
			this.#worker?.terminate();
			this.#worker = undefined;
		});
		return this.#preparing;
	}

	async settled(): Promise<boolean> {
		await this.prepare();
		return this.ready;
	}

	async #prepare() {
		const storage =
			this.model === "kirinki"
				? KIRINKI_STORAGE_BYTES
				: this.model === "whistle"
					? WHISTLE_STORAGE_BYTES
					: LOCAL_EARS_STORAGE_BYTES;
		if (slowRecently(this.model) || !localEarsAllowed(await deviceTraits(), storage)) {
			this.#setState("unsupported");
			return;
		}
		const signal = this.#abort.signal;
		const started =
			this.model === "kirinki"
				? await this.#startKirinki(signal)
				: this.model === "whistle"
					? await this.#startWhistle(signal)
					: await this.#startMoonshine(signal);
		if (!started) {
			this.#setState("unsupported");
			return;
		}
		const { worker, request, version } = started;
		this.#worker = worker;
		const loaded = new Promise<boolean>((resolve) => {
			const settle = (ok: boolean) => {
				clearTimeout(timer);
				signal.removeEventListener("abort", cancel);
				resolve(ok);
			};
			const cancel = () => settle(false);
			const timer = setTimeout(cancel, 30000);
			signal.addEventListener("abort", cancel, { once: true });
			worker.onmessage = ({ data }: MessageEvent<EarsReply>) => {
				if (data.type === "heard") {
					this.#pending.get(data.id)?.(data.text);
					this.#pending.delete(data.id);
				} else settle(data.type === "loaded");
			};
			worker.onerror = () => {
				settle(false);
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
		await dropOldCaches(CACHE_PREFIX + this.model + "-", cacheName);
		return {
			cache: await caches.open(cacheName),
			cacheName,
			base: `${location.origin}${ASSET_ROOT}/${version}`,
		};
	}

	async #startKirinki(signal: AbortSignal) {
		const manifest = readKirinkiManifest(await this.#manifest("kirinki.json", signal));
		if (!manifest) return null;
		const { cache, cacheName, base } = await this.#cacheFor(manifest.version);
		const urls = Object.fromEntries(
			Object.keys(manifest.files).map((name) => [name, base + "/" + name]),
		) as Record<string, string> & KirinkiUrls;
		await fillCache(
			cache,
			manifest.version,
			Object.entries(manifest.files).map(([name, asset]) => [urls[name]!, asset]),
			signal,
			() => this.#setState("downloading"),
			(value) => {
				this.progress = value;
			},
		);
		if (signal.aborted) throw new Error("disposed");
		this.#setState("loading");
		const worker = new Worker(new URL("./kirinki-ears.worker.ts", import.meta.url), {
			type: "module",
			name: "wisp-ears",
		});
		const request: KirinkiRequest = {
			type: "load",
			cacheName,
			ortBase: location.origin + ASSET_ROOT + "/" + manifest.ort + "/",
			urls,
		};
		return { worker, request, version: manifest.version };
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
			(value) => {
				this.progress = value;
			},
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
			(value) => {
				this.progress = value;
			},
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

	hear(samples: Float32Array): Promise<string | null> {
		const worker = this.#worker;
		if (!worker || !this.ready) return Promise.resolve(null);
		const id = ++this.#ids;
		const started = performance.now();
		const speechMs = (samples.length / 16) | 0;
		return new Promise<string | null>((resolve) => {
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
				remember(SLOW_KEY + ":" + this.model, String(Date.now()));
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
