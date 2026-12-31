import { linkableProjects, projectSlug } from "../work/project-utils";
import { projectAnatomy } from "../work/anatomy";
import type { ProjectContent } from "../../types/content";

export interface PaletteProjectItem {
	id: string;
	slug: string;
	target: string;
	label: string;
	detail?: string;
	keywords: string;
}

export function paletteProjects(
	projects: readonly ProjectContent[] | null | undefined,
): PaletteProjectItem[] {
	if (!projects?.length) return [];
	const linkable = new Set(linkableProjects(projects));
	return projects
		.filter((project) => linkable.has(project))
		.map((project) => {
			const slug = projectSlug(project);
			return {
				id: `project-${project.id}`,
				slug,
				target: `/work/${encodeURIComponent(slug)}`,
				label: project.title.trim(),
				detail: project.summary.trim() || undefined,
				keywords: [
					project.category,
					project.year,
					project.role,
					...project.tags,
					...project.highlights,
					...projectAnatomy(project).layers.flatMap((layer) => (layer.touched ? [layer.name] : [])),
				].join(" "),
			};
		});
}
