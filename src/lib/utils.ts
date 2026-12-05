export { cn } from "cn";

const englishPlurals = new Intl.PluralRules("en");

/** "1 project", "8 projects". Pass `many` when adding "s" is wrong ("company" → "companies"). */
export function pluralize(count: number, one: string, many = `${one}s`): string {
	return `${count} ${englishPlurals.select(count) === "one" ? one : many}`;
}
