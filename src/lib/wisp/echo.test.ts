import { describe, expect, it } from "bun:test";
import { Echo, ECHO_POINTS } from "./echo";
import { voiceCommand, commandSwitch } from "./commands";
import { SoundGate } from "./sound-gate";

function circle(echo: Echo, y = 0) {
	for (let i = 0; i <= 32; i++) {
		const angle = (i / 16) * Math.PI;
		echo.trace({ x: 50 * Math.cos(angle), y: y + 50 * Math.sin(angle) }, i / 40);
	}
}
describe("Wisp learning a song", () => {
	it("rejects casual movement, pauses and incomplete strokes", () => {
		const e = new Echo();
		for (let i = 0; i < 18; i++) e.trace({ x: i * 10, y: i }, i / 20);
		expect(e.imitate(1.35)).toBe(false);
		circle(e);
		expect(e.imitate(0.94)).toBe(false);
		e.clearStroke();
		expect(e.imitate(1.3)).toBe(false);
	});
	it("resamples a loop in local space and only hums once", () => {
		const e = new Echo();
		circle(e, 600);
		expect(e.imitate(1.3)).toBe(true);
		expect(e.path?.length).toBe(ECHO_POINTS * 2);
		expect(Math.max(...e.path!)).toBeCloseTo(0.51);
		expect(Math.min(...e.path!)).toBeCloseTo(-0.51);
		expect(e.step(1.31, true)).toBeUndefined();
		const tune = e.step(1.5, true);
		expect(tune?.length).toBe(4);
		expect(tune![1]).toBeLessThan(tune![3]!);
		expect(e.step(2, true)).toBeUndefined();
		expect(e.opacity).toBe(1);
		e.step(3.4, true);
		expect(e.active).toBe(false);
		circle(e);
		expect(e.imitate(3.9)).toBe(false);
		e.sing(8);
		expect(e.step(8.2, false)).toEqual(tune);
	});
	it("stops for a conversation and dreams a gesture silently only once", () => {
		const e = new Echo();
		circle(e);
		e.imitate(1.3);
		e.step(1.6, false);
		expect(e.active).toBe(false);
		e.dream(80);
		expect(e.dreaming).toBe(true);
		expect(e.step(81, true)).toBeUndefined();
		expect(e.opacity).toBeCloseTo(0.55);
		e.step(84, true);
		expect(e.opacity).toBe(0);
		e.dream(90);
		expect(e.active).toBe(false);
	});
	it("turns the rise and fall of the voice into a melody without holding audio", () => {
		const e = new Echo();
		for (let i = 0; i < 20; i++) e.hear(i / 19, i * 0.1);
		e.sing(2);
		const tune = e.step(2.2, false)!;
		expect(tune[0]).toBeLessThan(tune[3]!);
		expect(tune.every((n) => n >= 0 && n <= 4)).toBe(true);
		e.sing(8);
		expect(e.step(8.25, false)).not.toEqual(tune);
	});
	it("keeps play opt outs, quiet during speech and sound budgets intact", () => {
		const gate = new SoundGate();
		expect(gate.allow("hum", 0, false, true)).toBe(true);
		expect(gate.allow("hum", 240, false, true)).toBe(false);
		expect(gate.allow("hum", 2200, true, true)).toBe(false);
		expect(gate.allow("hum", 2400, false, true)).toBe(true);
		expect(gate.allow("hum", 6000, false)).toBe(false);
		for (const text of ["Do a trick", "Sing to me", "Show me your friends"]) {
			const command = voiceCommand(text)!;
			expect(command).toBe(text.startsWith("Sing") ? "sing" : "split");
			expect(commandSwitch(command, { actions: true, themeControl: true, play: false })).toBe(
				"play",
			);
		}
	});
});
