import type { ValidationIssue } from "../validation";

/**
 * Wisp's settings, edited in the CMS (section "Wisp") and published with the
 * rest of the portfolio. Publishing takes effect on the next page load and the
 * next conversation turn; nothing is redeployed.
 *
 * Settings are split by audience:
 *   - `WispClientSettings` (what the browser needs) is served by
 *     `GET /api/wisp/config` and may be public.
 *   - `personality.guidance`, `.favorite` and `.lore`, `knowledge`, and
 *     `limits` are read only by the Worker and are stripped from public content.
 *
 * Every number is clamped to a safe range here, so no CMS value can push Wisp
 * past the free tier or make it misbehave.
 */

export const WISP_TONES = ["gentle", "playful", "mischievous"] as const;
export type WispTone = (typeof WISP_TONES)[number];

export const WISP_REPLY_LENGTHS = ["short", "balanced", "detailed"] as const;
export type WispReplyLength = (typeof WISP_REPLY_LENGTHS)[number];

/** Aura-2 voices that suit a small, bright character. Luna is the default. */
export const WISP_SPEAKERS = [
	"luna",
	"aurora",
	"asteria",
	"athena",
	"iris",
	"thalia",
	"phoebe",
	"harmonia",
	"juno",
	"orion",
	"apollo",
] as const;
export type WispSpeaker = (typeof WISP_SPEAKERS)[number];

/**
 * How the studio voice sounds. Both keep Aura's real words: `natural` is the
 * voice slightly raised; `creature` is higher and smaller, with a soft chorus.
 */
export const WISP_VOICE_CHARACTERS = ["creature", "natural"] as const;
export type WispVoiceCharacter = (typeof WISP_VOICE_CHARACTERS)[number];

/**
 * What speaks once the studio voice is off or its daily share is spent: the
 * browser's own speech synthesis (real words, but it differs by device), or
 * nobody (captions only).
 */
export const WISP_VOICE_FALLBACKS = ["browser", "captions"] as const;
export type WispVoiceFallback = (typeof WISP_VOICE_FALLBACKS)[number];

/**
 * The on-device voice: Pocket TTS (Kyutai, CC BY 4.0) running in the visitor's
 * browser. It downloads once (~80 MB) in the background after the first tap,
 * on devices that can run it, and then speaks without the AI allowance.
 * `off`: the studio voice and the fallback only.
 */
export const WISP_LOCAL_VOICES = ["pocket", "off"] as const;
export type WispLocalVoice = (typeof WISP_LOCAL_VOICES)[number];

/**
 * The speech recogniser for on-device ears. Moonshine Base (MIT, ~46 MB) hears
 * best; Whistle (Cactus, Apache 2.0, ~17 MB) is a third of the download and
 * ready in a blink, a little less accurate (see `lib/wisp/whistle.ts`).
 */
export const WISP_DEVICE_EARS = ["moonshine", "whistle"] as const;
export type WispDeviceEars = (typeof WISP_DEVICE_EARS)[number];

/** Pocket TTS voices offered in the CMS. Keep in sync with scripts/wisp-voice-assets.ts. */
export const WISP_POCKET_VOICES = ["alba", "azelma", "cosette", "eponine", "fantine"] as const;
export type WispPocketVoice = (typeof WISP_POCKET_VOICES)[number];

/**
 * The site's accents (same ids as `ACCENTS` in protocol.ts and the accent
 * switcher; a test keeps them equal). Listed here so content types stay free
 * of the protocol module and its dependencies.
 */
export const WISP_COLORS = [
	"accent",
	"cobalt",
	"sky",
	"azure",
	"tangerine",
	"violet",
	"mint",
] as const;
export type WispColor = (typeof WISP_COLORS)[number];

export const WISP_SIZES = ["small", "medium", "large"] as const;
export type WispSize = (typeof WISP_SIZES)[number];

export const WISP_ENERGIES = ["calm", "lively", "bouncy"] as const;
export type WispEnergy = (typeof WISP_ENERGIES)[number];

