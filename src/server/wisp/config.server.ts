import { stripCues } from "../../lib/wisp/markup";
import type { WispSettings } from "../../lib/wisp/settings";
import type { WispKnowledge } from "./knowledge.server";

/** Workers AI models, voice, and spending limits for Wisp. Change here, nowhere else. */
export const WISP_MODELS = {
	chat: "@cf/google/gemma-4-26b-a4b-it",
	/** About 47 neurons per audio minute; only the visitor's utterance is sent, never silence. */
	listen: "@cf/openai/whisper-large-v3-turbo",
	/** Studio voice. About 2,700 neurons per 1,000 characters, so it gets a small daily share. */
	speech: "@cf/deepgram/aura-2-en",
} as const;

/**
 * Free backup brains, tried in this order once Workers AI is spent, is slow
 * or fails, or the visitor has had their share of it (the CMS can turn them
 * off). All speak the OpenAI chat format. A brain whose key (a Worker secret)
 * is missing is skipped, and one that refused or stalled rests a while
 * (`brains.server.ts`). Benchmarked on Wisp's real prompts (docs/wisp/brain.md).
 *
 * - Gemma on Google AI Studio: the same model as `chat`, on Google's free
 *   tier. Its terms allow only paid use for visitors in the EEA, Switzerland
 *   and the UK, so it is skipped for them (`paidOnlyNear`).
 * - Gemma on OpenRouter's free models: the same model again; 50 free requests
 *   a day (1,000 once the account has bought $10 of credit). Its two models
 *   share that allowance (`pool`), so a refusal rests both.
 * - Groq: gpt-oss-120b, then gpt-oss-20b, each with its own free allowance
 *   (about 200K tokens a day, roughly 60 of Wisp's turns). Reasoning models,
 *   so they get room to think before they answer, and their reasoning is not
 *   streamed.
 */
export const WISP_BACKUP_BRAINS = [
	{
		name: "ai-studio",
		pool: "ai-studio",
		key: "GOOGLE_AI_API_KEY",
		url: "https://generativelanguage.googleapis.com/v1beta/openai/chat/completions",
		model: "gemma-4-26b-a4b-it",
		noSystemRole: true,
		paidOnlyNear: true,
		tokenFactor: 1,
		extra: {},
	},
	{
		name: "openrouter",
		pool: "openrouter",
		key: "OPENROUTER_API_KEY",
		url: "https://openrouter.ai/api/v1/chat/completions",
		model: "google/gemma-4-26b-a4b-it:free",
		noSystemRole: true,
		paidOnlyNear: false,
		tokenFactor: 1,
		extra: {},
	},
	{
		name: "groq",
		pool: "groq-120b",
		key: "GROQ_API_KEY",
		url: "https://api.groq.com/openai/v1/chat/completions",
		model: "openai/gpt-oss-120b",
		noSystemRole: false,
		paidOnlyNear: false,
		tokenFactor: 4,
		extra: { reasoning_effort: "low", include_reasoning: false },
	},
	{
		name: "groq-small",
		pool: "groq-20b",
		key: "GROQ_API_KEY",
		url: "https://api.groq.com/openai/v1/chat/completions",
		model: "openai/gpt-oss-20b",
		noSystemRole: false,
		paidOnlyNear: false,
		tokenFactor: 4,
		extra: { reasoning_effort: "low", include_reasoning: false },
	},
	{
		name: "openrouter-large",
		pool: "openrouter",
		key: "OPENROUTER_API_KEY",
		url: "https://openrouter.ai/api/v1/chat/completions",
		model: "google/gemma-4-31b-it:free",
		noSystemRole: true,
		paidOnlyNear: false,
		tokenFactor: 1,
		extra: {},
	},
] as const;

/**
 * Where Google AI Studio's terms allow only its paid service: the European
 * Economic Area, Switzerland and the United Kingdom (ISO country codes, as
 * Cloudflare's `request.cf.country` gives them).
 */
