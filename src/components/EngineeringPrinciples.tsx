export interface EngineeringPrinciple {
	id: string;
	/** The capability this principle belongs with on the home page. */
	capabilityId: string;
	title: string;
	body: string;
}

/** UI copy from the copy deck's "Engineering principles". */
export const ENGINEERING_PRINCIPLES: readonly EngineeringPrinciple[] = [
	{
		id: "end-to-end",
		capabilityId: "product",
		title: "One change, every layer.",
		body: "A feature isn't done until its API check, database change, and tests ship with the screen.",
	},
	{
		id: "data",
		capabilityId: "data",
		title: "Change the database on purpose.",
		body: "Every schema change ships as a versioned migration, reviewed with the code that depends on it.",
	},
	{
		id: "native",
		capabilityId: "mobile",
		title: "Work with the platform.",
		body: "I start with shared code and drop into native APIs only where Android and iOS differ, as they do for in-app updates.",
	},
	{
		id: "boundaries",
		capabilityId: "access",
		title: "Enforce access on the server.",
		body: "Hiding a button isn't security. I check permissions in the API and scope queries to the right organization.",
	},
	{
		id: "delivery",
		capabilityId: "delivery",
		title: "Make releases easy to check.",
		body: "If a change can't be checked automatically and rolled back, it isn't ready to ship.",
	},
];