export interface WispPreparedAnswer {
	id: string;
	question: string;
	answer: string;
}

export interface WispSettings {
	/** Master switch. Off: Wisp does not load at all and its API refuses turns. */
	enabled: boolean;
	features: {
		/** Hands-free microphone conversation. Off: visitors type. */
		voiceInput: boolean;
		/**
		 * Resting the mouse on Wisp for a moment opens its ears, for visitors who
		 * tapped it on an earlier visit and allowed the microphone.
		 */
		lookToTalk: boolean;
		/**
		 * Wisp's words show as captions beside it. Voice works the same either
		 * way; each visitor can hide or show them with one tap (remembered), and
		 * screen readers always hear every line.
		 */
		captions: boolean;
		/**
		 * Listening on the visitor's own device on days the server can't
		 * (Moonshine Base ~46 MB or Whistle ~17 MB, open source, once): speech becomes text there,
		 * so audio never leaves the device and costs no AI. Otherwise Whisper on
		 * the server listens, which hears accents better. Off: never fetched.
		 */
		deviceEars: boolean;
		/** Which recogniser the on-device ears download and run. */
		deviceEarsModel: WispDeviceEars;
		/**
		 * When nothing else can listen (no on-device ears, and the day's AI is
		 * spent), use the browser's own speech recognition. In Chrome and Edge
		 * that sends the visitor's audio to the browser maker's speech service.
		 */
		browserEars: boolean;
		/**
		 * When Workers AI is spent, slow or failing, answer with free backup
		 * brains (Gemma on Google AI Studio and OpenRouter, then Groq) when
		 * their keys are set.
		 */
		backupBrains: boolean;
		/**
		 * When no server brain can answer, let a browser with its own built-in
		 * model (Chrome's Gemini Nano, already on the device) answer from Wisp's
		 * prompt instead of its notes. Free, and the words stay on the device;
		 * never downloads a model.
		 */
		deviceBrain: boolean;
		/**
		 * Aura-2 studio voice (real words). Costs most of the daily AI allowance
		 * (~500 neurons a reply), so it is off by default. Off: the on-device and
		 * browser voices only (`voice.local`, `voice.fallback`).
		 */
		studioVoice: boolean;
		/** Opening pages and lighting up parts of them. */
		actions: boolean;
		/** Switching the site theme and accent on request. */
		themeControl: boolean;
	};
	/** Path prefixes where Wisp stays away, such as `/resume`. */
	hiddenOn: string[];
	personality: {
		tone: WispTone;
		replyLength: WispReplyLength;
		/** Extra instructions for the model. Private. */
		guidance: string;
		/**
		 * Wisp's favourite project (a project's slug) and why, in a line. Wisp
		 * names it when asked for the best work. No project: the first featured
		 * one. Private.
		 */
		favorite: { project: string; reason: string };
		/** Small truths about Wisp itself, one a line ("Afraid of the close-tab button."). Private. */
		lore: string[];
	};
	/** Private: only the Worker reads it. */
	knowledge: {
		/** Facts Wisp may use in addition to the published portfolio. */
		facts: string[];
		/** How Wisp should answer questions that come up often. */
		answers: WispPreparedAnswer[];
		/** Topics Wisp steers away from, playfully. */
		avoid: string[];
	};
	voice: {
		/** The on-device voice, preferred when the visitor's device has it ready. */
		local: WispLocalVoice;
		/** Which Pocket TTS voice speaks on the device. */
		localSpeaker: WispPocketVoice;
		/** How every voice sounds (studio and on-device). */
		character: WispVoiceCharacter;
		/** What speaks when the studio voice can't. */
		fallback: WispVoiceFallback;
		speaker: WispSpeaker;
		/** Playback rate of the studio voice; above 1 sounds smaller and brighter. */
		pitch: number;
	};
	appearance: {
		color: WispColor;
		size: WispSize;
		/** Wisp's glow spills onto the page around it, and its landings leave rings of light. */
		light: boolean;
		/** After dark (dark theme), a few fireflies drift about and gather round Wisp when it naps. */
		fireflies: boolean;
		/**
		 * Asleep, Wisp is the full stop at the end of the home page headline,
		 * and wakes there. Off: it sleeps in its corner like on every other page.
		 * Always set when read from content; absent (older client code) means on.
		 */
		home?: boolean;
	};
	motion: {
		energy: WispEnergy;
		/** Wander to new perches around the page. Off: stays in its corner. */
		roam: boolean;
		/** Confetti and sparkle bursts. */
		celebrations: boolean;
		/** Games with the visitor: trails the pointer, peeks from an edge, waves when ignored, tag. */
		playful: boolean;
		/** A light tap of vibration on phones when Wisp is touched, tossed, or starts listening. */
		haptics: boolean;
	};
	sounds: {
		enabled: boolean;
		/** 0–100. */
		volume: number;
		/** A soft chirp when the pointer arrives. */
		hover: boolean;
		/** Giggles and purrs when stroked. */
		petting: boolean;
		/** Wisp voicing its own moods and games: a sigh, an "ooh", a welcome-back chirrup. */
		moods: boolean;
		/** A tiny blip each time its expression changes, shaped like the new face. */
		expressions: boolean;
	};
	proactive: {
		/** A silent hello on a first visit. */
		intro: boolean;
		/** Seconds after the page settles. */
		introDelay: number;
		/** Replaces the built-in hellos when not empty. */
		introLines: string[];
		/** Silent one-line thoughts about the section in view. */
		offers: boolean;
		/** Thoughts per visit. */
		maxOffers: number;
		/**
		 * Page tricks: offers to explain selected text, answers about whatever it is
		 * dropped on, and small surprises.
		 */
		tricks: boolean;
	};
	/** Private: daily Workers AI spending. Clamped to the free allocation. */
	limits: {
		dailyNeurons: number;
		studioNeurons: number;
		visitorTurns: number;
	};
}

