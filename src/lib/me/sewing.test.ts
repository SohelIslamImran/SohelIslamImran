import { describe, expect, it } from "bun:test";
import { INITIAL_PORTFOLIO_CONTENT as content } from "../../content/initial";
import { exhibitFor } from "./exhibits";
import { AT_REST, FEATURE_LIMIT, featureStitches } from "./features";
import { arrange } from "./framing";
import { greeting } from "./lines";
import { fieldAt, quiltField, quiltRows } from "./quilt";
import { speechWords, wordAt } from "./speech";
import { stitchBitmap } from "./stitch";

describe("sewing", () => {
	it("covers a shape with stitches of its own colour, the same way each time", () => {
		const width = 60;
		const data = new Uint8ClampedArray(width * width * 4).fill(255);
		for (let i = 0; i < data.length; i += 4) data.set([200, 40, 30], i);
		const plan = { spacing: () => 5, inside: (x: number) => x < 30 };
		const stitches = stitchBitmap({ width, height: width, data }, plan);
		expect(stitches.length).toBeGreaterThan(40);
		expect(stitches.every(({ x, r, b }) => x < 30 && r > b * 3)).toBe(true);
		expect(stitchBitmap({ width, height: width, data }, plan)).toEqual(stitches);
	});

	it("never needs more feature stitches than the buffer holds", () => {
		for (const open of [0, 0.5, 1])
			for (const smile of [0, 1])
				for (const lid of [0, 0.5, 1]) {
					const face = { ...AT_REST, open, smile, lidLeft: lid, lidRight: lid, squint: 1 };
					const sewn = featureStitches(face);
					expect(sewn.length).toBeLessThanOrEqual(FEATURE_LIMIT);
					expect(sewn.every(({ x, y, length }) => Number.isFinite(x + y + length))).toBe(true);
				}
	});

	it("quilts around the portrait, never across it", () => {
		const field = quiltField();
		const rows = quiltRows(field, [[1, 2, 3]]);
		expect(rows.length).toBeGreaterThan(1500);
		expect(rows.every(({ x, y }) => fieldAt(field, x, y) > 10)).toBe(true);
	});
});

describe("staging", () => {
	it("keeps the portrait and the exhibit apart at every size", () => {
		for (const [width, height] of [
			[1920, 1080],
			[1280, 800],
			[1024, 768],
		] as const) {
			const { portrait, motif, card, narrow } = arrange(width, height, true);
			expect(narrow).toBe(false);
			expect(portrait.x + 610 * portrait.scale).toBeLessThan(motif.x - motif.size / 2);
			expect(card.x + card.width / 2).toBeLessThanOrEqual(width);
		}
		const phone = arrange(390, 844, true);
		expect(phone.narrow).toBe(true);
		expect(phone.motif.y + phone.motif.size / 2).toBeLessThan(phone.portrait.y + 60);
	});

	it("times words in order and finds the one being said", () => {
		const words = speechWords("Hello there, friend.", (word) => word.length * 0.05, 3);
		expect(words.map((word) => word.at)).toEqual(
			words.map((word) => word.at).sort((a, b) => a - b),
		);
		expect(words.at(-1)!.at).toBeLessThan(3);
		expect(wordAt(words, 0)).toBe(-1);
		expect(wordAt(words, 99)).toBe(2);
	});

	it("has an exhibit for every project, and none for what does not exist", () => {
		for (const project of content.projects) {
			const show = { kind: "show", target: `project:${project.slug}` } as const;
			expect(exhibitFor(show, content)?.links[0]?.href).toBe(`/work/${project.slug}`);
		}
		expect(exhibitFor({ kind: "show", target: "project:nope" }, content)).toBeUndefined();
		expect(exhibitFor({ kind: "show", target: "me-name" }, content)).toBeUndefined();
		expect(exhibitFor({ kind: "navigate", href: "/" }, content)).toBeUndefined();
	});

	it("greets a stranger, and remembers a returning visitor by name", () => {
		expect(greeting("Sohel", { chats: 0 }, 9)).toStartWith("Good morning. I'm Sohel.");
		expect(greeting("Sohel", { chats: 2, name: "Maya" }, 19)).toBe(
			"Good evening, Maya. Good to see you again.",
		);
	});
});
