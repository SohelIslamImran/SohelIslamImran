export function fuzzyScore(query: string, text: string): number | null {
	const needle = normalize(query);
	if (!needle) return 0;
	const haystack = normalize(text);
	if (!haystack) return null;

	const direct = haystack.indexOf(needle);
	if (direct !== -1) {
		const atWordStart = direct === 0 || isBoundary(haystack[direct - 1]);
		return (
			1000 - direct * 2 + (atWordStart ? 200 : 0) + (direct === 0 ? 150 : 0) - haystack.length * 0.1
		);
	}

	let best: number | null = null;
	for (let start = haystack.indexOf(needle.charAt(0)); start !== -1;) {
		if (start === 0 || isBoundary(haystack[start - 1])) {
			const score = scatteredScore(needle, haystack, start);
			if (score !== null && (best === null || score > best)) best = score;
		}
		start = haystack.indexOf(needle.charAt(0), start + 1);
	}
	return best;
}

function scatteredScore(needle: string, haystack: string, start: number): number | null {
	let score = 0;
	let position = start;
	let previousMatch = -2;
	let firstMatch = -1;
	for (const character of needle) {
		if (character === " ") continue;
		const index = haystack.indexOf(character, position);
		if (index === -1) return null;
		if (firstMatch === -1) firstMatch = index;
		if (index === previousMatch + 1) score += 12;
		if (index === 0 || isBoundary(haystack[index - 1])) score += 18;
		if (index > start) score -= Math.min(index - position, 12);
		previousMatch = index;
		position = index + 1;
	}
	const span = previousMatch - firstMatch + 1;
	if (span > needle.replaceAll(" ", "").length * 3 + 2) return null;
	return score - haystack.length * 0.1;
}

function normalize(value: string): string {
	return value.normalize("NFD").replace(/[̀-ͯ]/gu, "").toLowerCase().trim().replace(/\s+/gu, " ");
}

function isBoundary(character: string | undefined): boolean {
	return character === undefined || /[\s\-_/.@]/u.test(character);
}

export function scoreItem(query: string, label: string, keywords = ""): number | null {
	const labelScore = fuzzyScore(query, label);
	const keywordScore =
		keywords && normalize(keywords).includes(normalize(query)) ? fuzzyScore(query, keywords) : null;
	if (labelScore === null && keywordScore === null) {
		const words = normalize(query).split(" ").filter(Boolean);
		if (words.length < 2) return null;
		const scores = words.map((word) => scoreItem(word, label, keywords));
		return scores.some((score) => score === null)
			? null
			: Math.min(...scores.map((score) => score ?? 0)) - 100;
	}
	return Math.max(labelScore === null ? -Infinity : labelScore + 40, keywordScore ?? -Infinity);
}

export function nearlySame(query: string, label: string): boolean {
	const typed = normalize(query);
	if (typed.length < 4) return false;
	return [normalize(label), ...normalize(label).split(/[\s\-_/.]/u)].some((word) =>
		oneSlip(typed, word),
	);
}

function oneSlip(a: string, b: string): boolean {
	if (Math.abs(a.length - b.length) > 1) return false;
	let start = 0;
	while (start < a.length && a[start] === b[start]) start += 1;
	const restA = a.slice(start);
	const restB = b.slice(start);
	return (
		restA.slice(1) === restB.slice(1) ||
		restA.slice(1) === restB ||
		restA === restB.slice(1) ||
		(restA.slice(2) === restB.slice(2) && restA[0] === restB[1] && restA[1] === restB[0])
	);
}
