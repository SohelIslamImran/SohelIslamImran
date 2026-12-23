import { describe, expect, it } from "bun:test";
import { ACT_SECONDS, Creature, FACES, POSES, type CreatureAct } from "./creature";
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

	it("rings like water when something strikes it, and settles again", () => {
		const c = new Creature(24);
		c.splash(-Math.PI / 2, 1);
		run(c, 0.12);
		const ringing = c.render(0, 0, 84, colors);
		const amplitude = (u: typeof ringing) => Math.hypot(...u.waveC, ...u.waveS);
		expect(amplitude(ringing)).toBeGreaterThan(0.02);
		expect(amplitude(ringing)).toBeLessThanOrEqual(0.17 * Math.sqrt(6));
		run(c, 4);
		expect(amplitude(c.render(0, 0, 84, colors))).toBeLessThan(0.02);
	});

	it("feels a sudden stop: the light inside swings on, then settles", () => {
		const c = new Creature(24);
		for (let t = 0; t < 0.5; t += 1 / 60) {
			c.vx = 900;
			c.step(1 / 60, steady);
		}
		c.vx = 0;
		run(c, 0.15);
		const [x] = c.render(0, 0, 84, colors).slosh;
		expect(Math.abs(x)).toBeGreaterThan(0.01);
		run(c, 5);
		expect(Math.abs(c.render(0, 0, 84, colors).slosh[0])).toBeLessThan(0.005);
	});

	it("performs each act and then lets go of it", () => {
		for (const name of Object.keys(ACT_SECONDS) as CreatureAct[]) {
			const c = new Creature(24);
			c.swarm.place(0, -24, 24);
			run(c, 1.5);
			c.act(name, 1);
			if (name === "gulp" && !c.acting) continue;
			expect(c.acting).toBe(name);
			for (let t = 0; t < ACT_SECONDS[name] + 0.2; t += 1 / 60) {
				c.step(1 / 60, steady);
				const u = c.render(0, 0, 84, colors);
				for (const value of [u.tilt, u.spin, u.tongue, u.yawn, u.squint, u.dizzy, ...u.body]) {
					expect(Number.isFinite(value)).toBe(true);
				}
			}
			expect(c.acting).toBeUndefined();
		}
	});

	it("pokes its tongue out for a blep, and puts it back", () => {
		const c = new Creature(24);
		c.act("blep");
		run(c, 0.6);
		expect(c.render(0, 0, 84, colors).tongue).toBeGreaterThan(0.8);
		run(c, 1.6);
		expect(c.render(0, 0, 84, colors).tongue).toBeLessThan(0.05);
	});

	it("winks with one eye while the other stays open", () => {
		const c = new Creature(24);
		c.act("wink", -1);
		run(c, 0.25);
		const [left, right] = c.render(0, 0, 84, colors).wink;
		expect(left).toBeGreaterThan(0.8);
		expect(right).toBeLessThan(0.05);
	});

	it("turns all the way round for a twirl, and its face comes home", () => {
		const c = new Creature(24);
		c.act("spin", 1);
		let furthest = 0;
		for (let t = 0; t < 2.5; t += 1 / 60) {
			c.step(1 / 60, steady);
			furthest = Math.max(furthest, Math.abs(c.render(0, 0, 84, colors).spin));
		}
		expect(furthest).toBeGreaterThan(2.5);
		expect(Math.abs(c.render(0, 0, 84, colors).spin)).toBeLessThan(0.05);
	});

	it("cues the sneeze's choo once, when it comes", () => {
		const c = new Creature(24);
		c.act("sneeze");
		run(c, 0.4);
		expect(c.drainCues()).toEqual([]);
		run(c, 0.4);
		expect(c.drainCues()).toEqual(["sneeze"]);
		run(c, 1);
		expect(c.drainCues()).toEqual([]);
	});

	it("grows two smaller drops at different times and gathers both again", () => {
		const c = new Creature(24);
		const buds = () => c.render(0, 0, 84, colors).buds;
		c.act("sneeze");
		run(c, 0.65);
		expect(buds()[0]).toBeGreaterThan(0);
		expect(buds()[1]).toBe(0);
		run(c, 0.65);
		expect(buds()).toEqual([1, 1]);
		run(c, 0.8);
		expect(buds()[0]).toBe(0);
		expect(buds()[1]).toBeGreaterThan(0);
		run(c, 0.7);
		expect(buds()).toEqual([0, 0]);
	});

	it("keeps the listening silhouette free of extra drops", () => {
		const c = new Creature(24);
		c.lit.target = 1;
		c.level = 0.9;
		c.setRestingPose("listen");
		run(c, 0.5);
		const view = c.render(0, 0, 84, colors);
		expect(view.ears[0]).toBeGreaterThan(0.9);
		expect(view.buds).toEqual([0, 0]);
		expect(view.dotA[3]).toBe(0);
		expect(view.dotB[3]).toBe(0);
	});

	it("keeps its body still under reduced motion: only the face acts", () => {
		const c = new Creature(24);
		for (let t = 0; t < 0.5; t += 1 / 60) c.step(1 / 60, steady, true);
		c.act("spin");
		c.act("sneeze");
		let squash = 0;
		let spin = 0;
		for (let t = 0; t < 1.6; t += 1 / 60) {
			c.step(1 / 60, steady, true);
			squash = Math.max(squash, Math.abs(c.squash.value - 1));
			expect(c.render(0, 0, 84, colors).buds).toEqual([0, 0]);
			spin = Math.max(spin, Math.abs(c.render(0, 0, 84, colors).spin));
		}
		expect(spin).toBeLessThan(1e-6);
		expect(squash).toBeLessThan(1e-6);
	});

	it("swallows a firefly it catches, and fizzes with it", () => {
		const c = new Creature(24);
		c.x = 100;
		c.y = 100;
		c.swarm.place(100, 76, 24);
		run(c, 1.5);
		expect(c.act("gulp")).toBe(true);
		const cues: string[] = [];
		for (let t = 0; t < 2; t += 1 / 60) {
			c.step(1 / 60, steady);
			cues.push(...c.drainCues());
		}
		expect(cues).toContain("gulp");
	});

	it("keeps its fireflies away when the CMS switched them off", () => {
		const c = new Creature(24);
		c.company = 0;
		run(c, 2);
		const u = c.render(0, 0, 84, colors);
		for (let i = 0; i < u.flyZ.length; i++) expect(u.flies[i * 4 + 3]).toBeLessThan(0.01);
	});
});
