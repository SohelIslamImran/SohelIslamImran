import type { SpokenLines } from "../wisp/persona";
import type { Soul } from "../wisp/soul";

export const ME_LINES: SpokenLines = {
	first: "I'm listening. Ask me anything.",
	again: ["Go on.", "I'm listening.", "Yes?"],
	consent:
		"Quick thing before you talk. A speech service may transcribe your words for this site. I don't keep a recording. Tap the mic again if that's fine, or just type.",
	moments: {
		sleepyMic: "I'll stop listening for now. Tap the mic when you want to talk.",
		tapToTalk: "Tap the mic, then talk.",
		restedMic: "Okay, I've stopped listening.",
		gesturesTouch: "You can tap the mic to talk, or just type.",
		gesturesMouse: "You can use the mic to talk, or just type.",
		muted: "Okay, no sound. I'll keep it to words.",
		unmuted: "Sound's back on.",
		captionsOn: "My words stay on the screen, always.",
		captionsOff: "I'd rather keep the words up, so nobody misses them.",
		micDenied: "I can't hear you without the microphone. You can type to me, though.",
		noMic: "I can't hear you in this browser. Type to me instead.",
		offline: "Sorry, I missed that. Can you try again?",
		rateLimited: "Hang on, that's a lot of questions at once. Give me a few seconds.",
		budget: "I can't listen any more today, but I can still read. Type to me.",
		visitorLimit: "We've talked a lot today. Type to me and I'll still answer what I can.",
		goodbye: "Good talking to you. Take care.",
		typing: "Go ahead, I'm reading.",
		foundVoice: "There's my voice.",
		hideAndSeek: "There's only me here. I can't really hide.",
		nowhereToHide: "There's only me here. I can't really hide.",
		found: "Here I am.",
		noPlay: "I'm only a head and shoulders, so I'm not much good at games.",
	},
};

const partOfDay = (hour: number) =>
	hour >= 5 && hour < 12
		? "Good morning"
		: hour >= 12 && hour < 17
			? "Good afternoon"
			: hour >= 17 && hour < 22
				? "Good evening"
				: "Hey, you're up late";

export function greeting(first: string, soul: Pick<Soul, "name" | "chats">, hour: number): string {
	const hello = partOfDay(hour);
	if (soul.name && soul.chats > 0) return `${hello}, ${soul.name}. Good to see you again.`;
	if (soul.chats > 0) return `${hello}. You came back. What's on your mind?`;
	return `${hello}. I'm ${first}. Well, an AI version of me. What brings you here?`;
}
