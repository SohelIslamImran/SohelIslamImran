import type { Bearing } from "./manner";

export const HEAD_SOURCE = "/heads/sohel-1.bin";

const CHANNELS = [
	"blinkLeft",
	"blinkRight",
	"lookUp",
	"lookDown",
	"lookLeft",
	"lookRight",
	"squint",
	"wide",
	"browInner",
	"browOuter",
	"browDown",
	"cheek",
	"jaw",
	"smileLeft",
	"smileRight",
	"funnel",
	"pucker",
	"close",
	"lower",
	"upper",
	"stretch",
	"press",
] as const;

export type Channel = (typeof CHANNELS)[number];
export type Muscles = Partial<Record<Channel, number>>;

interface Header {
	count: number;
	extent: number;
	scale: [number, number];
	pivot: [number, number, number];
	channels: { name: string; reach: number; count: number }[];
}

interface Motion {
	name: Channel;
	points: Uint16Array;
	moves: Float32Array;
}

export interface Head {
	count: number;
	pivot: readonly [number, number, number];
	places: Float32Array;
	sizes: Float32Array;
	turns: Float32Array;
	colours: Float32Array;
	follows: Float32Array;
	eyes: Float32Array;
	motions: Motion[];
}

const isChannel = (name: string): name is Channel => CHANNELS.some((channel) => channel === name);

function readHeader(buffer: ArrayBuffer): { header: Header; at: number } {
	const view = new DataView(buffer);
	if (buffer.byteLength < 8 || view.getUint32(0) !== 0x48454144) throw new Error("Not a head file");
	const length = view.getUint32(4, true);
	const text = new TextDecoder().decode(new Uint8Array(buffer, 8, length));
	return { header: JSON.parse(text) as Header, at: 8 + length };
}

export function readHead(buffer: ArrayBuffer): Head {
	const { header, at: start } = readHeader(buffer);
	const { count, extent, scale, pivot } = header;
	let at = start;
	const take = (bytes: number) => {
		const from = at;
		at += bytes;
		return from;
	};
	const places = Float32Array.from(
		new Int16Array(buffer, take(count * 6), count * 3),
		(value) => (value / 32767) * extent,
	);
	const [small, large] = scale;
	const sizes = Float32Array.from(new Uint8Array(buffer, take(count * 3), count * 3), (value) =>
		Math.exp(small + (value / 255) * (large - small)),
	);
	const turns = Float32Array.from(
		new Int8Array(buffer, take(count * 4), count * 4),
		(value) => value / 127,
	);
	const unit = (length: number) =>
		Float32Array.from(new Uint8Array(buffer, take(length), length), (value) => value / 255);
	const colours = unit(count * 4);
	const follows = unit(count);
	const eyes = unit(count);
	const motions: Motion[] = [];
	for (const channel of header.channels) {
		at += at % 2;
		const points = new Uint16Array(buffer, take(channel.count * 2), channel.count);
		const moves = Float32Array.from(
			new Int8Array(buffer, take(channel.count * 3), channel.count * 3),
			(value) => (value / 127) * channel.reach,
		);
		if (isChannel(channel.name)) motions.push({ name: channel.name, points, moves });
	}
	return { count, pivot, places, sizes, turns, colours, follows, eyes, motions };
}

export function moveFace(head: Head, muscles: Muscles, out: Float32Array) {
	for (let i = 0; i < head.count; i++) {
		out[i * 4] = head.places[i * 3]!;
		out[i * 4 + 1] = head.places[i * 3 + 1]!;
		out[i * 4 + 2] = head.places[i * 3 + 2]!;
	}
	for (const { name, points, moves } of head.motions) {
		const pull = muscles[name] ?? 0;
		if (Math.abs(pull) < 0.002) continue;
		for (let i = 0; i < points.length; i++) {
			const point = points[i]! * 4;
			out[point] = out[point]! + moves[i * 3]! * pull;
			out[point + 1] = out[point + 1]! + moves[i * 3 + 1]! * pull;
			out[point + 2] = out[point + 2]! + moves[i * 3 + 2]! * pull;
		}
	}
}

export class DepthOrder {
	#depths: Float32Array;
	#buckets = new Uint32Array(4097);
	readonly order: Uint32Array;

	constructor(count: number) {
		this.#depths = new Float32Array(count);
		this.order = new Uint32Array(count);
	}

	sort(head: Head, places: Float32Array, { yaw, pitch }: Pick<Bearing, "yaw" | "pitch">) {
		const { count, pivot, follows } = head;
		const depths = this.#depths;
		let near = -Infinity;
		let far = Infinity;
		for (let i = 0; i < count; i++) {
			const follow = follows[i]!;
			const x = places[i * 4]! - pivot[0];
			const y = places[i * 4 + 1]! - pivot[1];
			const z = places[i * 4 + 2]!;
			const depth = z - (x * yaw - y * pitch) * follow;
			depths[i] = depth;
			if (depth > near) near = depth;
			if (depth < far) far = depth;
		}
		const buckets = this.#buckets.fill(0);
		const steps = buckets.length - 2;
		const scale = steps / Math.max(1e-6, near - far);
		for (let i = 0; i < count; i++) {
			const bucket = Math.floor((depths[i]! - far) * scale) + 1;
			buckets[bucket] = buckets[bucket]! + 1;
		}
		for (let i = 1; i < buckets.length; i++) buckets[i] = buckets[i]! + buckets[i - 1]!;
		for (let i = 0; i < count; i++) {
			const bucket = Math.floor((depths[i]! - far) * scale);
			const slot = buckets[bucket]!;
			this.order[slot] = i;
			buckets[bucket] = slot + 1;
		}
		return this.order;
	}
}

const part = (value: number) => Math.min(1, Math.max(0, value));

export function musclesFor({ face, brow, cheek }: Bearing): Muscles {
	const { gazeX, gazeY, open, wide, smile, squint } = face;
	const round = part((0.5 - wide) * 2) * part(open * 2.2);
	const spread = part((wide - 0.5) * 2) * part(open * 2.2);
	const grin = part(smile - 0.18) * 0.62;
	return {
		blinkLeft: part(face.lidLeft),
		blinkRight: part(face.lidRight),
		lookUp: part(-gazeY) * 0.7,
		lookDown: part(gazeY) * 0.8,
		lookLeft: part(gazeX) * 0.75,
		lookRight: part(-gazeX) * 0.75,
		squint: part(squint * 0.7 + grin * 0.25),
		wide: part(brow - 0.45) * 0.5,
		browInner: part(brow) * 0.65,
		browOuter: part(brow) * 0.4,
		browDown: part(-brow) * 0.6 + squint * 0.08,
		cheek: part(cheek - 0.3) * 0.5,
		jaw: part(open) * 0.4,
		smileLeft: grin,
		smileRight: grin * 0.9,
		funnel: round * 0.55,
		pucker: round * 0.4,
		lower: part(open) * 0.22 + spread * 0.18 + part(grin - 0.32) * 0.6,
		upper: part(open) * 0.12 + spread * 0.12 + part(grin - 0.32) * 0.7,
		stretch: spread * 0.3,
	};
}