/** What the browser receives from `GET /api/wisp/config`. */
export interface WispClientSettings {
	enabled: boolean;
	/** `actions` and `themeControl` hold the visitor's spoken commands to what the model may do. */
	features: Pick<
		WispSettings["features"],
		| "voiceInput"
		| "lookToTalk"
		| "captions"
		| "deviceEars"
		| "deviceEarsModel"
		| "browserEars"
		| "deviceBrain"
		| "actions"
		| "themeControl"
	>;
	hiddenOn: string[];
	voice: Pick<WispSettings["voice"], "pitch" | "character" | "fallback" | "local" | "localSpeaker">;
	appearance: WispSettings["appearance"];
	motion: WispSettings["motion"];
	sounds: WispSettings["sounds"];
	proactive: WispSettings["proactive"];
	/**
	 * Live status, not a CMS setting: today's Workers AI allowance is already
	 * spent, so the server can't transcribe speech with it. Answers then come
	 * from the backup brains or Wisp's notes.
	 */
	resting?: boolean;
	/** Live status: on a resting day the server can still transcribe speech (backup ears). */
	backupEars?: boolean;
}

/** Ranges every number is held to, whatever the CMS says. */
export const WISP_SETTING_RANGES = {
	pitch: { min: 1, max: 1.25 },
	volume: { min: 0, max: 100 },
	introDelay: { min: 1, max: 30 },
	maxOffers: { min: 0, max: 6 },
	/** Workers Free includes 10,000 neurons a day; keep a margin for estimation error. */
	dailyNeurons: { min: 500, max: 9_500 },
	studioNeurons: { min: 0, max: 5_000 },
	visitorTurns: { min: 5, max: 100 },
} as const;

export const WISP_TEXT_LIMITS = {
	guidance: 1_500,
	fact: 300,
	facts: 30,
	question: 200,
	answer: 600,
	answers: 20,
	avoid: 120,
	avoids: 20,
	introLine: 160,
	introLines: 6,
	favoriteProject: 160,
	favoriteReason: 160,
	loreLine: 200,
	lore: 12,
	hiddenPath: 120,
	hiddenPaths: 20,
} as const;

