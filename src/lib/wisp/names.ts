/**
 * Puts the portfolio's own names back into what Wisp heard.
 *
 * Small speech models are weakest at proper nouns: "Kuno" comes back as
 * "QNO", "TailSync" as "tail sink", "Sohel" as "so hell". The words around
 * them are fine. So spoken questions (never typed ones) pass through here:
 * any one to three heard words that *sound* like a name on the site (same
 * consonant skeleton, same first sound, similar length) become that name,
 * and the brains and notes then find the project.
 *
 * Deliberately cautious: everyday words are never replaced ("tell" is never
 * "Tilleli"), and a name has to sound nearly the same, not merely share
 * letters.
 */

/** Everyday words a name never replaces, however alike they sound. */
const EVERYDAY = new Set(
	(
		"a about after again all also am an and any are as ask at be been before being but by can could " +
		"did do does doing done for from get go going good got had has have he her here him his how i if " +
		"in into is it its just know like look make me more most much my need no not now of off on one " +
		"only or other our out over please say see she show so some soul still take tell than thank thanks " +
		"that the their them then there these they thing think this those time to too up us very want was " +
		"way we well were what when where which who why will with work would yes you your hello hi hey " +
		"okay ok project projects job jobs company built build made skills story resume contact email"
	).split(" "),
);

/**
 * A rough sound skeleton: the consonants as they are said (a hard C or Q is
 * K, PH is F…), repeats merged, vowels gone except a leading one.
 */
export function soundKey(word: string): string {
	let text = word.toLowerCase().replace(/[^a-z]/g, "");
	if (!text) return "";
	text = text
		.replace(/^kn/, "n")
		.replace(/^wr/, "r")
		.replace(/ph/g, "f")
		.replace(/ck/g, "k")
		.replace(/q/g, "k")
		.replace(/x/g, "ks")
		.replace(/c(?=[eiy])/g, "s")
		.replace(/c/g, "k")
		.replace(/g(?=[eiy])/g, "j")
		.replace(/z/g, "s")
		.replace(/v/g, "f")
		.replace(/gh/g, "g");
	const first = /^[aeiou]/.test(text) ? "a" : "";
	const consonants = text.replace(/[aeiouwhy]/g, "").replace(/(.)\1+/g, "$1");
	return (first + consonants).toUpperCase();
}

/** Spelling with the letters that sound alike made alike, for comparing two spellings. */
function spelling(text: string): string {
	return text
		.toLowerCase()
		.replace(/[^a-z]/g, "")
		.replace(/ph/g, "f")
		.replace(/ck|q|c(?![eiy])/g, "k")
		.replace(/z/g, "s");
}

/** Edits (insert, delete, change) between two short strings. */
function distance(a: string, b: string): number {
	let row = Array.from({ length: b.length + 1 }, (_, j) => j);
	for (let i = 1; i <= a.length; i++) {
		const next = [i];
		for (let j = 1; j <= b.length; j++) {
			next[j] = Math.min(
				row[j]! + 1,
				next[j - 1]! + 1,
				row[j - 1]! + (a[i - 1] === b[j - 1] ? 0 : 1),
			);
		}
		row = next;
	}
	return row[b.length]!;
}

interface Name {
	text: string;
	key: string;
	spelled: string;
}

function nameOf(text: string): Name | undefined {
	const key = soundKey(text);
	// One consonant is too little to tell a name from a stray word.
	if (key.replace(/^A/, "").length < 2) return undefined;
	return { text, key, spelled: spelling(text) };
}

/** Whether these heard words could be this name, said and misheard. */
function soundsLike(heard: string[], name: Name): boolean {
	// "tell me" or "does he play" is never a name; "ghost time" or "so hell" may be.
	const everyday = heard.filter((word) => EVERYDAY.has(word.toLowerCase())).length;
	if (everyday === heard.length || everyday > 1) return false;
	const joined = heard.join("");
	// Already said right ("Kuno"), though "cuno" or "ghost time" still become the name.
	if (heard.length === 1 && joined.toLowerCase() === name.text.toLowerCase()) return false;
	const spelled = spelling(joined);
	if (!spelled) return false;
	if (soundKey(joined) !== name.key) return false;
	// Sounding alike isn't enough ("Kenya" and "Kuno"): it has to be nearly the same word.
	const longest = Math.max(spelled.length, name.spelled.length);
	return distance(spelled, name.spelled) / longest <= 0.4;
}

/**
 * The names a visitor might say: the owner's, and the site's projects and
 * employers. Multi-word names are kept whole and also split, so either form
 * can be heard.
 */
export function namesFrom(sources: Iterable<string | undefined>): string[] {
	const names = new Set<string>();
	for (const source of sources) {
		const text = source?.trim();
		if (!text) continue;
		names.add(text);
		for (const part of text.split(/\s+/)) if (part.length >= 4) names.add(part);
	}
	return [...names];
}

/** What was heard, with misheard names put right. Unchanged when nothing matches. */
export function hearNames(text: string, names: readonly string[]): string {
	const known = names.map(nameOf).filter((name): name is Name => !!name);
	if (!known.length) return text;
	const words = text.split(/(\s+)/);
	// Word tokens only, with their places in `words` (spaces sit between them).
	const at = words.flatMap((part, index) => (/\S/.test(part) ? [index] : []));
	const out = [...words];
	for (let i = 0; i < at.length;) {
		let matched = 0;
		let name: Name | undefined;
		for (let span = Math.min(3, at.length - i); span >= 1 && !name; span--) {
			const heard = at.slice(i, i + span).map((index) => words[index]!.replace(/[^\p{L}']/gu, ""));
			if (heard.some((word) => !word)) continue;
			name = known.find((candidate) => soundsLike(heard, candidate));
			if (name) matched = span;
		}
		if (!name) {
			i++;
			continue;
		}
		const first = at[i]!;
		const last = at[i + matched - 1]!;
		// Keep the punctuation that followed the last misheard word ("QNO?" → "Kuno?").
		const tail = words[last]!.match(/[^\p{L}']+$/u)?.[0] ?? "";
		out[first] = name.text + tail;
		for (let k = first + 1; k <= last; k++) out[k] = "";
		i += matched;
	}
	return out.join("").replace(/\s{2,}/g, " ");
}
