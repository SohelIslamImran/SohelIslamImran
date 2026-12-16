import type { CSSProperties } from "react";

export type Where = "mac" | "cloud" | "both";
export type Tile = {
	key: string;
	photo: number;
	where: Where;
	x: number;
	y: number;
	merged: boolean;
};

export const pad = 0.2;

type Palette = readonly [sky: string, glow: string, ground: string, sun: number];

const sky = ([top, glow]: Palette) => `linear-gradient(${top}, ${glow})`;
const sun = (x: number, y: number, size = 9) =>
	`radial-gradient(circle at ${x}% ${y}%, #fff9e8 0 ${size}%, #fff4d044 ${size + 1}%, transparent ${size * 2.4}%)`;
const block = (color: string, x: number, width: number, height: number) =>
	`linear-gradient(${color}, ${color}) ${x}% 100% / ${width}% ${height}% no-repeat`;
const slope = (color: string, side: "left" | "right", x: number, width: number, height: number) =>
	`linear-gradient(to top ${side === "left" ? "right" : "left"}, ${color} 50%, transparent 50.5%) ${x}% 100% / ${width}% ${height}% no-repeat`;
const light = (color: string) => `color-mix(in srgb, ${color} 62%, white)`;

const scenes = [
	(palette: Palette) => {
		const [, , ground, x] = palette;
		return [
			sun(x, 32),
			`radial-gradient(130% 60% at 25% 108%, ${ground} 52%, transparent 53%)`,
			`radial-gradient(110% 50% at 90% 112%, ${light(ground)} 50%, transparent 51%)`,
			sky(palette),
		];
	},
	(palette: Palette) => {
		const [, glow, ground, x] = palette;
		return [
			`radial-gradient(10% 22% at ${x}% 74%, #fff9e899, transparent)`,
			`linear-gradient(transparent 58%, ${ground} 58%, ${light(ground)} 64%, ${ground})`,
			sun(x, 52, 10),
			`linear-gradient(${palette[0]}, ${glow} 58%)`,
		];
	},
	(palette: Palette) => {
		const [, , ground, x] = palette;
		return [
			block(ground, 6, 16, 46),
			block(ground, 26, 12, 64),
			block(ground, 44, 18, 38),
			block(ground, 68, 12, 56),
			block(ground, 92, 16, 30),
			block(light(ground), 16, 30, 30),
			block(light(ground), 80, 30, 42),
			sun(100 - x, 28, 7),
			sky(palette),
		];
	},
	(palette: Palette) => {
		const [, , ground, x] = palette;
		return [
			slope(ground, "left", 0, 36, 70),
			slope(ground, "right", 38, 36, 70),
			slope(light(ground), "left", 55, 32, 50),
			slope(light(ground), "right", 100, 32, 50),
			sun(x, 26, 8),
			sky(palette),
		];
	},
];

export function photoStyle(photos: readonly Palette[], index: number) {
	const palette = photos[index % photos.length]!;
	return { background: scenes[index % scenes.length]!(palette).join(", ") } as CSSProperties;
}

const span = (side: number, row: number, merged: boolean) =>
	merged ? row + 2 * pad : Math.max(row, side * 2) + 3 * pad;
const slot = (order: number, width: number, row: number) => ({
	x: (width - row) / 2 + (order % row),
	y: pad + Math.floor(order / row),
});

export function monthMarks(counts: readonly number[], side = 3, row = side * 2) {
	const width = span(side, row, true);
	let start = 0;
	return counts.map((count) => {
		const mark = slot(start, width, row);
		start += count;
		return mark;
	});
}

export function arrange(
	onMac: readonly number[],
	inCloud: readonly number[],
	merged: boolean,
	side = 3,
	row = side * 2,
) {
	const width = span(side, row, merged);
	const mac = new Set(onMac);
	const cloud = new Set(inCloud);
	const timeline = new Map(
		[...new Set([...onMac, ...inCloud])].sort((a, b) => a - b).map((photo, i) => [photo, i]),
	);
	const where = (photo: number): Where =>
		mac.has(photo) ? (cloud.has(photo) ? "both" : "mac") : "cloud";
	const place = (photo: number, index: number, left: number) => {
		if (!merged) return { x: left + (index % side), y: pad + Math.floor(index / side) };
		return slot(timeline.get(photo)!, width, row);
	};
	const height =
		(merged
			? Math.ceil(timeline.size / row)
			: Math.ceil(Math.max(onMac.length, inCloud.length) / side)) +
		2 * pad;
	const tiles = [
		...onMac.map((photo, index) => ({
			key: "mac-" + photo,
			photo,
			where: where(photo),
			merged: false,
			...place(photo, index, pad),
		})),
		...inCloud.map((photo, index) => ({
			key: "cloud-" + photo,
			photo,
			where: where(photo),
			merged: merged && mac.has(photo),
			...place(photo, index, width - side - pad),
		})),
	] satisfies Tile[];
	return { tiles, width, height };
}