export const DEFAULT_WISP_SETTINGS: WispSettings = {
	enabled: true,
	features: {
		voiceInput: true,
		lookToTalk: true,
		captions: true,
		deviceEars: true,
		deviceEarsModel: "whistle",
		browserEars: true,
		backupBrains: true,
		deviceBrain: true,
		studioVoice: false,
		actions: true,
		themeControl: true,
	},
	hiddenOn: [],
	personality: {
		tone: "playful",
		replyLength: "balanced",
		guidance: "",
		favorite: { project: "", reason: "" },
		lore: [],
	},
	knowledge: { facts: [], answers: [], avoid: [] },
	voice: {
		local: "pocket",
		localSpeaker: "alba",
		character: "creature",
		fallback: "browser",
		speaker: "luna",
		pitch: 1.12,
	},
	appearance: { color: "accent", size: "medium", light: true, fireflies: true, home: true },
	motion: { energy: "lively", roam: true, celebrations: true, playful: true, haptics: true },
	sounds: {
		enabled: true,
		volume: 45,
		hover: true,
		petting: true,
		moods: true,
		expressions: true,
	},
	proactive: {
		intro: true,
		introDelay: 2,
		introLines: [],
		offers: true,
		maxOffers: 3,
		tricks: true,
	},
	limits: { dailyNeurons: 9_000, studioNeurons: 3_500, visitorTurns: 30 },
};

// ── Reading ──────────────────────────────────────────────────────────────────

type Issues = ValidationIssue[] | undefined;

function object(value: unknown): Record<string, unknown> | undefined {
	return typeof value === "object" && value !== null && !Array.isArray(value)
		? (value as Record<string, unknown>)
		: undefined;
}

function bool(value: unknown, fallback: boolean, path: string, issues: Issues): boolean {
	if (value === undefined) return fallback;
	if (typeof value === "boolean") return value;
	issues?.push({ path, message: "must be true or false" });
	return fallback;
}

function choice<T extends string>(
	value: unknown,
	options: readonly T[],
	fallback: T,
	path: string,
	issues: Issues,
): T {
	if (value === undefined) return fallback;
	if (typeof value === "string" && (options as readonly string[]).includes(value))
		return value as T;
	issues?.push({ path, message: `must be one of: ${options.join(", ")}` });
	return fallback;
}

function number(
	value: unknown,
	range: { min: number; max: number },
	fallback: number,
	path: string,
	issues: Issues,
): number {
	if (value === undefined) return fallback;
	if (typeof value !== "number" || !Number.isFinite(value)) {
		issues?.push({ path, message: "must be a number" });
		return fallback;
	}
	if (value < range.min || value > range.max) {
		issues?.push({ path, message: `must be between ${range.min} and ${range.max}` });
	}
	return Math.min(range.max, Math.max(range.min, value));
}

function text(value: unknown, max: number, path: string, issues: Issues): string {
	if (value === undefined) return "";
	if (typeof value !== "string") {
		issues?.push({ path, message: "must be text" });
		return "";
	}
	if (value.length > max) issues?.push({ path, message: `must be ${max} characters or fewer` });
	return value.slice(0, max);
}

function texts(
	value: unknown,
	maxItems: number,
	maxLength: number,
	path: string,
	issues: Issues,
): string[] {
	if (value === undefined) return [];
	if (!Array.isArray(value)) {
		issues?.push({ path, message: "must be a list" });
		return [];
	}
	if (value.length > maxItems) {
		issues?.push({ path, message: `must contain no more than ${maxItems} items` });
	}
	return value
		.slice(0, maxItems)
		.map((item, index) => text(item, maxLength, `${path}[${index}]`, issues));
}

const PATH_PREFIX = /^\/[A-Za-z0-9\-._~/]*$/;
/** A project slug, the same shape as `PUBLIC_SLUG_PATTERN` in validation.ts. */
const PROJECT_SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/** The favourite project's slug: empty, or a slug (an unknown one is ignored where it's used). */
function favoriteProject(value: unknown, issues: Issues): string {
	const path = "wisp.personality.favorite.project";
	const slug = text(value, WISP_TEXT_LIMITS.favoriteProject, path, issues).trim();
	if (!slug || PROJECT_SLUG.test(slug)) return slug;
	issues?.push({ path, message: "must be a project's slug, such as my-project" });
	return "";
}

