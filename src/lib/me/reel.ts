import type { SpokenWord } from "./speech";

export interface Clip {
	src: string;
	seconds: number;
	words?: [text: string, at: number][];
}

export interface ReelContent {
	room: string;
	clips: Record<string, Clip>;
}

export type Pose = "waiting" | "listening" | "thinking" | "reading" | "smiling" | "laughing";

export const BRIDGES = ["written", "written-short", "hmm"] as const;

export function hasFilm({ clips }: ReelContent): boolean {
	return !!clips.waiting;
}

export function wordsOf(clip: Clip): SpokenWord[] {
	const words = clip.words ?? [];
	return words.map(([text, at], index) => ({
		text,
		at,
		seconds: (words[index + 1]?.[1] ?? clip.seconds) - at,
	}));
}

export function scriptOf(reel: ReelContent, takes: readonly string[]): string {
	return takes.flatMap((take) => reel.clips[take]?.words?.map(([text]) => text) ?? []).join(" ");
}

export function filmedOnly(
	reel: ReelContent,
	takes: readonly string[] | undefined,
	played: ReadonlySet<string>,
): string[] | undefined {
	const [lead] = takes ?? [];
	if (!takes || !lead || !reel.clips[lead] || played.has(lead)) return undefined;
	return takes.filter((take) => reel.clips[take] && !played.has(take));
}

export function toneOf(room: string): "light" | "dark" | undefined {
	const hex = /^#([\da-f]{2})([\da-f]{2})([\da-f]{2})$/i.exec(room);
	if (!hex) return undefined;
	const [red = 0, green = 0, blue = 0] = hex.slice(1).map((part) => Number.parseInt(part, 16));
	return red * 0.299 + green * 0.587 + blue * 0.114 > 140 ? "light" : "dark";
}

export function greetingTakes(hour: number, back: boolean): string[] {
	const time =
		hour >= 5 && hour < 12
			? "morning"
			: hour >= 12 && hour < 17
				? "afternoon"
				: hour >= 17 && hour < 22
					? "evening"
					: "late";
	return back ? ["back"] : [time, "hello"];
}
