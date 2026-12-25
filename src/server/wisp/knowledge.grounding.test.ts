import { describe, expect, it } from "bun:test";

import { INITIAL_PORTFOLIO_CONTENT } from "../../content/initial";
import { DETAILS_CHARS, buildKnowledge, detailsFor } from "./knowledge.server";

const knowledge = buildKnowledge(INITIAL_PORTFOLIO_CONTENT);

describe("grounded project retrieval", () => {
	it("recognises a project category as a useful question", () => {
		const details = detailsFor(knowledge, {
			question: "What open source work is here?",
			history: [],
			context: { path: "/" },
		});
		expect(details).toContain("expo-in-app-updates [/work/expo-in-app-updates]");
	});

	it("lets the page section focus a broad follow-up", () => {
		const details = detailsFor(knowledge, {
			question: "tell me more",
			history: [],
			context: { path: "/", section: "work" },
		});
		expect(details).toContain("Kuno [/work/kuno]");
		expect(details.length).toBeLessThanOrEqual(DETAILS_CHARS);
		expect(
			detailsFor(knowledge, {
				question: "hello",
				history: [],
				context: { path: "/", section: "work" },
			}),
		).toBe("");
	});
});
