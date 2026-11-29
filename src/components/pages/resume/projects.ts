import type { ExperienceContent, ProjectContent } from "../../../types/content";

const key = (value: string) => value.trim().toLowerCase();

/**
 * Splits projects for the résumé. A project named after an employer (Kuno,
 * Tilleli) is the product that role worked on, so it belongs with the role
 * under Experience rather than repeated under Selected projects. The rest are
 * listed featured first, then any other non-experiment work.
 */
export function splitResumeProjects(experience: ExperienceContent[], projects: ProjectContent[]) {
	const companies = new Set(experience.map((role) => key(role.company)).filter(Boolean));
	const products = new Map<string, ProjectContent>();
	const own: ProjectContent[] = [];
	for (const project of projects) {
		const match = [key(project.title), key(project.slug)].find((name) => companies.has(name));
		if (match && !products.has(match)) products.set(match, project);
		else if (!match) own.push(project);
	}
	const selected = [
		...own.filter((project) => project.featured),
		...own.filter((project) => !project.featured && project.category !== "experiment"),
	];
	return { products, selected };
}
