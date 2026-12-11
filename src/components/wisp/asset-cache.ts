import type { DeviceTraits, LocalVoiceAsset } from "../../lib/wisp/local-voice-policy";

export const ASSET_ROOT = "/wisp-voice";

export function localVoiceCapable(): boolean {
	return (
		typeof window !== "undefined" &&
		window.isSecureContext &&
		typeof caches !== "undefined" &&
		typeof Worker !== "undefined" &&
		typeof WebAssembly === "object" &&
		typeof DecompressionStream !== "undefined"
	);
}

export async function deviceTraits(slowSince?: number): Promise<DeviceTraits> {
	const nav = navigator as Navigator & {
		connection?: {
			saveData?: boolean;
			effectiveType?: string;
			type?: string;
			downlink?: number;
			rtt?: number;
		};
		userAgentData?: { mobile?: boolean };
		deviceMemory?: number;
	};
	const capable = localVoiceCapable();
	let freeStorage: number | undefined;
	try {
		const estimate = await navigator.storage?.estimate?.();
		if (estimate?.quota !== undefined) freeStorage = estimate.quota - (estimate.usage ?? 0);
	} catch {
		void 0;
	}
	return {
		capable,
		saveData: nav.connection?.saveData,
		effectiveType: nav.connection?.effectiveType,
		connectionType: nav.connection?.type,
		downlink: nav.connection?.downlink,
		rtt: nav.connection?.rtt,
		mobile: nav.userAgentData?.mobile ?? matchMedia("(pointer: coarse)").matches,
		deviceMemory: nav.deviceMemory,
		cores: nav.hardwareConcurrency || undefined,
		freeStorage,
		slowSince,
		now: Date.now(),
	};
}

export async function dropOldCaches(prefix: string, current: string) {
	try {
		const stale = (await caches.keys()).filter(
			(name) => name.startsWith(prefix) && name !== current,
		);
		await Promise.all(stale.map((name) => caches.delete(name)));
	} catch {
		void 0;
	}
}

export async function missingFrom(
	cache: Cache,
	wanted: [string, LocalVoiceAsset][],
): Promise<[string, LocalVoiceAsset][]> {
	const hits = await Promise.all(wanted.map(([url]) => cache.match(url)));
	return wanted.filter(
		([, asset], i) => Number(hits[i]?.headers.get("content-length")) !== asset.size,
	);
}

const FILL_FILES_AT_ONCE = 2;

export async function fillCache(
	cache: Cache,
	version: string,
	wanted: [string, LocalVoiceAsset][],
	signal: AbortSignal,
	onDownload?: () => void,
	onProgress?: (fraction: number) => void,
): Promise<boolean> {
	const missing = await missingFrom(cache, wanted);
	if (!missing.length) return false;
	onDownload?.();
	const total = missing.reduce((sum, [, asset]) => sum + asset.size, 0);
	const received = new Map<string, number>();
	const report = (key: string, fraction: number, size: number) => {
		received.set(key, fraction * size);
		let sum = 0;
		for (const value of received.values()) sum += value;
		onProgress?.(Math.min(1, sum / total));
	};
	let unpacking = Promise.resolve();
	const queue = [...missing].sort(([, a], [, b]) => b.size - a.size);
	const lane = async () => {
		for (let next = queue.shift(); next; next = queue.shift()) {
			const [url, asset] = next;
			const packed = await fetchParts(version, asset, signal, (fraction) =>
				report(url, fraction, asset.size),
			);
			const turn = unpacking.then(() => unpack(cache, url, asset, packed));
			unpacking = turn.catch(() => {});
			await turn;
		}
	};
	await Promise.all(Array.from({ length: FILL_FILES_AT_ONCE }, lane));
	void navigator.storage?.persist?.().catch(() => false);
	return true;
}

const PART_ATTEMPTS = 3;

async function fetchParts(
	version: string,
	asset: LocalVoiceAsset,
	signal: AbortSignal,
	onProgress?: (fraction: number) => void,
): Promise<Blob> {
	const done = asset.parts.map(() => 0);
	const tell = () => onProgress?.(done.reduce((a, b) => a + b, 0) / asset.parts.length);
	const parts = await Promise.all(
		asset.parts.map(async (part, i) => {
			for (let attempt = 1; ; attempt++) {
				try {
					return await fetchPart(`${ASSET_ROOT}/${version}/${part}`, signal, (fraction) => {
						done[i] = fraction;
						tell();
					});
				} catch (error) {
					if (signal.aborted || attempt >= PART_ATTEMPTS) throw error;
					await new Promise((resolve) => setTimeout(resolve, 800 * attempt));
				}
			}
		}),
	);
	return new Blob(parts);
}

async function fetchPart(
	url: string,
	signal: AbortSignal,
	onProgress: (fraction: number) => void,
): Promise<Blob> {
	const response = await fetch(url, { signal, priority: "low" } as RequestInit);
	if (!response.ok || !response.body) throw new Error(`download failed: ${response.status}`);
	const length = Number(response.headers.get("content-length"));
	const reader = response.body.getReader();
	const chunks: Uint8Array<ArrayBuffer>[] = [];
	let got = 0;
	for (;;) {
		const { done, value } = await reader.read();
		if (done) break;
		chunks.push(value as Uint8Array<ArrayBuffer>);
		got += value.length;
		if (length > 0) onProgress(Math.min(1, got / length));
	}
	if (length > 0 && got !== length) throw new Error("download incomplete");
	onProgress(1);
	return new Blob(chunks);
}

async function unpack(cache: Cache, url: string, asset: { size: number }, packed: Blob) {
	const stream = packed.stream().pipeThrough(new DecompressionStream("gzip"));
	const bytes = await new Response(stream).arrayBuffer();
	if (bytes.byteLength !== asset.size) throw new Error("file is incomplete");
	await cache.put(
		url,
		new Response(bytes, {
			headers: {
				"content-type": "application/octet-stream",
				"content-length": String(bytes.byteLength),
			},
		}),
	);
}