/**
 * Reads `wisp` from a content document. A missing section means defaults, so
 * documents saved before Wisp existed stay valid. With `issues`, every problem
 * is reported (saving and publishing); without, values are coerced quietly
 * (reading stored documents).
 */
export function readWispSettings(value: unknown, issues?: ValidationIssue[]): WispSettings {
	const d = DEFAULT_WISP_SETTINGS;
	if (value === undefined) return structuredClone(d);
	const root = object(value);
	if (!root) {
		issues?.push({ path: "wisp", message: "must be an object" });
		return structuredClone(d);
	}
	const group = (key: string) => {
		const raw = root[key];
		if (raw === undefined) return {};
		const found = object(raw);
		if (!found) issues?.push({ path: `wisp.${key}`, message: "must be an object" });
		return found ?? {};
	};
	const features = group("features");
	const personality = group("personality");
	const favorite = object(personality.favorite) ?? {};
	if (personality.favorite !== undefined && !object(personality.favorite)) {
		issues?.push({ path: "wisp.personality.favorite", message: "must be an object" });
	}
	const knowledge = group("knowledge");
	const voice = group("voice");
	const appearance = group("appearance");
	const motion = group("motion");
	const sounds = group("sounds");
	const proactive = group("proactive");
	const limits = group("limits");
	const L = WISP_TEXT_LIMITS;
	const R = WISP_SETTING_RANGES;

	const hiddenOn = texts(root.hiddenOn, L.hiddenPaths, L.hiddenPath, "wisp.hiddenOn", issues);
	hiddenOn.forEach((path, index) => {
		if (path && !PATH_PREFIX.test(path)) {
			issues?.push({
				path: `wisp.hiddenOn[${index}]`,
				message: "must be a site path that starts with /, such as /resume",
			});
		}
	});

	let answers: WispPreparedAnswer[] = [];
	if (knowledge.answers !== undefined) {
		if (!Array.isArray(knowledge.answers)) {
			issues?.push({ path: "wisp.knowledge.answers", message: "must be a list" });
		} else {
			if (knowledge.answers.length > L.answers) {
				issues?.push({
					path: "wisp.knowledge.answers",
					message: `must contain no more than ${L.answers} items`,
				});
			}
			answers = knowledge.answers.slice(0, L.answers).map((item, index) => {
				const path = `wisp.knowledge.answers[${index}]`;
				const row = object(item) ?? {};
				const id = typeof row.id === "string" && row.id ? row.id.slice(0, 80) : `answer-${index}`;
				return {
					id,
					question: text(row.question, L.question, `${path}.question`, issues),
					answer: text(row.answer, L.answer, `${path}.answer`, issues),
				};
			});
		}
	}

	const dailyNeurons = number(
		limits.dailyNeurons,
		R.dailyNeurons,
		d.limits.dailyNeurons,
		"wisp.limits.dailyNeurons",
		issues,
	);
	let studioNeurons = number(
		limits.studioNeurons,
		R.studioNeurons,
		d.limits.studioNeurons,
		"wisp.limits.studioNeurons",
		issues,
	);
	if (studioNeurons > dailyNeurons) {
		issues?.push({
			path: "wisp.limits.studioNeurons",
			message: "must not be more than the daily allowance",
		});
		studioNeurons = dailyNeurons;
	}

	return {
		enabled: bool(root.enabled, d.enabled, "wisp.enabled", issues),
		features: {
			voiceInput: bool(
				features.voiceInput,
				d.features.voiceInput,
				"wisp.features.voiceInput",
				issues,
			),
			studioVoice: bool(
				features.studioVoice,
				d.features.studioVoice,
				"wisp.features.studioVoice",
				issues,
			),
			lookToTalk: bool(
				features.lookToTalk,
				d.features.lookToTalk,
				"wisp.features.lookToTalk",
				issues,
			),
			captions: bool(features.captions, d.features.captions, "wisp.features.captions", issues),
			deviceEars: bool(
				features.deviceEars,
				d.features.deviceEars,
				"wisp.features.deviceEars",
				issues,
			),
			deviceEarsModel: choice(
				features.deviceEarsModel,
				WISP_DEVICE_EARS,
				d.features.deviceEarsModel,
				"wisp.features.deviceEarsModel",
				issues,
			),
			browserEars: bool(
				features.browserEars,
				d.features.browserEars,
				"wisp.features.browserEars",
				issues,
			),
			backupBrains: bool(
				features.backupBrains,
				d.features.backupBrains,
				"wisp.features.backupBrains",
				issues,
			),
			deviceBrain: bool(
				features.deviceBrain,
				d.features.deviceBrain,
				"wisp.features.deviceBrain",
				issues,
			),
			actions: bool(features.actions, d.features.actions, "wisp.features.actions", issues),
			themeControl: bool(
				features.themeControl,
				d.features.themeControl,
				"wisp.features.themeControl",
				issues,
			),
		},
		hiddenOn: hiddenOn.filter((path) => PATH_PREFIX.test(path)),
		personality: {
			tone: choice(
				personality.tone,
				WISP_TONES,
				d.personality.tone,
				"wisp.personality.tone",
				issues,
			),
			replyLength: choice(
				personality.replyLength,
				WISP_REPLY_LENGTHS,
				d.personality.replyLength,
				"wisp.personality.replyLength",
				issues,
			),
			guidance: text(personality.guidance, L.guidance, "wisp.personality.guidance", issues),
			favorite: {
				project: favoriteProject(favorite.project, issues),
				reason: text(favorite.reason, L.favoriteReason, "wisp.personality.favorite.reason", issues),
			},
			lore: texts(personality.lore, L.lore, L.loreLine, "wisp.personality.lore", issues).filter(
				(line) => line.trim(),
			),
		},
		knowledge: {
			facts: texts(knowledge.facts, L.facts, L.fact, "wisp.knowledge.facts", issues),
			answers,
			avoid: texts(knowledge.avoid, L.avoids, L.avoid, "wisp.knowledge.avoid", issues),
		},
		voice: {
			local: choice(voice.local, WISP_LOCAL_VOICES, d.voice.local, "wisp.voice.local", issues),
			localSpeaker: choice(
				voice.localSpeaker,
				WISP_POCKET_VOICES,
				d.voice.localSpeaker,
				"wisp.voice.localSpeaker",
				issues,
			),
			character: choice(
				voice.character,
				WISP_VOICE_CHARACTERS,
				d.voice.character,
				"wisp.voice.character",
				issues,
			),
			fallback: choice(
				voice.fallback,
				WISP_VOICE_FALLBACKS,
				d.voice.fallback,
				"wisp.voice.fallback",
				issues,
			),
			speaker: choice(voice.speaker, WISP_SPEAKERS, d.voice.speaker, "wisp.voice.speaker", issues),
			pitch: number(voice.pitch, R.pitch, d.voice.pitch, "wisp.voice.pitch", issues),
		},
		appearance: {
			color: choice(
				appearance.color,
				WISP_COLORS,
				d.appearance.color,
				"wisp.appearance.color",
				issues,
			),
			size: choice(appearance.size, WISP_SIZES, d.appearance.size, "wisp.appearance.size", issues),
			light: bool(appearance.light, d.appearance.light, "wisp.appearance.light", issues),
			fireflies: bool(
				appearance.fireflies,
				d.appearance.fireflies,
				"wisp.appearance.fireflies",
				issues,
			),
			home: bool(appearance.home, d.appearance.home !== false, "wisp.appearance.home", issues),
		},
		motion: {
			energy: choice(motion.energy, WISP_ENERGIES, d.motion.energy, "wisp.motion.energy", issues),
			roam: bool(motion.roam, d.motion.roam, "wisp.motion.roam", issues),
			celebrations: bool(
				motion.celebrations,
				d.motion.celebrations,
				"wisp.motion.celebrations",
				issues,
			),
			playful: bool(motion.playful, d.motion.playful, "wisp.motion.playful", issues),
			haptics: bool(motion.haptics, d.motion.haptics, "wisp.motion.haptics", issues),
		},
		sounds: {
			enabled: bool(sounds.enabled, d.sounds.enabled, "wisp.sounds.enabled", issues),
			volume: number(sounds.volume, R.volume, d.sounds.volume, "wisp.sounds.volume", issues),
			hover: bool(sounds.hover, d.sounds.hover, "wisp.sounds.hover", issues),
			petting: bool(sounds.petting, d.sounds.petting, "wisp.sounds.petting", issues),
			moods: bool(sounds.moods, d.sounds.moods, "wisp.sounds.moods", issues),
			expressions: bool(
				sounds.expressions,
				d.sounds.expressions,
				"wisp.sounds.expressions",
				issues,
			),
		},
		proactive: {
			intro: bool(proactive.intro, d.proactive.intro, "wisp.proactive.intro", issues),
			introDelay: number(
				proactive.introDelay,
				R.introDelay,
				d.proactive.introDelay,
				"wisp.proactive.introDelay",
				issues,
			),
			introLines: texts(
				proactive.introLines,
				L.introLines,
				L.introLine,
				"wisp.proactive.introLines",
				issues,
			).filter((line) => line.trim()),
			offers: bool(proactive.offers, d.proactive.offers, "wisp.proactive.offers", issues),
			tricks: bool(proactive.tricks, d.proactive.tricks, "wisp.proactive.tricks", issues),
			maxOffers: Math.round(
				number(
					proactive.maxOffers,
					R.maxOffers,
					d.proactive.maxOffers,
					"wisp.proactive.maxOffers",
					issues,
				),
			),
		},
		limits: {
			dailyNeurons,
			studioNeurons,
			visitorTurns: Math.round(
				number(
					limits.visitorTurns,
					R.visitorTurns,
					d.limits.visitorTurns,
					"wisp.limits.visitorTurns",
					issues,
				),
			),
		},
	};
}

