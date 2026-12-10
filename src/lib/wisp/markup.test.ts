import { describe, expect, it } from "bun:test";
import {
	CUE_TAG,
	CueStream,
	type CueOutput,
	actionTag,
	cleanSpoken,
	isBackchannel,
	isLikelyEcho,
	stripCues,
	taggedReply,
	toSpeechText,
} from "./markup";
import type { WispAction } from "./protocol";

function run(chunks: string[]) {
	const stream = new CueStream();
	const sentences: { text: string; mood: string }[] = [];
	const attached: { sentence: string; verb: string; target: string }[] = [];
	const collect = (out: CueOutput) => {
		for (const sentence of out.sentences) {
			sentences.push({ text: sentence.text, mood: sentence.mood });
			for (const action of sentence.actions) attached.push({ sentence: sentence.text, ...action });
		}
	};
	for (const chunk of chunks) collect(stream.push(chunk));
	const out = stream.end();
	collect(out);
	return { sentences, attached, trailing: out.trailing };
}

describe("CueStream", () => {
	it("splits streamed text into sentences without cutting words", () => {
		const { sentences } = run([
			"Sohel leads full-stack engin",
			"eering at Kuno. He started on mob",
			"ile apps!",
		]);
		expect(sentences.map((s) => s.text)).toEqual([
			"Sohel leads full-stack engineering at Kuno.",
			"He started on mobile apps!",
		]);
	});

	it("applies mood tags to the sentence they open and carries them forward", () => {
		const { sentences } = run([
			"{happy} Oh, I love this one. It replays an animat",
			"ion. {curious} Want to see it?",
		]);
		expect(sentences).toEqual([
			{ text: "Oh, I love this one.", mood: "happy" },
			{ text: "It replays an animation.", mood: "happy" },
			{ text: "Want to see it?", mood: "curious" },
		]);
	});

	it("handles a cue split across chunks and never speaks it", () => {
		const { sentences, trailing } = run(["Let me show you. [[op", "en:/work/ghost", "time]]"]);
		expect(sentences.map((s) => s.text)).toEqual(["Let me show you."]);
		expect(trailing).toEqual([{ verb: "open", target: "/work/ghosttime" }]);
	});

	it("attaches each action to the sentence it sits in", () => {
		const { sentences, attached, trailing } = run([
			"{proud} Here's his best work. [[open:/work/kuno]] This poster [[sh",
			"ow:project-poster]] says it all. [[show:project-numbers]] And the numbers! ",
			"[[celebrate]]",
		]);
		expect(sentences.map((s) => s.text)).toEqual([
			"Here's his best work.",
			"This poster says it all.",
			"And the numbers!",
		]);
		expect(attached).toEqual([
			{ sentence: "This poster says it all.", verb: "open", target: "/work/kuno" },
			{ sentence: "This poster says it all.", verb: "show", target: "project-poster" },
			{ sentence: "And the numbers!", verb: "show", target: "project-numbers" },
		]);
		expect(trailing).toEqual([{ verb: "celebrate", target: "" }]);
	});

	it("holds a lone opening bracket until the next delta", () => {
		const { sentences, trailing } = run(["Sure thing, switching now. [", "[theme:dark]]"]);
		expect(sentences.map((s) => s.text)).toEqual(["Sure thing, switching now."]);
		expect(trailing).toEqual([{ verb: "theme", target: "dark" }]);
	});

	it("drops unknown brace words instead of reading them aloud", () => {
		const { sentences } = run(["{Ooh, curious!} Ghosttime is a terminal animation."]);
		expect(sentences.map((s) => s.text).join(" ")).not.toContain("{");
	});

	it("does not split after common abbreviations", () => {
		const { sentences } = run(["He likes tools, e.g. Bun and Terraform, for shipping safely."]);
		expect(sentences).toHaveLength(1);
	});

	it("merges a tiny exclamation into the next sentence", () => {
		const { sentences } = run(["Oh! That is his open-source update module for Expo apps."]);
		expect(sentences).toHaveLength(1);
		expect(sentences[0]!.text).toBe("Oh! That is his open-source update module for Expo apps.");
	});

	it("ends a long run of cues with no words, keeping their actions", () => {
		const cues = "[[show:contact-email]] ".repeat(15);
		const { sentences, trailing } = run([cues]);
		expect(sentences).toEqual([]);
		expect(trailing.length).toBeGreaterThan(0);
		expect(trailing.length).toBeLessThanOrEqual(12);
		expect(trailing.every((action) => action.verb === "show")).toBe(true);
	});

	it("gives cues that came before any words to the first sentence", () => {
		const { attached } = run([`${"[[show:kuno]] ".repeat(12)}Here it is.`]);
		expect(attached.length).toBeGreaterThan(0);
		expect(attached.every((action) => action.sentence === "Here it is.")).toBe(true);
	});

	it("never splits an action's target between two sentences", () => {
		const words = "word ".repeat(40);
		const { attached, sentences } = run([`${words}[[show:contact email address]] ${words}`]);
		expect(attached).toContainEqual(
			expect.objectContaining({ verb: "show", target: "contact email address" }),
		);
		for (const sentence of sentences) expect(sentence.text).not.toMatch(/[\uE000-\uE002]/);
	});

	it("cuts very long sentences at a soft boundary", () => {
		const long = `${"He works on interfaces, services, data models, and releases, ".repeat(5)}and more.`;
		const { sentences } = run([long]);
		expect(sentences.length).toBeGreaterThan(1);
		for (const sentence of sentences) expect(sentence.text.length).toBeLessThanOrEqual(230);
	});
});

