import { describe, expect, it } from "vitest";
import { planBabble } from "./babble";

const fixed = () => 0.5;

describe("planBabble (the creature voice)", () => {
	it("gives each word one to three syllables, in order, without overlaps", () => {
		const plan = planBabble("Hi! I'm Wisp. Want to see his extraordinary work?", undefined, fixed);
		expect(plan.syllables.length).toBeGreaterThanOrEqual(9);
		expect(plan.syllables.length).toBeLessThanOrEqual(3 * 9);
		for (let i = 1; i < plan.syllables.length; i++) {
			const before = plan.syllables[i - 1]!;
			expect(plan.syllables[i]!.at).toBeGreaterThanOrEqual(before.at + before.duration);
		}
		const last = plan.syllables.at(-1)!;
		expect(plan.duration).toBeCloseTo(last.at + last.duration);
	});

	it("rises at the end of a question and falls at the end of a statement", () => {
		const question = planBabble("Is that his best work?", undefined, fixed).syllables.at(-1)!;
		const statement = planBabble("That is his best work.", undefined, fixed).syllables.at(-1)!;
		expect(question.pitchEnd).toBeGreaterThan(question.pitch);
		expect(statement.pitchEnd).toBeLessThan(statement.pitch);
	});

	it("sings the same word on the same note, so it sounds like a language", () => {
		const a = planBabble("wisp", undefined, fixed).syllables[0]!.pitch;
		const b = planBabble("wisp", undefined, fixed).syllables[0]!.pitch;
		expect(a).toBe(b);
		expect(planBabble("kuno", undefined, fixed).syllables[0]!.pitch).not.toBe(a);
	});

	it("is brighter when happy and lower when sleepy", () => {
		const happy = planBabble("hello there", "happy", fixed).syllables[0]!.pitch;
		const sleepy = planBabble("hello there", "sleepy", fixed).syllables[0]!.pitch;
		expect(happy).toBeGreaterThan(sleepy);
	});

	it("takes a breath at commas and between sentences", () => {
		const [first, second] = planBabble("hi, hi", undefined, fixed).syllables;
		const [one, two] = planBabble("hi hi", undefined, fixed).syllables;
		const gap = (a: typeof first, b: typeof first) => b!.at - (a!.at + a!.duration);
		expect(gap(first, second)).toBeGreaterThan(gap(one, two) + 0.1);
	});

	it("talks faster instead of longer for long sentences", () => {
		const long = planBabble(`${"wonderful ".repeat(40)}.`, undefined, fixed);
		expect(long.duration).toBeLessThan(6);
	});

	it("has nothing to say for punctuation or an empty line", () => {
		expect(planBabble("…!?", undefined, fixed).syllables).toEqual([]);
		expect(planBabble("", undefined, fixed).duration).toBe(0);
	});
});
