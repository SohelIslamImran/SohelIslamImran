import { describe, expect, it } from "bun:test";
import { Creature, FACES, POSES } from "./creature";
import type { Rgb } from "./palette";

const colors = {
	theme: 0,
	accent: [0.3, 0.5, 1] as Rgb,
	ink: [0.9, 0.9, 0.9] as Rgb,
	glowA: [0.4, 0.6, 1] as Rgb,
	glowB: [0.6, 0.5, 1] as Rgb,
};
const steady = () => 0.5;

function run(creature: Creature, seconds: number, dt = 1 / 60) {
	for (let t = 0; t < seconds; t += dt) creature.step(dt, steady);
}

describe("Creature", () => {
	it("draws its body centred above its feet, at its radius", () => {
		const c = new Creature(24);
		c.x = 200;
		c.y = 300;
		run(c, 0.5);
		const u = c.render(200, 276, 84, colors);
		// Body centre is one radius above the feet: at the canvas centre here.
		expect(Math.abs(u.body[0])).toBeLessThan(1e-6);
		expect(Math.abs(u.body[1])).toBeLessThan(0.02);
		expect(u.body[2]).toBeCloseTo(24 / 84, 1);
	});

	it("keeps its volume when it squashes", () => {
		const c = new Creature(24);
		c.squash.value = c.squash.target = 0.8;
		const u = c.render(0, 0, 84, colors);
		const area = u.body[2] * u.body[3];
		const rest = (24 / 84) ** 2;
		expect(area / rest).toBeGreaterThan(0.85);
		expect(area / rest).toBeLessThan(1.05);
	});

	it("blinks on its own, within a few seconds", () => {
		const c = new Creature(24);
		let shut = 0;
		for (let t = 0; t < 8; t += 1 / 60) {
			c.step(1 / 60, steady);
			shut = Math.max(shut, c.render(0, 0, 84, colors).blink);
		}
		expect(shut).toBeGreaterThan(0.9);
	});

	it("grows the thinking drops one after the other, beside the body", () => {
		const c = new Creature(24);
		c.thinking = true;
		let firstAt = -1;
		let secondAt = -1;
		for (let t = 0; t < 2; t += 1 / 60) {
			c.step(1 / 60, steady);
			const u = c.render(0, 0, 84, colors);
			if (firstAt < 0 && u.dotA[3] > 0.5) firstAt = t;
			if (secondAt < 0 && u.dotB[3] > 0.5) secondAt = t;
		}
		expect(firstAt).toBeGreaterThan(0);
		expect(secondAt).toBeGreaterThan(firstAt);
		const u = c.render(0, 0, 84, colors);
		expect(u.dotB[0]).toBeGreaterThan(u.dotA[0]);
		c.dropSide = -1;
		const left = c.render(0, 0, 84, colors);
		expect(left.dotB[0]).toBeLessThan(left.dotA[0]);
	});

	it("goes back to its resting pose after a held one", () => {
		const c = new Creature(24);
		c.startle();
		expect(c.pose).toBe("bang");
		run(c, 1);
		expect(c.pose).toBe("rest");
		c.setRestingPose("sleepy");
		expect(c.pose).toBe("sleepy");
	});

	it("asks with its body: head cocked, one eye raised, the other side next time", () => {
		const c = new Creature(24);
		c.setPose("ask", 2);
		run(c, 0.8);
		const first = c.render(0, 0, 84, colors);
		expect(first.quiz).toBeGreaterThan(0.9);
		expect(Math.abs(first.tilt)).toBeGreaterThan(0.15);
		c.setPose("rest");
		run(c, 1);
		expect(c.render(0, 0, 84, colors).quiz).toBeLessThan(0.05);
		c.setPose("ask", 2);
		run(c, 0.8);
		expect(Math.sign(c.render(0, 0, 84, colors).tilt)).toBe(-Math.sign(first.tilt));
	});

	it("stretches up tall when startled, keeping its volume", () => {
		const c = new Creature(24);
		c.setPose("bang", 2);
		run(c, 0.6);
		const u = c.render(0, 0, 84, colors);
		expect(u.body[3]).toBeGreaterThan(u.body[2] * 1.15);
		const area = u.body[2] * u.body[3];
		expect(area / (24 / 84) ** 2).toBeGreaterThan(0.9);
		expect(area / (24 / 84) ** 2).toBeLessThan(1.15);
	});

	it("lights its ears while the microphone is open, brighter with the visitor's voice", () => {
		const c = new Creature(24);
		expect(c.render(0, 0, 84, colors).ears).toEqual([0, 0]);
		c.lit.target = 1;
		c.level = 0.7;
		run(c, 0.6);
		const [open, voice] = c.render(0, 0, 84, colors).ears;
		expect(open).toBeGreaterThan(0.9);
		expect(voice).toBeCloseTo(0.7, 5);
	});

	it("looks at the visitor by default and towards a point when asked", () => {
		const c = new Creature(24);
		c.x = 100;
		c.y = 100;
		c.lookAt({ x: 400, y: 76 });
		expect(c.look[0]).toBeGreaterThan(0.9);
		c.lookAt(null);
		expect(c.look).toEqual([0, 0.1]);
	});

	it("has traits for every face, and a pose for each", () => {
		for (const face of Object.values(FACES)) {
			expect(face.bpm).toBeGreaterThan(40);
			expect(face.glow).toBeGreaterThan(0);
			expect(POSES[face.pose]).toBeDefined();
		}
	});

	it("gives valid uniforms however it is pushed", () => {
		const c = new Creature(24);
		c.squash.kick(-40);
		c.wide.kick(50);
		c.quiz.kick(30);
		c.lit.kick(30);
		c.level = 4;
		c.mouthTarget = [3, -1, 2];
		run(c, 0.3, 1 / 30);
		const u = c.render(0, 0, 84, colors);
		for (const value of [u.smile, u.blush, u.wake, u.quiz, ...u.mouth, ...u.ears]) {
			expect(value).toBeGreaterThanOrEqual(0);
			expect(value).toBeLessThanOrEqual(1);
		}
		for (const value of [...u.body, u.tilt, ...u.look]) expect(Number.isFinite(value)).toBe(true);
	});
});
