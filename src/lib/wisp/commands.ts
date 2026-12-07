/**
 * Things a visitor can simply say to Wisp instead of looking for a button:
 * "be quiet", "show captions", "bye". Only a whole, short utterance counts,
 * so a real question that happens to contain one of these words ("why did he
 * stop using Rust?") still goes to Wisp's brain. Matching is local and free:
 * a command never costs an AI turn.
 */

export type VoiceCommand =
	/** Stop making sound; Wisp keeps talking with its face and captions. */
	| "mute"
	| "unmute"
	| "captions-on"
	| "captions-off"
	/** Stop what Wisp is saying and listen. */
	| "stop"
	/** End the conversation; Wisp waves and goes back to roaming. */
	| "end"
	/** Tuck Wisp away into its corner tab. */
	| "hide"
	/** Rest the ears and open the text box. */
	| "type";

const PHRASES: Record<VoiceCommand, readonly string[]> = {
	mute: [
		"mute",
		"mute yourself",
		"mute your voice",
		"be quiet",
		"quiet",
		"quiet please",
		"shh",
		"shush",
		"hush",
		"silence",
		"go silent",
		"no sound",
		"sound off",
		"turn your voice off",
		"turn off your voice",
		"turn the sound off",
		"turn off the sound",
	],
	unmute: [
		"unmute",
		"unmute yourself",
		"speak up",
		"talk out loud",
		"speak out loud",
		"sound on",
		"turn your voice on",
		"turn on your voice",
		"turn the sound on",
		"turn on the sound",
		"you can talk again",
		"you can speak again",
	],
	"captions-on": [
		"show captions",
		"show the captions",
		"captions on",
		"turn on captions",
		"turn captions on",
		"turn on the captions",
		"show subtitles",
		"subtitles on",
		"turn on subtitles",
		"show the text",
		"show your words",
	],
	"captions-off": [
		"hide captions",
		"hide the captions",
		"captions off",
		"turn off captions",
		"turn captions off",
		"turn off the captions",
		"no captions",
		"hide subtitles",
		"subtitles off",
		"turn off subtitles",
		"no subtitles",
		"hide the text",
	],
	stop: ["stop", "stop talking", "stop it", "wait", "hold on", "never mind", "nevermind", "cancel"],
	end: [
		"bye",
		"bye bye",
		"goodbye",
		"good bye",
		"see you",
		"see ya",
		"see you later",
		"that's all",
		"that's it",
		"that is all",
		"i'm done",
		"we're done",
		"all done",
		"thanks bye",
		"thank you bye",
		"thanks that's all",
		"thank you that's all",
		"end the conversation",
		"end conversation",
		"stop listening",
	],
	hide: ["hide", "hide yourself", "go away", "go hide", "leave me alone", "disappear"],
	type: [
		"let me type",
		"i'll type",
		"i will type",
		"i want to type",
		"type instead",
		"i'd rather type",
		"keyboard",
		"use the keyboard",
	],
};

const LOOKUP = new Map<string, VoiceCommand>(
	(Object.entries(PHRASES) as [VoiceCommand, readonly string[]][]).flatMap(([command, phrases]) =>
		phrases.map((phrase) => [phrase, command] as const),
	),
);

/** Politeness and Wisp's name around a command don't change it. */
const LEADING = /^(?:(?:hey|hi|ok|okay|oh|um|uh|so|and|now|please|wisp|whisp)\s+)+/;
const TRAILING = /(?:\s+(?:please|now|wisp|whisp|thanks|thank you|for now|for a bit|okay|ok))+$/;

/** Lower case, curly quotes made straight, punctuation and extra spaces gone. */
export function normalizeUtterance(text: string): string {
	return text
		.toLowerCase()
		.replace(/[‘’]/g, "'")
		.replace(/[^a-z' ]+/g, " ")
		.replace(/\s+/g, " ")
		.trim()
		.replace(LEADING, "")
		.replace(TRAILING, "")
		.trim();
}

/** The command a short utterance is, or null when it is anything else (a question for Wisp). */
export function voiceCommand(text: string): VoiceCommand | null {
	if (text.length > 60) return null;
	const said = normalizeUtterance(text);
	if (!said || said.split(" ").length > 6) return null;
	return LOOKUP.get(said) ?? null;
}
