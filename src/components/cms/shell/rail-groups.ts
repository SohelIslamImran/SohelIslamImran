import { SECTIONS, SECTION_GROUPS, type SectionGroup } from "../sections/registry";

export type FoldableGroup = Exclude<SectionGroup, "links" | "assistant">;

export const RAIL_GROUPS_STORAGE_KEY = "cms:rail-open-groups";

export function isFoldableGroup(group: SectionGroup): group is FoldableGroup {
	return group !== "links" && group !== "assistant";
}

export function initialOpenGroups(pathname: string): ReadonlySet<FoldableGroup> {
	const sectionId = /^(?:\/cms)?\/content\/([^/]+)\/?$/u.exec(pathname)?.[1];
	const group = SECTIONS.find((section) => section.id === sectionId)?.group;
	return new Set(group && isFoldableGroup(group) ? [group] : []);
}

export function parseStoredOpenGroups(value: string | null): ReadonlySet<FoldableGroup> | null {
	if (value === null) return null;

	try {
		const groups: unknown = JSON.parse(value);
		if (!Array.isArray(groups)) return null;
		return new Set(
			SECTION_GROUPS.map(({ id }) => id).filter(
				(id): id is FoldableGroup => isFoldableGroup(id) && groups.includes(id),
			),
		);
	} catch {
		return null;
	}
}
