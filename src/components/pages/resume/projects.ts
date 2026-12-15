import type { ExperienceContent, ProjectContent } from "../../../types/content";

const key = (value: string) => value.trim().toLowerCase();

export const RESUME_PROJECT_LIMIT = 2;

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
	].slice(0, RESUME_PROJECT_LIMIT);
	return { products, selected };
}
