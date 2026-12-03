import { useCallback, useEffect, useRef, useState } from "react";
import {
	NumberField,
	RepeaterField,
	SegmentedField,
	SelectField,
	StringListField,
	SwitchField,
	TextAreaField,
	type ChoiceOption,
} from "../fields";
import { useDraftValue } from "../draft/context";
import { newRowId } from "../fields/row-list";
import { Button } from "../../ui/button";
import { accentOptions } from "../../AccentSwitcher";
import type { SoundKind } from "../../../lib/wisp/sound-gate";
import {
	DEFAULT_WISP_SETTINGS,
	WISP_SETTING_RANGES,
	WISP_SPEAKERS,
	WISP_TEXT_LIMITS,
	type WispColor,
	type WispEnergy,
	type WispPreparedAnswer,
	type WispReplyLength,
	type WispSize,
	type WispSpeaker,
	type WispTone,
	type WispCreatureTimbre,
	type WispVoiceStyle,
} from "../../../lib/wisp/settings";
import { EditorGroup } from "./EditorLayout";

/**
 * The CMS section for Wisp, the portfolio's companion. Every field binds to a
 * `wisp.*` path; `readWispSettings` validates and clamps the values, and
 * publishing makes them live on the next page load. See docs/wisp/cms.md.
 *
 * Wisp's booleans default to on, so their switches store `false` explicitly
 * (`optional={false}`); an empty value would read as "on".
 */

const R = WISP_SETTING_RANGES;
const L = WISP_TEXT_LIMITS;
const D = DEFAULT_WISP_SETTINGS;

const TONES: ChoiceOption<WispTone>[] = [
	{ value: "gentle", label: "Gentle", hint: "Warm and calm" },
	{ value: "playful", label: "Playful", hint: "Curious, a little cheeky" },
	{ value: "mischievous", label: "Mischievous", hint: "Teasing, more jokes" },
];

const LENGTHS: ChoiceOption<WispReplyLength>[] = [
	{ value: "short", label: "Short", hint: "One or two sentences" },
	{ value: "balanced", label: "Balanced", hint: "A few sentences" },
	{ value: "detailed", label: "Detailed", hint: "More depth when asked" },
];

const VOICE_STYLES: ChoiceOption<WispVoiceStyle>[] = [
	{
		value: "creature",
		label: "Creature",
		hint: "Wisp's own little voice; captions carry the words",
	},
	{ value: "browser", label: "Browser", hint: "Real words; sounds different on every device" },
];

const CREATURE_TIMBRES: ChoiceOption<WispCreatureTimbre>[] = [
	{ value: "robot", label: "Little robot", hint: "Bright, with a sparkle" },
	{ value: "soft", label: "Soft creature", hint: "Round and cooing" },
];

const SPEAKER_NOTES: Partial<Record<WispSpeaker, string>> = {
	luna: "Luna (default, soft and bright)",
	orion: "Orion (lower)",
	apollo: "Apollo (lower)",
};

const SPEAKERS: ChoiceOption<WispSpeaker>[] = WISP_SPEAKERS.map((speaker) => ({
	value: speaker,
	label: SPEAKER_NOTES[speaker] ?? speaker[0]!.toUpperCase() + speaker.slice(1),
}));

const COLORS: ChoiceOption<WispColor>[] = [
	{ value: "accent", label: "Follow the site accent" },
	...accentOptions.map(({ id, name }) => ({ value: id, label: name })),
];

const SIZES: ChoiceOption<WispSize>[] = [
	{ value: "small", label: "Small" },
	{ value: "medium", label: "Medium" },
	{ value: "large", label: "Large" },
];

const ENERGIES: ChoiceOption<WispEnergy>[] = [
	{ value: "calm", label: "Calm", hint: "Floats, rarely hops" },
	{ value: "lively", label: "Lively", hint: "Default" },
	{ value: "bouncy", label: "Bouncy", hint: "Hops and spins more" },
];

