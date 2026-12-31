import { createCn } from "cn/config";

export const cn = createCn({
	extend: {
		classGroups: {
			"font-size": [{ text: ["display", "title", "headline", "lead", "body", "small", "caption"] }],
		},
	},
});

const englishPlurals = new Intl.PluralRules("en");

export function pluralize(count: number, one: string, many = `${one}s`): string {
	return `${count} ${englishPlurals.select(count) === "one" ? one : many}`;
}