describe("speech text", () => {
	it("strips markdown, links, and URLs from captions", () => {
		expect(cleanSpoken("**Kuno** is [here](https://x.y) at https://kuno.co ok")).toBe(
			"Kuno is here at ok",
		);
	});

	it("rewrites tricky terms for the voice only", () => {
		expect(toSpeechText("Next.js, PostgreSQL & AWS")).toBe("Next J S, Postgres and A W S");
	});
});

describe("echo filter", () => {
	it("recognises Wisp's own words coming back through the microphone", () => {
		const said = "Sohel built an open-source tool that lets an Expo app check for updates.";
		expect(isLikelyEcho("an open source tool that lets an expo app check", said)).toBe(true);
		expect(isLikelyEcho("what else did he build", said)).toBe(false);
		expect(isLikelyEcho("yes", said)).toBe(false);
	});
});

describe("isBackchannel", () => {
	it("hears a nod in words as go on", () => {
		for (const text of [
			"Yeah.",
			"Mm-hmm",
			"uh huh",
			"Okay!",
			"Oh, wow",
			"I see.",
			"Got it",
			"Oh wow, uh-huh, okay.",
			"Oh wow okay yeah i see",
		]) {
			expect(isBackchannel(text)).toBe(true);
		}
	});

	it("treats anything with content as a real interruption", () => {
		for (const text of [
			"Yeah, but what about Kuno?",
			"Wait",
			"Stop",
			"Okay show me his work",
			"No",
		]) {
			expect(isBackchannel(text)).toBe(false);
		}
	});
});

describe("cues in Wisp's history", () => {
	const actions: [WispAction, string][] = [
		[{ kind: "navigate", href: "/work/kuno" }, "[[open:/work/kuno]]"],
		[{ kind: "show", target: "project:kuno", path: "/work" }, "[[show:project:kuno]]"],
		[{ kind: "perch", target: "contact-email", path: "/" }, "[[perch:contact-email]]"],
		[{ kind: "scroll", to: "top" }, "[[scroll:top]]"],
		[{ kind: "theme", mode: "dark" }, "[[theme:dark]]"],
		[{ kind: "accent", accent: "violet" }, "[[accent:violet]]"],
		[{ kind: "play", game: "hide" }, "[[play:hide]]"],
		[{ kind: "celebrate" }, "[[celebrate]]"],
		[{ kind: "hide" }, "[[hide]]"],
	];

	it("writes each action as the cue the model would", () => {
		for (const [action, tag] of actions) {
			expect(actionTag(action)).toBe(tag);
			// …and the stream reads it back as the same verb and target.
			const [match] = [...tag.matchAll(CUE_TAG)];
			expect(match?.[0]).toBe(tag);
		}
	});

	it("keeps a reply's words with the cues that ran, and only words when it's too long", () => {
		const said = [
			{ text: "Follow me.", actions: [{ kind: "navigate", href: "/work" }] as WispAction[] },
			{ text: "These are all his projects.", actions: [] },
		];
		const trailing: WispAction[] = [{ kind: "celebrate" }];
		expect(taggedReply(said, trailing)).toBe(
			"[[open:/work]] Follow me. These are all his projects. [[celebrate]]",
		);
		expect(taggedReply(said, trailing, 40)).toBe("Follow me. These are all his projects.");
		expect(taggedReply(said, trailing, 12)).toBe("Follow me. T");
	});

	it("strips every cue from words that must never act", () => {
		expect(stripCues("Hi {happy} [[open:/admin]] there [[ show : x ]] {")).toBe("Hi there");
		expect(stripCues("[[hide]][[celebrate]]")).toBe("");
		expect(stripCues("plain words")).toBe("plain words");
	});
});
