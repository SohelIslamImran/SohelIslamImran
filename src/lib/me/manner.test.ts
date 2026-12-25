import { describe, expect, it } from "bun:test";
import { Manner, type Bearing, type Cue } from "./manner";

const REST: Cue = {
	doing: "resting",
	mood: "neutral",
	visitor: { x: 0, y: 0 },
	reading: { x: 0, y: 0.95 },
	showing: undefined,
	mouth: { open: 0, width: 0.5 },
	hearing: 0,
	calm: false,
};

function live(cue: Partial<Cue>, seconds: number, manner = new Manner(3)): Bearing[] {
	return Array.from({ length: Math.round(seconds * 60) }, () =>
		manner.step(1 / 60, { ...REST, ...cue }),
	);
}
const mean = (values: number[]) => values.reduce((sum, value) => sum + value, 0) / values.length;

describe("manner", () => {
	it("blinks like a person, not like a metronome", () => {
		const lids = live({}, 60).map((bearing) => bearing.face.lidLeft > 0.8);
		const starts = lids.flatMap((shut, i) => (shut && !lids[i - 1] ? [i / 60] : [])).slice(1);
		expect(starts.length).toBeGreaterThan(8);
		expect(starts.length).toBeLessThan(40);
		const gaps = starts.slice(1).map((at, i) => at - starts[i]!);
		expect(Math.max(...gaps) - Math.min(...gaps)).toBeGreaterThan(1);
	});

	it("looks up and away to think, and down at what is being typed", () => {
		const up = live({ doing: "thinking" }, 3).slice(60);
		expect(mean(up.map((bearing) => bearing.face.gazeY))).toBeLessThan(-0.3);
		const down = live({ doing: "reading" }, 3).slice(60);
		expect(mean(down.map((bearing) => bearing.face.gazeY))).toBeGreaterThan(0.4);
	});

	it("keeps its eyes shut until it is sewn", () => {
		const shut = live({ doing: "away" }, 2);
		expect(Math.min(...shut.map((bearing) => bearing.face.lidLeft))).toBeGreaterThan(0.95);
	});

	it("moves its lips only while it speaks", () => {
		const mouth = { open: 0.8, width: 0.6 };
		expect(live({ doing: "speaking", mouth }, 1).at(-1)!.face.open).toBeGreaterThan(0.5);
		expect(live({ doing: "listening", mouth }, 1).at(-1)!.face.open).toBeLessThan(0.05);
	});

	it("keeps the head within what the stitches can turn, and calmer on request", () => {
		const range = (calm: boolean) => {
			const yaw = live({ visitor: { x: 1, y: 1 }, calm }, 30).map((bearing) => bearing.yaw);
			return Math.max(...yaw.map(Math.abs));
		};
		expect(range(false)).toBeLessThan(0.2);
		expect(range(true)).toBeLessThan(range(false));
	});

	it("survives a long frame", () => {
		const { yaw, face } = new Manner(5).step(4, REST);
		expect(Number.isFinite(yaw) && Number.isFinite(face.open)).toBe(true);
	});
});
