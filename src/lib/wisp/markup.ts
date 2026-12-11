import { isWispMood, type WispAction, type WispMood } from "./protocol";

export interface RawAction {
	verb: string;
	target: string;
}

export interface Sentence {
	text: string;
	mood: WispMood;
	actions: RawAction[];
}

export interface CueOutput {
	sentences: Sentence[];
	trailing: RawAction[];
}

const MIN_SENTENCE = 14;
const MAX_SENTENCE = 220;
const ABBREVIATIONS = /\b(?:e\.g|i\.e|etc|vs|mr|mrs|ms|dr|st|jr|sr|approx|no)\.$/i;
const MOOD_MARK = "\uE000";
const ACTION_MARK = "\uE001";
const MAX_CARRIED = 12;
const ACTION_MARKS = /\uE001([a-z]+)\uE002([^\uE001]*)\uE001/g;

export class CueStream {
	#raw = "";
	#pending = "";
	#mood: WispMood = "neutral";
	#pendingMood: WispMood | undefined;
	#carried: RawAction[] = [];

	push(delta: string): CueOutput {
		this.#raw += delta;
		return this.#drain(false);
	}

	end(): CueOutput {
		return this.#drain(true);
	}

	#drain(final: boolean): CueOutput {
		for (;;) {
			const brace = this.#raw.indexOf("{");
			const bracket = this.#raw.indexOf("[[");
			const next = [brace, bracket].filter((i) => i >= 0).sort((a, b) => a - b)[0];
			if (next === undefined) {
				const hold = !final && this.#raw.endsWith("[") ? 1 : 0;
				this.#pending += this.#raw.slice(0, this.#raw.length - hold);
				this.#raw = this.#raw.slice(this.#raw.length - hold);
				break;
			}
			this.#pending += this.#raw.slice(0, next);
			this.#raw = this.#raw.slice(next);
			if (this.#raw.startsWith("[[")) {
				const close = this.#raw.indexOf("]]");
				if (close < 0) {
					if (final || this.#raw.length > 120) this.#raw = "";
					break;
				}
				const body = this.#raw.slice(2, close);
				this.#raw = this.#raw.slice(close + 2);
				const match = /^\s*([a-z]+)\s*(?::\s*([^\]]*?))?\s*$/i.exec(body);
				if (match) {
					const verb = match[1]!.toLowerCase();
					const target = (match[2] ?? "").replace(/[\uE000-\uE002]/g, "");
					this.#pending += ` ${ACTION_MARK}${verb}\uE002${target}${ACTION_MARK} `;
				}
				continue;
			}
			const close = this.#raw.indexOf("}");
			if (close < 0) {
				if (final || this.#raw.length > 24) {
					this.#raw = this.#raw.slice(1);
					continue;
				}
				break;
			}
			const name = this.#raw.slice(1, close).trim().toLowerCase();
			this.#raw = this.#raw.slice(close + 1);
			if (isWispMood(name)) {
				if (cleanSpoken(this.#pending)) {
					this.#pending += ` ${MOOD_MARK}${name}${MOOD_MARK} `;
				} else {
					this.#pendingMood = name;
				}
			}
		}

		const sentences: Sentence[] = [];
		let trailing: RawAction[] = [];
		for (;;) {
			const cut = findBoundary(this.#pending, final);
			if (cut < 0) break;
			const piece = this.#pending.slice(0, cut);
			this.#pending = this.#pending.slice(cut);
			const sentence = this.#makeSentence(piece);
			if (sentence) sentences.push(sentence);
		}
		if (final) {
			const piece = this.#pending;
			this.#pending = "";
			const sentence = this.#makeSentence(piece);
			if (sentence) sentences.push(sentence);
			else trailing = this.#carried.splice(0);
		}
		return { sentences, trailing };
	}

	#makeSentence(piece: string): Sentence | undefined {
		if (this.#pendingMood) {
			this.#mood = this.#pendingMood;
			this.#pendingMood = undefined;
		}
		let seenText = false;
		let carried: WispMood | undefined;
		const withoutActions = piece.replace(ACTION_MARKS, " ");
		for (const part of withoutActions.split(MOOD_MARK)) {
			if (isWispMood(part) && withoutActions.includes(`${MOOD_MARK}${part}${MOOD_MARK}`)) {
				if (seenText) carried = part;
				else this.#mood = part;
			} else if (cleanSpoken(part)) {
				seenText = true;
			}
		}
		const text = cleanSpoken(piece);
		const mood = this.#mood;
		if (carried) this.#pendingMood = carried;
		if (!text) {
			this.#carried.push(...actionsIn(piece));
			this.#carried.splice(0, this.#carried.length - MAX_CARRIED);
			return undefined;
		}
		const actions = [...this.#carried.splice(0), ...actionsIn(piece)];
		return { text, mood, actions };
	}
}

function actionsIn(piece: string): RawAction[] {
	const out: RawAction[] = [];
	for (const match of piece.matchAll(ACTION_MARKS)) {
		out.push({ verb: match[1]!, target: match[2]! });
	}
	return out;
}

function findBoundary(text: string, final: boolean): number {
	const re = /[.!?…]+["'”’)]*(?=\s|$)|\n+/g;
	let match: RegExpExecArray | null;
	let found = -1;
	while ((match = re.exec(text))) {
		const end = match.index + match[0].length;
		if (end === text.length && !final) break;
		const before = text.slice(0, end);
		if (match[0].startsWith(".") && ABBREVIATIONS.test(before.trimEnd())) continue;
		if (cleanSpoken(before).length < MIN_SENTENCE && end < text.length) {
			const rest = cleanSpoken(text.slice(end));
			if (rest.length < MAX_SENTENCE / 2) continue;
		}
		found = end;
		break;
	}
	if (found >= 0 && found <= MAX_SENTENCE) return found;
	if (text.length > MAX_SENTENCE) return outsideActions(text, softCut(text));
	return found;
}

function outsideActions(text: string, cut: number): number {
	for (const match of text.matchAll(ACTION_MARKS)) {
		const end = match.index + match[0].length;
		if (match.index >= cut) break;
		if (cut < end) return end;
	}
	return cut;
}

function softCut(text: string): number {
	const window = text.slice(80, MAX_SENTENCE);
	const soft = Math.max(
		window.lastIndexOf(", "),
		window.lastIndexOf("; "),
		window.lastIndexOf(" — "),
	);
	if (soft >= 0) return 80 + soft + 1;
	const space = text.lastIndexOf(" ", MAX_SENTENCE);
	return space > 40 ? space : MAX_SENTENCE;
}

export function cleanSpoken(text: string): string {
	return text
		.replace(/\uE000[a-z]+\uE000/g, " ")
		.replace(/\uE001[^\uE001]*\uE001/g, " ")
		.replace(/\[([^\]]+)\]\((?:[^)]+)\)/g, "$1")
		.replace(/https?:\/\/\S+/g, "")
		.replace(/[*_`#>~]+/g, "")
		.replace(/^\s*[-•]\s+/gm, "")
		.replace(/\s+/g, " ")
		.trim();
}

export function actionTag(action: WispAction): string {
	switch (action.kind) {
		case "navigate":
			return `[[open:${action.href}]]`;
		case "show":
		case "perch":
			return `[[${action.kind}:${action.target}]]`;
		case "scroll":
			return `[[scroll:${action.to}]]`;
		case "theme":
			return `[[theme:${action.mode}]]`;
		case "accent":
			return `[[accent:${action.accent}]]`;
		case "play":
			return `[[play:${action.game}]]`;
		case "celebrate":
		case "hide":
			return `[[${action.kind}]]`;
	}
}

export const CUE_TAG = /\[\[\s*([a-z]+)\s*(?::\s*([^\][\n]{0,80}?))?\s*\]\]/gi;

export function taggedReply(
	sentences: readonly { text: string; actions: readonly WispAction[] }[],
	trailing: readonly WispAction[] = [],
	max = Number.POSITIVE_INFINITY,
): string {
	const tags = (actions: readonly WispAction[]) => actions.map(actionTag).join(" ");
	const tagged = [
		...sentences.map(({ text, actions }) => (actions.length ? `${tags(actions)} ${text}` : text)),
		...(trailing.length ? [tags(trailing)] : []),
	].join(" ");
	if (tagged.length <= max) return tagged;
	return sentences
		.map(({ text }) => text)
		.join(" ")
		.slice(0, max);
}

export function stripCues(text: string): string {
	return text
		.replace(CUE_TAG, " ")
		.replace(/\{\s*[a-z]+\s*\}/gi, " ")
		.replace(/\[\[|\]\]|[{}]/g, " ")
		.replace(/\s+/g, " ")
		.trim();
}

export function toSpeechText(text: string): string {
	return text
		.replace(/\bNext\.js\b/g, "Next J S")
		.replace(/\bNode\.js\b/g, "Node J S")
		.replace(/\b([A-Za-z]+)\.js\b/g, "$1 J S")
		.replace(/\bPostgreSQL\b/g, "Postgres")
		.replace(/\bSQL\b/g, "sequel")
		.replace(/\bAWS\b/g, "A W S")
		.replace(/\bCI\/CD\b/g, "C I, C D")
		.replace(/\bSSO\b/g, "S S O")
		.replace(/\bB2B\b/g, "B to B")
		.replace(/\s*\/\s*/g, " or ")
		.replace(/&/g, " and ")
		.replace(/\s+/g, " ")
		.trim();
}

const WORD = /[a-z0-9']+/g;

function words(text: string): string[] {
	return text.toLowerCase().match(WORD) ?? [];
}

export function isLikelyEcho(transcript: string, recentWispSpeech: string): boolean {
	const heard = words(transcript);
	if (heard.length < 3) return false;
	const spoken = words(recentWispSpeech);
	if (!spoken.length) return false;
	const bigrams = new Set<string>();
	for (let i = 0; i < spoken.length - 1; i++) bigrams.add(`${spoken[i]} ${spoken[i + 1]}`);
	let hits = 0;
	for (let i = 0; i < heard.length - 1; i++) {
		if (bigrams.has(`${heard[i]} ${heard[i + 1]}`)) hits++;
	}
	return hits / (heard.length - 1) >= 0.6;
}

const HALLUCINATIONS = new Set([
	"you",
	"thanks for watching",
	"thank you for watching",
	"please subscribe",
	"like and subscribe",
	"subtitles by the amara org community",
	"hmm",
	"mm",
	"um",
	"uh",
	"ah",
]);

const BACKCHANNELS = new Set([
	"yeah",
	"yes",
	"yep",
	"yup",
	"ok",
	"okay",
	"right",
	"sure",
	"cool",
	"nice",
	"wow",
	"oh",
	"oh wow",
	"oh nice",
	"oh cool",
	"i see",
	"got it",
	"uh huh",
	"mm hmm",
	"mhm",
	"aha",
	"ah",
	"hmm",
	"mm",
	"go on",
	"interesting",
	"really",
	"yeah yeah",
	"okay okay",
]);

export function isBackchannel(text: string): boolean {
	const said = words(text.replace(/-/g, " ").replace(/'/g, ""));
	if (!said.length || said.length > 8) return false;
	for (let i = 0; i < said.length;) {
		const two = `${said[i]} ${said[i + 1] ?? ""}`;
		if (i + 1 < said.length && BACKCHANNELS.has(two)) i += 2;
		else if (BACKCHANNELS.has(said[i]!)) i += 1;
		else return false;
	}
	return true;
}

export function isNoiseTranscript(text: string): boolean {
	const plain = words(text).join(" ").replace(/'/g, "");
	return plain.length < 2 || HALLUCINATIONS.has(plain);
}