/** Rough Workers AI cost of one turn, for the capacity estimate (see docs/wisp/architecture.md). */
const NEURONS_PER_TEXT_TURN = 60;
const NEURONS_PER_STUDIO_REPLY = 410;

export function WispEditor() {
	return (
		<>
			<EditorGroup
				title="Availability"
				description="Changes take effect after you publish, on the next page load. Nothing is redeployed."
			>
				<SwitchField
					path="wisp.enabled"
					optional={false}
					label="Show Wisp"
					description="Off: Wisp does not load at all and its API refuses conversation."
				/>
				<div className="cms-field-pair">
					<SwitchField
						path="wisp.features.voiceInput"
						optional={false}
						label="Voice conversation"
						description="Visitors can talk hands-free after allowing the microphone. Off: they type."
					/>
					<SwitchField
						path="wisp.features.studioVoice"
						optional={false}
						label="Studio voice"
						description="Real words in the Aura voice while its daily share lasts. Off: Wisp only uses its free voice (below, under Voice)."
					/>
					<SwitchField
						path="wisp.features.actions"
						optional={false}
						label="Page actions"
						description="Wisp can open pages and light up parts of them."
					/>
					<SwitchField
						path="wisp.features.themeControl"
						optional={false}
						label="Theme control"
						description="Wisp can switch light or dark mode and the accent on request."
					/>
				</div>
				<StringListField
					path="wisp.hiddenOn"
					label="Hide on these pages"
					description="Path prefixes such as /resume. /resume also hides /resume/print."
					itemLabel="Path"
					addLabel="Add path"
					placeholder="/resume"
					max={L.hiddenPaths}
					maxLength={L.hiddenPath}
				/>
			</EditorGroup>

			<EditorGroup
				title="Personality"
				description="Wisp stays a small, curious light that guides visitors around the portfolio. These settings tune how it talks."
			>
				<SegmentedField path="wisp.personality.tone" label="Tone" options={TONES} />
				<SegmentedField
					path="wisp.personality.replyLength"
					label="Reply length"
					options={LENGTHS}
				/>
				<TextAreaField
					path="wisp.personality.guidance"
					label="Notes for Wisp"
					optional
					maxLength={L.guidance}
					description="Private. Extra instructions, such as what to highlight this month. Wisp follows them unless they conflict with the facts or its character."
				/>
			</EditorGroup>

			<EditorGroup
				title="Knowledge"
				description="Private. Wisp already knows everything published in the portfolio; add what isn't on the site."
			>
				<StringListField
					path="wisp.knowledge.facts"
					label="Extra facts"
					itemLabel="Fact"
					addLabel="Add fact"
					placeholder="I'm open to short consulting projects from March."
					max={L.facts}
					maxLength={L.fact}
					multiline
				/>
				<RepeaterField<WispPreparedAnswer>
					path="wisp.knowledge.answers"
					max={L.answers}
					label="Prepared answers"
					description="For questions that come up often. Wisp keeps the meaning and says it in its own words."
					itemLabel="Answer"
					create={() => ({ id: newRowId(), question: "", answer: "" })}
					summarize={(row) => row.question}
					Editor={AnswerFields}
				/>
				<StringListField
					path="wisp.knowledge.avoid"
					label="Topics to steer away from"
					description="Wisp changes the subject playfully instead of refusing."
					itemLabel="Topic"
					addLabel="Add topic"
					placeholder="Salary expectations"
					max={L.avoids}
					maxLength={L.avoid}
				/>
			</EditorGroup>

			<EditorGroup
				title="Voice"
				description="Wisp's free voice speaks whenever the studio voice is off or its share is spent. The studio voice settings apply only when Studio voice is on."
			>
				<div className="cms-field-pair">
					<SegmentedField path="wisp.voice.style" label="Free voice" options={VOICE_STYLES} />
					<SegmentedField
						path="wisp.voice.creature"
						label="Creature sound"
						options={CREATURE_TIMBRES}
					/>
				</div>
				<VoicePreview />
				<div className="cms-field-pair">
					<SelectField path="wisp.voice.speaker" label="Speaker" options={SPEAKERS} />
					<NumberField
						path="wisp.voice.pitch"
						label="Pitch"
						min={R.pitch.min}
						max={R.pitch.max}
						step={0.01}
						placeholder={String(D.voice.pitch)}
						suffix="×"
						description={`${R.pitch.min}–${R.pitch.max}. Higher sounds smaller and brighter.`}
					/>
				</div>
			</EditorGroup>

			<EditorGroup title="Look and motion">
				<div className="cms-field-pair">
					<SelectField path="wisp.appearance.color" label="Color" options={COLORS} />
					<SegmentedField path="wisp.appearance.size" label="Size" options={SIZES} />
				</div>
				<SegmentedField path="wisp.motion.energy" label="Energy" options={ENERGIES} />
				<div className="cms-field-pair">
					<SwitchField
						path="wisp.motion.roam"
						optional={false}
						label="Roam the page"
						description="Wisp flies to new perches near what the visitor reads. Off: it stays in its corner."
					/>
					<SwitchField
						path="wisp.motion.celebrations"
						optional={false}
						label="Celebrations"
						description="Sparkles and confetti for happy moments."
					/>
				</div>
			</EditorGroup>

			<EditorGroup
				title="Sounds"
				description="Tiny synthesised chirps, giggles, and purrs. Nothing plays until a visitor taps Wisp, and reactions never talk over its voice."
			>
				<div className="cms-field-pair">
					<SwitchField
						path="wisp.sounds.enabled"
						optional={false}
						label="Sound effects"
						description="Off: Wisp only speaks."
					/>
					<NumberField
						path="wisp.sounds.volume"
						label="Volume"
						min={R.volume.min}
						max={R.volume.max}
						step={1}
						placeholder={String(D.sounds.volume)}
						suffix="%"
					/>
					<SwitchField
						path="wisp.sounds.hover"
						optional={false}
						label="Hover chirps"
						description="A soft chirp or coo when the pointer arrives."
					/>
					<SwitchField
						path="wisp.sounds.petting"
						optional={false}
						label="Petting sounds"
						description="Giggles when stroked, a purr if the petting continues."
					/>
				</div>
				<SoundBoard />
			</EditorGroup>

			<EditorGroup
				title="Proactive moments"
				description="Silent speech bubbles. Wisp never speaks aloud before the visitor taps it."
			>
				<div className="cms-field-pair">
					<SwitchField
						path="wisp.proactive.intro"
						optional={false}
						label="First-visit hello"
						description="A one-time wave and greeting."
					/>
					<NumberField
						path="wisp.proactive.introDelay"
						label="Hello delay"
						min={R.introDelay.min}
						max={R.introDelay.max}
						step={0.5}
						placeholder={String(D.proactive.introDelay)}
						suffix="s"
					/>
				</div>
				<StringListField
					path="wisp.proactive.introLines"
					label="Hello lines"
					description="Leave empty for Wisp's built-in hellos. One is chosen at random."
					itemLabel="Line"
					addLabel="Add line"
					placeholder="Hi! I'm Wisp. Tap me and ask anything about Sohel's work."
					max={L.introLines}
					maxLength={L.introLine}
				/>
				<div className="cms-field-pair">
					<SwitchField
						path="wisp.proactive.offers"
						optional={false}
						label="Section thoughts"
						description="A short line about the section the visitor is reading."
					/>
					<NumberField
						path="wisp.proactive.maxOffers"
						label="Thoughts per visit"
						min={R.maxOffers.min}
						max={R.maxOffers.max}
						step={1}
						placeholder={String(D.proactive.maxOffers)}
					/>
				</div>
			</EditorGroup>

			<EditorGroup
				title="Daily limits"
				description="Private. Workers AI includes 10,000 free neurons a day; Wisp never spends more than 9,500, whatever is set here."
			>
				<div className="cms-field-pair">
					<NumberField
						path="wisp.limits.dailyNeurons"
						label="Daily neurons"
						min={R.dailyNeurons.min}
						max={R.dailyNeurons.max}
						step={100}
						placeholder={String(D.limits.dailyNeurons)}
					/>
					<NumberField
						path="wisp.limits.studioNeurons"
						label="Studio voice share"
						min={R.studioNeurons.min}
						max={R.studioNeurons.max}
						step={100}
						placeholder={String(D.limits.studioNeurons)}
						description="Part of the daily neurons. 0 uses the free voice only."
					/>
					<NumberField
						path="wisp.limits.visitorTurns"
						label="Questions per visitor a day"
						min={R.visitorTurns.min}
						max={R.visitorTurns.max}
						step={1}
						placeholder={String(D.limits.visitorTurns)}
					/>
				</div>
				<CapacityEstimate />
			</EditorGroup>
		</>
	);
}

