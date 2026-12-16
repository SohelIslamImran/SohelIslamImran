import { describe, expect, it } from "bun:test";
import { arrange, monthMarks, pad, perMonth } from "./timeline";

const onMac = [0, 1, 2, 3, 4];
const inCloud = [3, 4, 5, 6];

describe("photo timeline", () => {
	it("keeps the two libraries apart until they merge", () => {
		const { tiles, width, height } = arrange(onMac, inCloud, false);
		expect(height).toBe(2 + 2 * pad);
		expect(tiles).toHaveLength(9);
		expect(tiles.filter((tile) => tile.x < width / 2).map((tile) => tile.key)).toEqual(
			onMac.map((photo) => "mac-" + photo),
		);
		expect(tiles.every((tile) => !tile.merged && tile.x + 1 <= width && tile.y + 1 <= height)).toBe(
			true,
		);
	});

	it("shows a photo found in both places once, in date order", () => {
		const { tiles, height } = arrange(onMac, inCloud, true);
		expect(height).toBe(2 + 2 * pad);
		const visible = tiles.filter((tile) => !tile.merged);
		expect(visible.map((tile) => tile.photo)).toEqual([0, 1, 2, 3, 4, 5, 6]);
		expect(new Set(visible.map((tile) => tile.x + "," + tile.y)).size).toBe(7);
		const hidden = tiles.filter((tile) => tile.merged);
		expect(hidden.map((tile) => tile.photo)).toEqual([3, 4]);
		for (const tile of hidden) {
			const twin = tiles.find((other) => other.key === "mac-" + tile.photo)!;
			expect([tile.x, tile.y]).toEqual([twin.x, twin.y]);
			expect(twin.where).toBe("both");
		}
		expect(tiles.find((tile) => tile.photo === 6)!.where).toBe("cloud");
		expect(tiles.find((tile) => tile.photo === 0)!.where).toBe("mac");
	});

	it("fits narrower screens with fewer columns", () => {
		const split = arrange(onMac, inCloud, false, 2, 3);
		const cells = split.tiles.map((tile) => [tile.x, tile.y] as const);
		for (const [i, [x, y]] of cells.entries())
			for (const [ox, oy] of cells.slice(i + 1))
				expect(Math.abs(x - ox) >= 1 || Math.abs(y - oy) >= 1).toBe(true);
		expect(split.width).toBe(4 + 3 * pad);
		expect(split.height).toBe(3 + 2 * pad);
		const one = arrange(onMac, inCloud, true, 2, 3);
		expect(one.height).toBe(3 + 2 * pad);
		expect(
			one.tiles.every((tile) => tile.x >= 0 && tile.x + 1 <= one.width && tile.y + 1 <= one.height),
		).toBe(true);
	});

	it("marks the first photo of each month in the merged timeline", () => {
		const photos = [...Array(14).keys()];
		const marks = monthMarks(photos.length, 2, 3);
		expect(marks).toHaveLength(3);
		const { tiles } = arrange(photos, [], true, 2, 3);
		marks.forEach((mark, month) => {
			const first = tiles.find((tile) => tile.photo === month * perMonth)!;
			expect([mark.x, mark.y]).toEqual([first.x, first.y]);
		});
	});
});
