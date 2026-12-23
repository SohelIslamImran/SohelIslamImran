import { stripCues } from "../../lib/wisp/markup";
import type { WispSettings } from "../../lib/wisp/settings";
import type { WispKnowledge } from "./knowledge.server";

export const WISP_MODELS = {
	chat: "@cf/google/gemma-4-26b-a4b-it",
	chatLlama: "@cf/meta/llama-3.1-8b-instruct-fp8-fast",
	listen: "@cf/openai/whisper-large-v3-turbo",
	speech: "@cf/deepgram/aura-2-en",
} as const;

export function chatModelFor(settings: WispSettings): string {
	return settings.features.answerModel === "llama" ? WISP_MODELS.chatLlama : WISP_MODELS.chat;
}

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

export const PAID_ONLY_COUNTRIES: ReadonlySet<string> = new Set(
	(
		"AT BE BG HR CY CZ DK EE FI FR DE GR HU IE IT LV LT LU MT NL PL PT RO SK SI ES SE " +
		"IS LI NO CH GB"
	).split(" "),
);

export const WISP_BRAIN_PATIENCE = { firstMs: 8_000, stallMs: 10_000 } as const;

export const WISP_BACKUP_TURNS = 10;

export const WISP_BRAIN_REST = {
	limitedMs: 60_000,
	minMs: 15_000,
	maxMs: 60 * 60_000,
	refusedMs: 60 * 60_000,
	failedMs: 30_000,
} as const;

export const WISP_BACKUP_EARS = {
	key: "GROQ_API_KEY",
	url: "https://api.groq.com/openai/v1/audio/transcriptions",
	model: "whisper-large-v3",
} as const;

export const WISP_GENERATION = {
	maxTokens: 220,
	temperature: 0.8,
} as const;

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

export const NEURON_RATES = {
	chatInputPerToken: 9091 / 1_000_000,
	chatOutputPerToken: 27273 / 1_000_000,
	listenPerSecond: 46.63 / 60,
	speechPerChar: 2727.27 / 1000,
} as const;

export const WISP_BUDGET: {
	dailyNeurons: number;
	studioNeurons: number;
	visitorTurns: number;
	visitorNeurons: number;
	visitorStudioChars: number;
	turnReserve: number;
} = {
	dailyNeurons: 9_000,
	studioNeurons: 3_500,
	visitorTurns: 30,
	visitorNeurons: 2_400,
	visitorStudioChars: 300,
	turnReserve: 120,
};

export const WISP_PASS_TTL_SECONDS = 30 * 60;
export const WISP_CHALLENGE_TTL_SECONDS = 2 * 60;
export const WISP_PROOF_BITS = 18;

export const WISP_MISHEARINGS: Readonly<Record<string, readonly string[]>> = {
	Wisp: ["Wisconsin", "whisp", "risk"],
	Sohel: ["Soho", "Sahel", "So hell", "Saho", "Saul", "Sorrow", "Shohel", "Sohail", "Suhail"],
	Kuno: ["Qno", "Kono", "Cuno"],
	ghosttime: ["ghost time"],
	TailSync: ["tail sync"],
	Tilleli: ["Tilly", "Telly"],
};

const VOCABULARY_CHARS = 400;

export function vocabularyFor(knowledge: Pick<WispKnowledge, "vocabulary">): string {
	let out = "Wisp";
	for (const word of new Set(knowledge.vocabulary)) {
		if (!word || word === "Wisp") continue;
		if (out.length + word.length + 2 > VOCABULARY_CHARS) break;
		out += `, ${word}`;
	}
	return out;
}

const CONTEXT_CHARS = 160;

const PROMPT_CHARS = 540;
const PROMPT_TOKENS = 200;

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

function graphemes(text: string): string[] {
	return Array.from(letters.segment(text), (part) => part.segment);
}

export function listeningPrompt(vocabulary: string, lastWisp: string): string {
	let said = stripCues(lastWisp);
	if (said.length > CONTEXT_CHARS) {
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
	while (whisperTokens(build()) > PROMPT_TOKENS) {
		const comma = names.lastIndexOf(",");
		if (comma > 0) names = names.slice(0, comma);
		else if (said.includes(" ")) said = said.slice(said.indexOf(" ") + 1);
		else break;
	}
	while (whisperTokens(build()) > PROMPT_TOKENS && (said || names)) {
		if (names) names = graphemes(names).slice(0, -1).join("");
		else said = graphemes(said).slice(1).join("");
	}
	return build();
}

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
