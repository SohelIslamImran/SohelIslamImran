import { describe, expect, it } from "bun:test";
import { active, advance, openLanes, progress, throughput } from "./lanes";

describe("download lanes", () => {
	it("split the file evenly and finish in about the given time", () => {
		let lanes = openLanes(8, 6);
		expect(lanes.map((lane) => lane.start)).toEqual([0, 1, 2, 3, 4, 5, 6, 7].map((i) => i / 8));
		expect(throughput(lanes)).toBeCloseTo(1 / 6);
		let seconds = 0;
		while (lanes.some(active) && seconds < 20) {
			lanes = advance(lanes, 1 / 60);
			seconds += 1 / 60;
		}
		expect(progress(lanes)).toBeCloseTo(1, 9);
		expect(seconds).toBeGreaterThan(5.9);
		expect(seconds).toBeLessThan(6.5);
	});

	it("hands a finished lane half of the range predicted to finish last", () => {
		const [fast, slow, taken] = advance(
			[
				{ id: 0, start: 0, head: 0.49, end: 0.5, speed: 1 },
				{ id: 1, start: 0.5, head: 0.5, end: 1, speed: 0.1 },
			],
			0.1,
		);
		expect(fast!.speed).toBe(0);
		expect(slow!.end).toBeCloseTo(0.755);
		expect(taken).toEqual({ id: 2, start: slow!.end, head: slow!.end, end: 1, speed: 1 });
	});

	it("never covers a byte twice", () => {
		let lanes = openLanes(5, 2);
		for (let i = 0; i < 400; i++) lanes = advance(lanes, 1 / 60);
		const ranges = lanes.map((lane) => [lane.start, lane.end]).sort((a, b) => a[0]! - b[0]!);
		ranges.forEach(([start], i) => i && expect(start).toBeCloseTo(ranges[i - 1]![1]!, 12));
		expect(ranges.at(-1)![1]).toBe(1);
	});
});