function AnswerFields({ path }: { path: string }) {
	return (
		<>
			<TextAreaField
				singleLine
				path={`${path}.question`}
				label="Question"
				maxLength={L.question}
				required
			/>
			<TextAreaField path={`${path}.answer`} label="Answer" maxLength={L.answer} required />
		</>
	);
}

function CapacityEstimate() {
	const daily =
		useDraftValue<number | undefined>("wisp.limits.dailyNeurons") ?? D.limits.dailyNeurons;
	const studio =
		useDraftValue<number | undefined>("wisp.limits.studioNeurons") ?? D.limits.studioNeurons;
	const studioOn = useDraftValue<boolean | undefined>("wisp.features.studioVoice") ?? true;
	const cappedDaily = Math.min(Math.max(daily, R.dailyNeurons.min), R.dailyNeurons.max);
	const studioShare = studioOn ? Math.min(Math.max(studio, 0), cappedDaily) : 0;
	// Studio replies come out of the same daily total: each costs its answer plus its voice.
	const studioReplies = Math.min(
		Math.floor(studioShare / NEURONS_PER_STUDIO_REPLY),
		Math.floor(cappedDaily / (NEURONS_PER_TEXT_TURN + NEURONS_PER_STUDIO_REPLY)),
	);
	const textTurns =
		studioReplies +
		Math.floor(
			(cappedDaily - studioReplies * (NEURONS_PER_TEXT_TURN + NEURONS_PER_STUDIO_REPLY)) /
				NEURONS_PER_TEXT_TURN,
		);
	return (
		<p className="m-0 text-[13px] text-muted-foreground" aria-live="polite">
			About {textTurns.toLocaleString("en")} answers a day
			{studioReplies > 0
				? `, the first ${studioReplies.toLocaleString("en")} or so in the studio voice`
				: ", all in the free voice"}
			. After the limit, Wisp still chats with prepared answers at no cost.
		</p>
	);
}

