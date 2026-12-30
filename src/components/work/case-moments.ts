import type { ProjectContent } from "../../types/content";

export const CASE_DEMOS = {
	"expo-in-app-updates": "how-it-works",
	ghosttime: "try-it",
	kuno: "invite",
} as const satisfies Readonly<Record<string, string>>;

export type CaseDemo = (typeof CASE_DEMOS)[keyof typeof CASE_DEMOS];
export type CaseMoment = CaseDemo | "anatomy";

export function caseDemo(project: Pick<ProjectContent, "id">): CaseDemo | undefined {
	return Object.hasOwn(CASE_DEMOS, project.id)
		? CASE_DEMOS[project.id as keyof typeof CASE_DEMOS]
		: undefined;
}

export function caseMoments(project: Pick<ProjectContent, "id">): readonly CaseMoment[] {
	const demo = caseDemo(project);
	if (demo === "invite") return [demo, "anatomy"];
	return [demo ?? "anatomy"];
}

export function caseMomentTarget(moment: CaseMoment): `project-${CaseMoment}` {
	return `project-${moment}`;
}

export const CASE_MOMENT_TARGETS: readonly string[] = [
	...new Set<CaseMoment>(["anatomy", ...Object.values(CASE_DEMOS)]),
].map(caseMomentTarget);
