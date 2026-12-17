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
			"The part customers judge you by. I build web and mobile screens that only offer what the server will allow.",
		tools: ["React", "React Native", "TypeScript"],
	},
	{
		id: "api",
		name: "API",
		sentence:
			"I validate each request and check who is asking on the server, so the rules hold even when a request skips the screen.",
		tools: ["Typed APIs", "Webhooks", "Background jobs"],
	},
	{
		id: "data",
		name: "Data",
		sentence:
			"Schemas shaped around the business, with each migration reviewed for its effect on live data.",
		tools: ["PostgreSQL", "SQL", "Redis"],
	},
	{
		id: "access",
		name: "Security",
		sentence:
			"Single sign-on, roles for each company, and checks on the server, so every customer sees only its own data.",
		tools: ["SSO", "OIDC", "RBAC"],
	},
	{
		id: "infrastructure",
		name: "Infrastructure",
		sentence: "Defined as code, with each deployment allowed to touch only what it needs.",
		tools: ["AWS", "Terraform", "Docker"],
	},
	{
		id: "release",
		name: "Release",
		sentence: "Automated checks before a release, and a quick way back if one goes wrong.",
		tools: ["CI/CD", "GitHub Actions", "Playwright"],
	},
];