const PREVIEW_SOUNDS: { kind: SoundKind; label: string }[] = [
	{ kind: "chirp", label: "Chirp" },
	{ kind: "coo", label: "Coo" },
	{ kind: "giggle", label: "Giggle" },
	{ kind: "purr", label: "Purr" },
	{ kind: "squeak", label: "Squeak" },
	{ kind: "whee", label: "Whee" },
	{ kind: "oof", label: "Oof" },
	{ kind: "gasp", label: "Gasp" },
	{ kind: "yawn", label: "Yawn" },
	{ kind: "hello", label: "Hello" },
	{ kind: "happy", label: "Happy" },
	{ kind: "oops", label: "Oops" },
];

const PREVIEW_LINES = [
	"Hi! I'm Wisp. Want to see his best work?",
	"Ooh, this one is my favourite! He built the whole thing, from the screens to the database.",
	"Email is the quickest way to reach him. Here, let me show you!",
];

/** Lets the owner hear the creature voice say a few lines (the studio voice costs neurons). */
function VoicePreview() {
	const style = useDraftValue<WispVoiceStyle | undefined>("wisp.voice.style") ?? D.voice.style;
	const timbre =
		useDraftValue<WispCreatureTimbre | undefined>("wisp.voice.creature") ?? D.voice.creature;
	const audio = useRef<{
		ctx: AudioContext;
		voice: import("../../wisp/creature-voice").CreatureVoice;
	} | null>(null);
	const [line, setLine] = useState(0);
	const [speaking, setSpeaking] = useState(false);

	useEffect(
		() => () => {
			audio.current?.voice.stop();
			void audio.current?.ctx.close().catch(() => {});
		},
		[],
	);

	if (style !== "creature") return null;

	const speak = async () => {
		if (!audio.current || audio.current.voice.timbre !== timbre) {
			audio.current?.voice.stop();
			const ctx = audio.current?.ctx ?? new AudioContext({ latencyHint: "interactive" });
			const { CreatureVoice } = await import("../../wisp/creature-voice");
			audio.current = { ctx, voice: new CreatureVoice(ctx, ctx.destination, timbre) };
		}
		const { ctx, voice } = audio.current;
		await ctx.resume().catch(() => {});
		const text = PREVIEW_LINES[line % PREVIEW_LINES.length]!;
		setLine((value) => value + 1);
		setSpeaking(true);
		await voice.speak(text, () => {}, "happy");
		setSpeaking(false);
	};

	return (
		<div className="flex flex-wrap items-center gap-2">
			<Button type="button" variant="outline" size="sm" onClick={() => void speak()}>
				{speaking ? "Again" : "Hear Wisp talk"}
			</Button>
			<p className="m-0 text-[12px] text-muted-foreground" aria-live="polite">
				{line > 0
					? `“${PREVIEW_LINES[(line - 1) % PREVIEW_LINES.length]}”`
					: "Plays a sample line. No neurons used."}
			</p>
		</div>
	);
}

