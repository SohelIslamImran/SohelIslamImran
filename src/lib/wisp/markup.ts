import { isWispMood, type WispAction, type WispMood } from "./protocol";

/**
 * The chat model writes plain spoken text with inline cues:
 *
 *   {happy} Oh, that one is my favourite!   → mood for the sentence it opens
 *   Follow me. [[open:/work/kuno]] This …   → an action, validated by the caller
 *   [[celebrate]]                           → an action without a target
 *
 * Verbs: open, show, perch, scroll, theme, accent, celebrate, play, hide
 * (`server/wisp/actions.server.ts` validates them and accepts a few synonyms).
 *
 * `CueStream` turns streamed deltas into speakable sentences. Each action
 * belongs to the sentence it sits in (it fires as that sentence starts); an
 * action after the final sentence is `trailing` (it fires when speech ends).
 * It never emits half a cue, half a word, or markup that would be read aloud.
 *
 * Wisp's history keeps a finished reply with its cues (`taggedReply`), so the
 * model remembers what it did as well as what it said.
 */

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
	/** Actions after the last sentence. Only set by `end()`. */
	trailing: RawAction[];
}

const MIN_SENTENCE = 14;
const MAX_SENTENCE = 220;
const ABBREVIATIONS = /\b(?:e\.g|i\.e|etc|vs|mr|mrs|ms|dr|st|jr|sr|approx|no)\.$/i;
const MOOD_MARK = "\uE000";
const ACTION_MARK = "\uE001";
/** Actions held over from pieces with no words; the server runs at most a few per reply anyway. */
const MAX_CARRIED = 12;
const ACTION_MARKS = /\uE001([a-z]+)\uE002([^\uE001]*)\uE001/g;

export class CueStream {
	#raw = "";
	#pending = "";
	#mood: WispMood = "neutral";
	#pendingMood: WispMood | undefined;
	/**
	 * Actions from a piece with no words, held for the next sentence. Kept
	 * apart from `#pending`, which only ever shrinks as sentences are cut, so
	 * a run of cues with no words can't keep the splitter going round.
	 */
	#carried: RawAction[] = [];

	/** Feed a streamed delta. Returns whatever became complete. */
	push(delta: string): CueOutput {
		this.#raw += delta;
		return this.#drain(false);
	}

	/** Flush at end of stream. */
	end(): CueOutput {
		return this.#drain(true);
	}

	#drain(final: boolean): CueOutput {
		// Move complete text (and cues) from #raw into #pending.
		for (;;) {
			const brace = this.#raw.indexOf("{");
			const bracket = this.#raw.indexOf("[[");
			const next = [brace, bracket].filter((i) => i >= 0).sort((a, b) => a - b)[0];
			if (next === undefined) {
				// Hold back a lone trailing "[" in case it opens a cue in the next delta.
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
					// Not a cue after all. Speak nothing of it.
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
		// A marker before any words sets this sentence's mood. One after words
		// belongs to the next sentence.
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
			// Only cues in this piece: keep its actions for the next sentence.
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

/** Index just past the next sentence boundary, or -1. */
function findBoundary(text: string, final: boolean): number {
	const re = /[.!?…]+["'”’)]*(?=\s|$)|\n+/g;
	let match: RegExpExecArray | null;
	let found = -1;
	while ((match = re.exec(text))) {
		const end = match.index + match[0].length;
		if (end === text.length && !final) break; // the next delta may continue it
		const before = text.slice(0, end);
		if (match[0].startsWith(".") && ABBREVIATIONS.test(before.trimEnd())) continue;
		if (cleanSpoken(before).length < MIN_SENTENCE && end < text.length) {
			// Merge very short exclamations into the next sentence, unless it is long already.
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

/** Moves a cut out of an action's marker, so no action is split between two sentences. */
function outsideActions(text: string, cut: number): number {
	for (const match of text.matchAll(ACTION_MARKS)) {
		const end = match.index + match[0].length;
		if (match.index >= cut) break;
		if (cut < end) return end;
	}
	return cut;
}

/** Cuts an over-long sentence at a comma, semicolon, dash, or space. */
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

/** Removes markdown and stray markup so captions and speech match. */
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

/** The cue the model writes for an action: `[[show:work]]`, `[[celebrate]]`. */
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

/** One cue tag, `[[verb]]` or `[[verb:target]]`, with the verb and target captured. */
export const CUE_TAG = /\[\[\s*([a-z]+)\s*(?::\s*([^\][\n]{0,80}?))?\s*\]\]/gi;

/**
 * A finished reply as Wisp's history keeps it: each sentence after the cues
 * that fired with it, then the cues that fired at the end. If that would run
 * past `max` characters the words are kept and the cues dropped, never cut.
 */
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

/**
 * Text with every cue taken out: action tags, mood cues, and stray brackets
 * or braces. For words that must never act or set a mood (the visitor's own
 * words, page titles, headings).
 */
export function stripCues(text: string): string {
	return text
		.replace(CUE_TAG, " ")
		.replace(/\{\s*[a-z]+\s*\}/gi, " ")
		.replace(/\[\[|\]\]|[{}]/g, " ")
		.replace(/\s+/g, " ")
		.trim();
}

/** Spoken-only rewrites: what Aura should say, not what the caption shows. */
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

/**
 * True when a transcript is most likely Wisp hearing its own voice through the
 * speakers. Short replies such as "yes" are never treated as echo.
 */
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

/** Phrases Whisper invents from breath, clicks or silence. */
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

/**
 * What a listener says to mean "go on": nods in words. Said over Wisp, they
 * aren't an interruption, and Wisp carries on from where it paused.
 */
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

/**
 * True when words said over Wisp only mean "go on", one nod or a run of them
 * ("oh wow okay yeah i see": speech models often leave out the commas).
 */
export function isBackchannel(text: string): boolean {
	const said = words(text.replace(/-/g, " ").replace(/'/g, ""));
	if (!said.length || said.length > 8) return false;
	// Every word belongs to a "go on" phrase, longest phrases first.
	for (let i = 0; i < said.length;) {
		const two = `${said[i]} ${said[i + 1] ?? ""}`;
		if (i + 1 < said.length && BACKCHANNELS.has(two)) i += 2;
		else if (BACKCHANNELS.has(said[i]!)) i += 1;
		else return false;
	}
	return true;
}

/** True when a transcript carries no words worth answering. */
export function isNoiseTranscript(text: string): boolean {
	const plain = words(text).join(" ").replace(/'/g, "");
	return plain.length < 2 || HALLUCINATIONS.has(plain);
}
