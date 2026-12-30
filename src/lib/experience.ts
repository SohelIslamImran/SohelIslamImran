import type { ExperienceContent } from "../types/content";

export interface CompanyGroup {
	company: string;
	period: string;
	current: boolean;
	roles: ExperienceContent[];
}

const RANGE_SEPARATOR = /\s*[—–]\s*/;

function periodBounds(period: string): [string, string] {
	const parts = period.split(RANGE_SEPARATOR);
	return parts.length < 2 ? [period, period] : [parts[0], parts[parts.length - 1]];
}

export function groupExperienceByCompany(experience: ExperienceContent[]): CompanyGroup[] {
	const groups: CompanyGroup[] = [];
	for (const item of experience) {
		const previous = groups.at(-1);
		if (previous && previous.company.toLowerCase() === item.company.toLowerCase()) {
			previous.roles.push(item);
			previous.current ||= item.current === true;
			previous.period = `${periodBounds(item.period)[0]} – ${periodBounds(previous.roles[0].period)[1]}`;
			continue;
		}
		groups.push({
			company: item.company,
			period: item.period,
			current: item.current === true,
			roles: [item],
		});
	}
	return groups;
}

const NUMBER_WORDS = [
	"zero",
	"one",
	"two",
	"three",
	"four",
	"five",
	"six",
	"seven",
	"eight",
	"nine",
	"ten",
	"eleven",
	"twelve",
];
const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
const MONTH_YEAR =
	/\b(?:(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?\s+)?((?:19|20)\d{2})\b/iu;

function monthIndex(text: string, bareYearMonth: number): number | null {
	const match = MONTH_YEAR.exec(text);
	if (!match?.[2]) return null;
	const month = match[1] ? MONTHS.indexOf(match[1].toLowerCase()) : bareYearMonth;
	return Number(match[2]) * 12 + month;
}

function countWord(count: number, one: string, many: string) {
	return `${NUMBER_WORDS[count] ?? String(count)} ${count === 1 ? one : many}`;
}

export function careerSummary(experience: ExperienceContent[], now: Date): string {
	const invitation = "Open a role to see what I was responsible for.";
	const today = now.getUTCFullYear() * 12 + now.getUTCMonth();
	const starts: number[] = [];
	const ends: number[] = [];
	for (const role of experience) {
		const [from, to] = periodBounds(role.period);
		const start = monthIndex(from, 11);
		if (start === null) continue;
		starts.push(start);
		ends.push(role.current || /\bpresent\b/iu.test(to) ? today : (monthIndex(to, 11) ?? start));
	}
	const companies = new Set(
		experience.map((role) => role.company.trim().toLowerCase()).filter(Boolean),
	).size;
	if (!starts.length || !companies) return invitation;
	const span = Math.max(
		1,
		Math.floor((Math.min(Math.max(...ends), today) - Math.min(...starts)) / 12),
	);
	const lead = countWord(span, "year", "years");
	return `${lead[0].toUpperCase()}${lead.slice(1)}, ${countWord(companies, "company", "companies")}. ${invitation}`;
}
