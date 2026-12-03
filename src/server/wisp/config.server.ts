import type { WispSettings } from "../../lib/wisp/settings";

/** Workers AI models, voice, and spending limits for Wisp. Change here, nowhere else. */
export const WISP_MODELS = {
	chat: "@cf/google/gemma-4-26b-a4b-it",
	/** About 47 neurons per audio minute; only the visitor's utterance is sent, never silence. */
	listen: "@cf/openai/whisper-large-v3-turbo",
	/** Studio voice. About 2,700 neurons per 1,000 characters, so it gets a small daily share. */
	speech: "@cf/deepgram/aura-2-en",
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
 * A turn costs about 60 neurons without the studio voice (mostly the ~6k-token
 * prompt; it is charged 75 up front and settled after), and a studio-voiced
 * reply about 400 more. With the defaults that is roughly 100 turns a day, the
 * first 9 or so with the studio voice, for $0.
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

/** How long a pass from a Turnstile check lasts before the browser needs a new one. */
export const WISP_PASS_TTL_SECONDS = 30 * 60;

/** Words Whisper should expect, so names come out right. */
export const WISP_VOCABULARY =
	"Wisp, Sohel, Sohel Islam Imran, Kuno, Tilleli, Expo, ghosttime, TailSync, TanStack, Cloudflare, Bun, Elysia, PostgreSQL, Terraform";

/** Names speech recognition tends to mishear, listed in the prompt so the model reads through them. */
export const WISP_MISHEARINGS =
	'"Soho", "Sahel", "So hell" = Sohel; "Qno", "Kono", "Cuno" = Kuno; "Wisconsin", "whisp", "risk" = Wisp; "ghost time" = ghosttime; "tail sync" = TailSync; "Tilly", "Telly" = Tilleli';
