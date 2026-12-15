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

export const columns = 6.4;
export const rows = 4;

export function photoStyle(
	photos: readonly (readonly [string, string, string, number])[],
	index: number,
) {
	const [sky, glow, ground, sun] = photos[index % photos.length]!;
	return { "--sky": sky, "--glow": glow, "--ground": ground, "--sun": sun + "%" } as CSSProperties;
}

export function arrange(onMac: readonly number[], inCloud: readonly number[], merged: boolean) {
	const mac = new Set(onMac);
	const cloud = new Set(inCloud);
	const timeline = new Map(
		[...new Set([...onMac, ...inCloud])].sort((a, b) => a - b).map((photo, i) => [photo, i]),
	);
	const offset = (rows - Math.ceil(timeline.size / 6)) / 2;
	const where = (photo: number): Where =>
		mac.has(photo) ? (cloud.has(photo) ? "both" : "mac") : "cloud";
	const place = (photo: number, index: number, left: number) => {
		if (!merged) return { x: left + (index % 3), y: Math.floor(index / 3) };
		const order = timeline.get(photo)!;
		return { x: (columns - 6) / 2 + (order % 6), y: offset + Math.floor(order / 6) };
	};
	return [
		...onMac.map((photo, index) => ({
			key: "mac-" + photo,
			photo,
			where: where(photo),
			merged: false,
			...place(photo, index, 0),
		})),
		...inCloud.map((photo, index) => ({
			key: "cloud-" + photo,
			photo,
			where: where(photo),
			merged: merged && mac.has(photo),
			...place(photo, index, columns - 3),
		})),
	] satisfies Tile[];
}
