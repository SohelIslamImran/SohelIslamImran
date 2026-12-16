import { describe, expect, it } from "bun:test";
import { arrange, columns, pad, rows } from "./timeline";

const onMac = [0, 1, 2, 3, 4];
const inCloud = [3, 4, 5, 6];

describe("photo timeline", () => {
	it("keeps the two libraries apart until they merge", () => {
		const { tiles, height } = arrange(onMac, inCloud, false);
		expect(height).toBe(rows + 2 * pad);
		expect(tiles).toHaveLength(9);
		expect(tiles.filter((tile) => tile.x < columns / 2).map((tile) => tile.key)).toEqual(
			onMac.map((photo) => "mac-" + photo),
		);
		expect(
			tiles.every((tile) => !tile.merged && tile.x + 1 <= columns && tile.y + 1 <= height),
		).toBe(true);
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
});