/** The private parts replaced by defaults, for content that crosses the public boundary. */
export function publicWispSettings(settings: WispSettings): WispSettings {
	return {
		...settings,
		personality: {
			...settings.personality,
			guidance: "",
			favorite: { project: "", reason: "" },
			lore: [],
		},
		knowledge: { facts: [], answers: [], avoid: [] },
		limits: { ...DEFAULT_WISP_SETTINGS.limits },
	};
}

export function clientWispSettings(settings: WispSettings): WispClientSettings {
	return {
		enabled: settings.enabled,
		features: {
			voiceInput: settings.features.voiceInput,
			lookToTalk: settings.features.lookToTalk,
			captions: settings.features.captions,
			deviceEars: settings.features.deviceEars,
			deviceEarsModel: settings.features.deviceEarsModel,
			browserEars: settings.features.browserEars,
			deviceBrain: settings.features.deviceBrain,
			actions: settings.features.actions,
			themeControl: settings.features.themeControl,
		},
		hiddenOn: settings.hiddenOn,
		voice: {
			pitch: settings.voice.pitch,
			character: settings.voice.character,
			fallback: settings.voice.fallback,
			local: settings.voice.local,
			localSpeaker: settings.voice.localSpeaker,
		},
		appearance: settings.appearance,
		motion: settings.motion,
		sounds: settings.sounds,
		proactive: settings.proactive,
	};
}

export const DEFAULT_WISP_CLIENT_SETTINGS = clientWispSettings(DEFAULT_WISP_SETTINGS);

/** Whether Wisp stays away from this path. */
export function isHiddenOn(path: string, hiddenOn: readonly string[]): boolean {
	return hiddenOn.some((prefix) => {
		const clean = prefix.replace(/\/+$/, "") || "/";
		if (clean === "/") return path === "/";
		return path === clean || path.startsWith(`${clean}/`);
	});
}