export const PAID_ONLY_COUNTRIES: ReadonlySet<string> = new Set(
	(
		"AT BE BG HR CY CZ DK EE FI FR DE GR HU IE IT LV LT LU MT NL PL PT RO SK SI ES SE " +
		"IS LI NO CH GB"
	).split(" "),
);

/**
 * How long a brain waits for its first words, and then between pieces,
 * before Wisp gives up on it and asks the next. Gemma on Workers AI starts in
 * under 1.5 s; a reasoning backup thinks first.
 */
export const WISP_BRAIN_PATIENCE = { firstMs: 8_000, stallMs: 10_000 } as const;

/**
 * Questions a visitor past their daily share still gets from the free backups.
 * Kept small: the backups' allowances are shared by every visitor (OpenRouter's
 * free Gemma is 50 a day without credit).
 */
export const WISP_BACKUP_TURNS = 10;

/** How long a brain rests after it refuses or stalls (`brains.server.ts`). */
export const WISP_BRAIN_REST = {
	/** Rate limited without a Retry-After. */
	limitedMs: 60_000,
	minMs: 15_000,
	maxMs: 60 * 60_000,
	/** A bad or revoked key. */
	refusedMs: 60 * 60_000,
	/** An outage or a stall. */
	failedMs: 30_000,
} as const;

/**
 * Groq's free Whisper: the backup ears once Workers AI is spent. The full
 * large-v3 (10.3% word errors on Groq's benchmark, against turbo's 12%): it
 * hears accents better, with the same free limits and little extra latency.
 */
export const WISP_BACKUP_EARS = {
	key: "GROQ_API_KEY",
	url: "https://api.groq.com/openai/v1/audio/transcriptions",
	model: "whisper-large-v3",
} as const;

export const WISP_GENERATION = {
	maxTokens: 220,
	temperature: 0.8,
} as const;

/** Reply shape for the CMS's tone and length settings. `maxTokens` caps cost per turn. */
export function generationFor(settings: WispSettings) {
	const length = {
		short: { maxTokens: 140, sentences: 4 },
		balanced: { maxTokens: WISP_GENERATION.maxTokens, sentences: 6 },
		detailed: { maxTokens: 320, sentences: 8 },
	}[settings.personality.replyLength];
	const temperature = { gentle: 0.65, playful: WISP_GENERATION.temperature, mischievous: 0.95 }[
		settings.personality.tone
	];
	return { ...length, temperature };
}

/**
 * The day's budget with the CMS limits applied. The CMS can lower spending or
 * move it between turns and the studio voice, never raise it past the free
 * allocation (the ranges in settings.ts already clamp every value).
 */
export function budgetFor(settings: WispSettings): typeof WISP_BUDGET {
	const daily = Math.min(settings.limits.dailyNeurons, 9_500);
	return {
		...WISP_BUDGET,
		dailyNeurons: daily,
		studioNeurons: settings.features.studioVoice
			? Math.min(settings.limits.studioNeurons, daily)
			: 0,
		visitorTurns: settings.limits.visitorTurns,
		visitorNeurons: Math.min(WISP_BUDGET.visitorNeurons, daily),
	};
}

/**
 * Workers AI prices in neurons (developers.cloudflare.com/workers-ai/platform/pricing,
 * checked 2026-12). Used to estimate each turn's cost before and after it runs.
 */
export const NEURON_RATES = {
	chatInputPerToken: 9091 / 1_000_000,
	chatOutputPerToken: 27273 / 1_000_000,
	listenPerSecond: 46.63 / 60,
	speechPerChar: 2727.27 / 1000,
} as const;

/**
 * Spending limits. Workers Free includes 10,000 neurons a day (reset 00:00 UTC);
 * past that, calls fail instead of costing money. Wisp stays well inside it,
 * and degrades gracefully instead of failing:
 *
 *   studio voice share used up  → sentences use the browser's own free voice
 *   daily allowance used up     → Wisp answers from offline notes in the browser
 *
 * Estimates are deliberately pessimistic, so the margin absorbs small errors.
 * A turn costs about 35-40 neurons without the studio voice (mostly the
 * ~3.5k-token prompt; it is charged `turnReserve` up front and settled after),
 * and a studio-voiced reply about 400 more. With the studio voice off (the CMS
 * default) that is roughly 240 turns a day; with it on, roughly 150, the first
 * 8 or so in the studio voice. All for $0.
 */
