export function skillToken(name: string) {
	return `skill-${name
		.toLowerCase()
		.replace(/[^a-z\d]+/gu, "-")
		.replace(/^-+|-+$/gu, "")}`;
}
