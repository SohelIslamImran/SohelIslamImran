import { describe, expect, it } from "bun:test";
import { INITIAL_PORTFOLIO_CONTENT } from "../content/initial";
import type { ExperienceContent } from "../types/content";
import { careerSummary } from "./experience";

const role = (company: string, period: string, current = false) =>
	({ id: company, company, role: "Engineer", period, current }) as ExperienceContent;

describe("careerSummary", () => {
	it("counts whole years from the first role and the companies worked for", () => {
		const { experience } = INITIAL_PORTFOLIO_CONTENT;
		expect(careerSummary(experience, new Date("2026-12-18"))).toBe(
			"Five years, three companies. Open a role to see what I was responsible for.",
		);
		expect(careerSummary(experience, new Date("2027-01-15"))).toStartWith("Five years");
		expect(careerSummary(experience, new Date("2027-07-15"))).toStartWith("Six years");
	});

	it("stops counting when the last role ended", () => {
		const past = [role("Acme", "Jul 2021 — Sep 2021")];
		expect(careerSummary(past, new Date("2026-12-18"))).toStartWith("One year, one company.");
		const closed = [role("Acme", "Jan 2020 — Mar 2023"), role("Beta", "2019 — 2020")];
		expect(careerSummary(closed, new Date("2026-12-18"))).toStartWith(
			"Three years, two companies.",
		);
	});

	it("treats a present role as running until today", () => {
		const ongoing = [role("Acme", "Mar 2024 — present", true)];
		expect(careerSummary(ongoing, new Date("2026-03-01"))).toStartWith("Two years");
		expect(careerSummary(ongoing, new Date("2026-02-01"))).toStartWith("One year");
	});

	it("falls back to the invitation when nothing is dated", () => {
		expect(careerSummary([], new Date("2026-12-18"))).toBe(
			"Open a role to see what I was responsible for.",
		);
	});
});
