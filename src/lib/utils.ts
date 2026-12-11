export { cn } from "cn";

const englishPlurals = new Intl.PluralRules("en");

export function pluralize(count: number, one: string, many = `${one}s`): string {
	return `${count} ${englishPlurals.select(count) === "one" ? one : many}`;
}
