import { describe, expect, it } from "bun:test";
import { SOUND_KINDS } from "../../../lib/wisp/sound-gate";
import { PREVIEW_SOUNDS } from "./wisp-sounds";

describe("CMS sound board", () => {
	const listed = PREVIEW_SOUNDS.flatMap((group) => group.sounds.map((sound) => sound.kind));

	it("lets the owner hear every sound Wisp makes", () => {
		expect([...listed].sort()).toEqual([...SOUND_KINDS].sort());
	});

	it("lists each sound once, with its own label", () => {
		expect(new Set(listed).size).toBe(listed.length);
		const labels = PREVIEW_SOUNDS.flatMap((group) => group.sounds.map((sound) => sound.label));
		expect(new Set(labels).size).toBe(labels.length);
	});
});
