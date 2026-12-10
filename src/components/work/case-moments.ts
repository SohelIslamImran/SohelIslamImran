import type { ProjectContent } from "../../types/content";

/**
 * The interactive middle of a case study. Most show where the project sits
 * in the stack (`anatomy`); the projects listed here have a demo of their
 * own instead. This is the one list: the page renders each demo
 * (`routes/work_.$slug.tsx`, which must have a renderer for every entry) and
 * Wisp knows them by the same names (`server/wisp/knowledge.server.ts`,
 * `actions.server.ts`). Each is a section with the id and `data-wisp-target`
 * `project-<moment>`.
 */
export const CASE_DEMOS = {
	"expo-in-app-updates": "how-it-works",
	ghosttime: "try-it",
} as const satisfies Readonly<Record<string, string>>;

export type CaseDemo = (typeof CASE_DEMOS)[keyof typeof CASE_DEMOS];
export type CaseMoment = CaseDemo | "anatomy";

/** The demo a project's case study has in place of the stack diagram, if any. */
export function caseDemo(project: Pick<ProjectContent, "id">): CaseDemo | undefined {
	return Object.hasOwn(CASE_DEMOS, project.id)
		? CASE_DEMOS[project.id as keyof typeof CASE_DEMOS]
		: undefined;
}

/** A case study part's `data-wisp-target` (and section id). */
export function caseMomentTarget(moment: CaseMoment): `project-${CaseMoment}` {
	return `project-${moment}`;
}

/** Every interactive part a case study can have, as `data-wisp-target` names. */
export const CASE_MOMENT_TARGETS: readonly string[] = [
	...new Set<CaseMoment>(["anatomy", ...Object.values(CASE_DEMOS)]),
].map(caseMomentTarget);