export const WISP_BUDGET: {
	dailyNeurons: number;
	studioNeurons: number;
	visitorTurns: number;
	visitorNeurons: number;
	visitorStudioChars: number;
	turnReserve: number;
} = {
	/** Neurons Wisp may spend per UTC day, all models together. */
	dailyNeurons: 9_000,
	/** Of that, neurons the studio voice may use per day. 0 turns it off. */
	studioNeurons: 3_500,
	/** Per visitor (hashed IP) per UTC day. */
	visitorTurns: 30,
	visitorNeurons: 2_400,
	/** Studio-voice characters per visitor per day (about two replies); then their device voice. */
	visitorStudioChars: 300,
	/** Reserved before a turn runs: a turn is refused if it could overshoot. */
	turnReserve: 120,
};

/** How long a pass from the bot check lasts before the browser needs a new one. */
export const WISP_PASS_TTL_SECONDS = 30 * 60;
/** How long a proof-of-work challenge may be solved and traded for a pass. */
export const WISP_CHALLENGE_TTL_SECONDS = 2 * 60;
/**
 * Leading zero bits a pass's proof of work needs (~2^18 = 262k hashes on
 * average): under a second on a phone, real work for a bot farm.
 */
export const WISP_PROOF_BITS = 18;

/**
 * How speech recognition has misheard names on this site, as a supplement to
 * what the content implies (`mishearingsFor`). An entry is used only while
 * its name is in the content, so a renamed project takes its hints with it.
 */
export const WISP_MISHEARINGS: Readonly<Record<string, readonly string[]>> = {
	Wisp: ["Wisconsin", "whisp", "risk"],
	// Said with a Bangla lilt, Sohel often comes back as "Shohel" or loses its l ("Saho").
	Sohel: ["Soho", "Sahel", "So hell", "Saho", "Saul", "Sorrow", "Shohel", "Sohail", "Suhail"],
	Kuno: ["Qno", "Kono", "Cuno"],
	ghosttime: ["ghost time"],
	TailSync: ["tail sync"],
	Tilleli: ["Tilly", "Telly"],
};

/** Longest vocabulary prompt for Whisper, which reads at most ~224 tokens of it. */
const VOCABULARY_CHARS = 400;

/**
 * Words Whisper should expect, so names come out right: Wisp, then the names
 * and terms the content uses most (`WispKnowledge.vocabulary`), as the site
 * spells them.
 */
export function vocabularyFor(knowledge: Pick<WispKnowledge, "vocabulary">): string {
	let out = "Wisp";
	for (const word of new Set(knowledge.vocabulary)) {
		if (!word || word === "Wisp") continue;
		if (out.length + word.length + 2 > VOCABULARY_CHARS) break;
		out += `, ${word}`;
	}
	return out;
}

/** Wisp's last words kept in the listening prompt. */
const CONTEXT_CHARS = 160;

/**
 * The whole listening prompt. Whisper reads at most 224 tokens of it (and
 * Groq refuses more), so it is held to an estimate with room to spare.
 */
const PROMPT_CHARS = 540;
const PROMPT_TOKENS = 200;

/**
 * A cautious count of Whisper's (GPT-2) tokens: short English words are one,
 * names and long words about one per three letters, and other scripts (a
 * Bengali name, say) take a token or more per character.
 */
