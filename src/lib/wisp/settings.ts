import type { ValidationIssue } from "../validation";

export const WISP_TONES = ["gentle", "playful", "mischievous"] as const;
export type WispTone = (typeof WISP_TONES)[number];

export const WISP_REPLY_LENGTHS = ["short", "balanced", "detailed"] as const;
export type WispReplyLength = (typeof WISP_REPLY_LENGTHS)[number];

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

export const WISP_VOICE_CHARACTERS = ["creature", "natural"] as const;
export type WispVoiceCharacter = (typeof WISP_VOICE_CHARACTERS)[number];

export const WISP_VOICE_FALLBACKS = ["browser", "captions"] as const;
export type WispVoiceFallback = (typeof WISP_VOICE_FALLBACKS)[number];

export const WISP_LOCAL_VOICES = ["pocket", "off"] as const;
export type WispLocalVoice = (typeof WISP_LOCAL_VOICES)[number];

export const WISP_DEVICE_EARS = ["moonshine", "whistle", "kirinki"] as const;
export type WispDeviceEars = (typeof WISP_DEVICE_EARS)[number];

export const WISP_ANSWER_MODELS = ["automatic", "notes", "device", "gemma", "llama"] as const;
export type WispAnswerModel = (typeof WISP_ANSWER_MODELS)[number];

export const WISP_POCKET_VOICES = ["alba", "azelma", "cosette", "eponine", "fantine"] as const;
export type WispPocketVoice = (typeof WISP_POCKET_VOICES)[number];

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
	enabled: boolean;
	features: {
		voiceInput: boolean;
		lookToTalk: boolean;
		captions: boolean;
		deviceEars: boolean;
		deviceEarsModel: WispDeviceEars;
		answerModel: WispAnswerModel;
		browserEars: boolean;
		backupBrains: boolean;
		deviceBrain: boolean;
		studioVoice: boolean;
		actions: boolean;
		themeControl: boolean;
	};
	hiddenOn: string[];
	personality: {
		tone: WispTone;
		replyLength: WispReplyLength;
		guidance: string;
		favorite: { project: string; reason: string };
		lore: string[];
	};
	knowledge: {
		facts: string[];
		answers: WispPreparedAnswer[];
		avoid: string[];
	};
	voice: {
		local: WispLocalVoice;
		localSpeaker: WispPocketVoice;
		character: WispVoiceCharacter;
		fallback: WispVoiceFallback;
		speaker: WispSpeaker;
		pitch: number;
	};
	appearance: {
		color: WispColor;
		size: WispSize;
		light: boolean;
		fireflies: boolean;
		home?: boolean;
	};
	motion: {
		energy: WispEnergy;
		roam: boolean;
		celebrations: boolean;
		playful: boolean;
		haptics: boolean;
	};
	sounds: {
		enabled: boolean;
		volume: number;
		hover: boolean;
		petting: boolean;
		moods: boolean;
		expressions: boolean;
	};
	proactive: {
		intro: boolean;
		introDelay: number;
		introLines: string[];
		offers: boolean;
		maxOffers: number;
		tricks: boolean;
	};
	limits: {
		dailyNeurons: number;
		studioNeurons: number;
		visitorTurns: number;
	};
}

export interface WispClientSettings {
	enabled: boolean;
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
	resting?: boolean;
	backupEars?: boolean;
}

export const WISP_SETTING_RANGES = {
	pitch: { min: 1, max: 1.25 },
	volume: { min: 0, max: 100 },
	introDelay: { min: 1, max: 30 },
	maxOffers: { min: 0, max: 6 },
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
		deviceEarsModel: "moonshine",
		answerModel: "automatic",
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
		offers: false,
		maxOffers: 3,
		tricks: true,
	},
	limits: { dailyNeurons: 9_000, studioNeurons: 3_500, visitorTurns: 30 },
};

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
const PROJECT_SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

function favoriteProject(value: unknown, issues: Issues): string {
	const path = "wisp.personality.favorite.project";
	const slug = text(value, WISP_TEXT_LIMITS.favoriteProject, path, issues).trim();
	if (!slug || PROJECT_SLUG.test(slug)) return slug;
	issues?.push({ path, message: "must be a project's slug, such as my-project" });
	return "";
}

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
			answerModel: choice(
				features.answerModel,
				WISP_ANSWER_MODELS,
				d.features.answerModel,
				"wisp.features.answerModel",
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
			deviceBrain: settings.features.deviceBrain && settings.features.answerModel !== "notes",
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

export function isHiddenOn(path: string, hiddenOn: readonly string[]): boolean {
	return hiddenOn.some((prefix) => {
		const clean = prefix.replace(/\/+$/, "") || "/";
		if (clean === "/") return path === "/";
		return path === clean || path.startsWith(`${clean}/`);
	});
}
