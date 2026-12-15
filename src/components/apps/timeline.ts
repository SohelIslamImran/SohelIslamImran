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

export function arrange(onMac: readonly number[], inCloud: readonly number[], merged: boolean) {
	const timeline = [...new Set([...onMac, ...inCloud])].sort((a, b) => a - b);
	const offset = (rows - Math.ceil(timeline.length / 6)) / 2;
	const where = (photo: number): Where =>
		onMac.includes(photo) ? (inCloud.includes(photo) ? "both" : "mac") : "cloud";
	const place = (photo: number, index: number, left: number) => {
		if (!merged) return { x: left + (index % 3), y: Math.floor(index / 3) };
		const order = timeline.indexOf(photo);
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
			merged: merged && onMac.includes(photo),
			...place(photo, index, columns - 3),
		})),
	] satisfies Tile[];
}
