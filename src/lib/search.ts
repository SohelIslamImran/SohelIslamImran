import { z } from "zod/mini";

export const workSearchSchema = z.object({
	group: z.catch(z.enum(["all", "product", "open-source", "experiment"]), "all"),
});

export const linksSearchSchema = z.object({
	kind: z.catch(z.enum(["all", "social", "contact", "work", "story", "other"]), "all"),
});

export type WorkSearch = z.infer<typeof workSearchSchema>;
export type LinksSearch = z.infer<typeof linksSearchSchema>;
