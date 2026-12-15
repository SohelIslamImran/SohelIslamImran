export interface StackLayer {
	id: string;
	name: string;
	sentence: string;
	tools: readonly string[];
}

export const STACK_LAYERS: readonly StackLayer[] = [
	{
		id: "interface",
		name: "Interface",
		sentence:
			"The part customers judge you by. I build web and mobile interfaces that stay quick and match what the server will allow.",
		tools: ["React", "React Native", "TypeScript"],
	},
	{
		id: "api",
		name: "API",
		sentence:
			"Every request is validated and checked against who is asking, so the rules hold whichever screen sends it.",
		tools: ["Typed APIs", "Webhooks", "Background jobs"],
	},
	{
		id: "access",
		name: "Access",
		sentence:
			"Single sign-on and roles for each company, so every customer sees only its own data.",
		tools: ["SSO", "OIDC", "RBAC"],
	},
	{
		id: "data",
		name: "Data",
		sentence:
			"Schemas shaped around the business, changed through migrations that are safe to run on live data.",
		tools: ["PostgreSQL", "SQL", "Redis"],
	},
	{
		id: "infrastructure",
		name: "Infrastructure",
		sentence:
			"Infrastructure defined as code, with each deployment allowed to touch only what it needs.",
		tools: ["AWS", "Terraform", "Docker"],
	},
	{
		id: "release",
		name: "Release",
		sentence: "Automated checks before every release, and a tested way back if one goes wrong.",
		tools: ["CI/CD", "GitHub Actions", "Playwright"],
	},
];