export function whisperTokens(text: string): number {
	let tokens = 0;
	for (const piece of text.match(/[A-Za-z]+|\d+|\S/gu) ?? []) {
		if (/^[A-Za-z]+$/.test(piece)) tokens += piece.length <= 4 ? 1 : Math.ceil(piece.length / 3);
		else if (/^\d+$/.test(piece)) tokens += Math.ceil(piece.length / 3);
		else {
			const code = piece.codePointAt(0) ?? 0;
			tokens += code < 0x80 ? 1 : code < 0x800 ? 2 : 3;
		}
	}
	return tokens;
}

const letters = new Intl.Segmenter("en", { granularity: "grapheme" });

/** Characters as a reader sees them (a Bengali conjunct stays whole). */
function graphemes(text: string): string[] {
	return Array.from(letters.segment(text), (part) => part.segment);
}

/**
 * What Whisper reads before the visitor's audio: the names to expect, then
 * what Wisp just said, as the transcript so far. Whisper continues a
 * transcript, so an answer is heard as an answer ("yes, show me" after "Want
 * me to show you his work?"), which matters most for accents it is less sure
 * of. A transcript that only repeats the prompt is caught as an echo.
 */
export function listeningPrompt(vocabulary: string, lastWisp: string): string {
	// What was heard, not its action cues ("[[scroll:down]]") or moods.
	let said = stripCues(lastWisp);
	if (said.length > CONTEXT_CHARS) {
		// Whole characters (an emoji's two halves stay together), then from a word's start.
		const kept = graphemes(said);
		let cut = kept.length;
		for (let length = 0; cut > 0 && length + kept[cut - 1]!.length <= CONTEXT_CHARS; cut--) {
			length += kept[cut - 1]!.length;
		}
		said = kept
			.slice(cut)
			.join("")
			.replace(/^\S*\s+/, "");
	}
	const room = PROMPT_CHARS - (said ? said.length + 18 : 0);
	let names = vocabulary;
	if (names.length > room) names = names.slice(0, Math.max(0, names.lastIndexOf(",", room)));
	const build = () => (said ? `${names || "Wisp"}.\nWisp: ${said}\nVisitor:` : names);
	// Over Whisper's limit: fewer names first (the last are the least likely), then fewer of
	// Wisp's words, from the start.
	while (whisperTokens(build()) > PROMPT_TOKENS) {
		const comma = names.lastIndexOf(",");
		if (comma > 0) names = names.slice(0, comma);
		else if (said.includes(" ")) said = said.slice(said.indexOf(" ") + 1);
		else break;
	}
	// Still over with no breaks left (an unbroken line): cut by character, in the same
	// order: the names from the end, then Wisp's words from the start.
	while (whisperTokens(build()) > PROMPT_TOKENS && (said || names)) {
		if (names) names = graphemes(names).slice(0, -1).join("");
		else said = graphemes(said).slice(1).join("");
	}
	return build();
}

/**
 * Names speech recognition tends to mishear, for the prompt, so the model
 * reads through them: the site's names written as one word or with hyphens
 * come back as separate words ("TailSync" heard as "tail sync"), plus the
 * known slips in `WISP_MISHEARINGS` for any name or term the content uses.
 */
export function mishearingsFor(
	knowledge: Pick<WispKnowledge, "properNames" | "vocabulary">,
): string {
	const hints = new Map<string, Set<string>>();
	const add = (name: string, heard: string) => {
		const set = hints.get(name) ?? new Set<string>();
		set.add(heard);
		hints.set(name, set);
	};
	for (const name of ["Wisp", ...knowledge.vocabulary]) {
		for (const heard of WISP_MISHEARINGS[name] ?? []) add(name, heard);
	}
	for (const name of knowledge.properNames) {
		const spaced = name
			.replace(/\.com$/i, " dot com")
			.replace(/([a-z])([A-Z])/g, "$1 $2")
			.replace(/[-_]+/g, " ")
			.toLowerCase();
		if (spaced !== name.toLowerCase() && spaced.includes(" ")) add(name, spaced);
	}
	return [...hints]
		.slice(0, 12)
		.map(([name, heard]) => `${[...heard].map((word) => `"${word}"`).join(", ")} = ${name}`)
		.join("; ");
}
