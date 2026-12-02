import * as v from "valibot";

export const workSearchSchema = v.object({
	group: v.fallback(v.picklist(["all", "product", "open-source", "experiment"]), "all"),
});

export const linksSearchSchema = v.object({
	kind: v.fallback(v.picklist(["all", "social", "contact", "work", "story", "other"]), "all"),
});

export type WorkSearch = v.InferOutput<typeof workSearchSchema>;
export type LinksSearch = v.InferOutput<typeof linksSearchSchema>;