/** Plays each sound at the draft volume, so the owner hears what visitors will. */
function SoundBoard() {
	const volume = useDraftValue<number | undefined>("wisp.sounds.volume") ?? D.sounds.volume;
	const audio = useRef<{
		ctx: AudioContext;
		sounds: import("../../wisp/sounds").WispSounds;
	} | null>(null);
	const [busy, setBusy] = useState(false);

	useEffect(() => () => void audio.current?.ctx.close().catch(() => {}), []);

	const play = useCallback(
		async (kind: SoundKind) => {
			if (!audio.current) {
				setBusy(true);
				try {
					const ctx = new AudioContext({ latencyHint: "interactive" });
					const { WispSounds } = await import("../../wisp/sounds");
					audio.current = { ctx, sounds: new WispSounds(ctx, ctx.destination) };
				} finally {
					setBusy(false);
				}
			}
			const { ctx, sounds } = audio.current;
			await ctx.resume().catch(() => {});
			sounds.setVolume(Math.min(R.volume.max, Math.max(R.volume.min, volume)));
			sounds.play(kind, { preview: true });
		},
		[volume],
	);

	return (
		<div className="grid gap-2">
			<p className="m-0 text-[13px] font-medium">Preview</p>
			<div className="flex flex-wrap gap-2" role="group" aria-label="Preview Wisp's sounds">
				{PREVIEW_SOUNDS.map(({ kind, label }) => (
					<Button
						key={kind}
						type="button"
						variant="outline"
						size="sm"
						disabled={busy}
						onClick={() => void play(kind)}
					>
						{label}
					</Button>
				))}
			</div>
			<p className="m-0 text-[12px] text-muted-foreground">
				Each play varies a little in pitch and timing, as it does on the site.
				{volume <= 0 ? " Volume is 0, so nothing plays." : ""}
			</p>
		</div>
	);
}
