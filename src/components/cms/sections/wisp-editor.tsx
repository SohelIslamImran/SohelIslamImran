import { useEffect, useState } from "react";
import {
	NumberField,
	RepeaterField,
	SegmentedField,
	SelectField,
	StringListField,
	SwitchField,
	TextAreaField,
	WrappingLineField,
	type ChoiceOption,
} from "../fields";
import { useDraftValue } from "../draft/context";
import { newRowId } from "../fields/row-list";
import { Button } from "../../ui/button";
import { accentOptions } from "../../appearance";
import {
	DEFAULT_WISP_SETTINGS,
	WISP_POCKET_VOICES,
	type WispDeviceEars,
	type WispAnswerModel,
	WISP_SETTING_RANGES,
	WISP_SPEAKERS,
	WISP_TEXT_LIMITS,
	type WispColor,
	type WispEnergy,
	type WispLocalVoice,
	type WispPocketVoice,
	type WispPreparedAnswer,
	type WispReplyLength,
	type WispSize,
	type WispSpeaker,
	type WispTone,
	type WispVoiceCharacter,
	type WispVoiceFallback,
} from "../../../lib/wisp/settings";
import type { ProjectContent } from "../../../types/content";
import { EditorGroup } from "./EditorLayout";
import { SoundBoardPlayer, VoiceSamplePlayer, type PreviewState } from "./wisp-preview-audio";
import { PREVIEW_SOUNDS } from "./wisp-sounds";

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

const VOICE_CHARACTERS: ChoiceOption<WispVoiceCharacter>[] = [
	{ value: "creature", label: "Tiny creature", hint: "Higher and smaller, a soft chorus" },
	{ value: "natural", label: "Natural", hint: "The voice, slightly raised" },
];

const LOCAL_VOICES: ChoiceOption<WispLocalVoice>[] = [
	{ value: "pocket", label: "Pocket TTS", hint: "Natural, about 80 MB once" },
	{ value: "off", label: "Off", hint: "Studio voice, then the fallback" },
];

const DEVICE_EARS: ChoiceOption<WispDeviceEars>[] = [
	{ value: "kirinki", label: "Kirinki-110M", hint: "English, about 162 MB plus runtime" },
	{ value: "whistle", label: "Whistle", hint: "Fastest in testing, about 17 MB" },
	{
		value: "moonshine",
		label: "Moonshine",
		hint: "Default, fewest errors in testing, about 47 MB",
	},
];

const ANSWER_MODELS: ChoiceOption<WispAnswerModel>[] = [
	{ value: "automatic", label: "Automatic", hint: "Uses enabled models, then published notes" },
	{ value: "notes", label: "Published notes", hint: "No hosted inference" },
	{ value: "device", label: "Device plus notes", hint: "Built-in device model, then notes" },
	{ value: "gemma", label: "Gemma 4 26B", hint: "Workers AI, guarded by the free opt-in" },
	{ value: "llama", label: "Llama 3.1 8B fast", hint: "Lower input cost on Workers AI" },
];

const POCKET_VOICES: ChoiceOption<WispPocketVoice>[] = WISP_POCKET_VOICES.map((voice) => ({
	value: voice,
	label: `${voice[0]!.toUpperCase()}${voice.slice(1)}${voice === D.voice.localSpeaker ? " (default)" : ""}`,
}));

const VOICE_FALLBACKS: ChoiceOption<WispVoiceFallback>[] = [
	{ value: "browser", label: "Browser voice", hint: "Real words; differs by device" },
	{ value: "captions", label: "Captions only", hint: "Wisp goes quiet; words on screen" },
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

const NEURONS_PER_TEXT_TURN = 60;
const NEURONS_PER_STUDIO_REPLY = 410;

export function WispEditor() {
	return (
		<>
			<AvailabilityGroup />
			<FreeFallbacksGroup />
			<PersonalityGroup />
			<KnowledgeGroup />
			<VoiceGroup />
			<LookAndMotionGroup />
			<SoundsGroup />
			<ProactiveMomentsGroup />
			<DailyLimitsGroup />
		</>
	);
}

function FreeFallbacksGroup() {
	return (
		<EditorGroup
			title="Listening and backups"
			description="Wisp can listen and answer without a hosted model. The server must explicitly enable any hosted providers."
		>
			<div className="cms-field-pair">
				<SegmentedField
					path="wisp.features.answerModel"
					label="Answer model"
					options={ANSWER_MODELS}
				/>
				<SwitchField
					path="wisp.features.deviceEars"
					optional={false}
					label="Listen on the device"
					description="Wisp prepares the selected model in the background on suitable connections. On-device recognition sends text to the site for an answer."
				/>
				<SegmentedField
					path="wisp.features.deviceEarsModel"
					label="On-device speech model"
					options={DEVICE_EARS}
				/>
				<SwitchField
					path="wisp.features.browserEars"
					optional={false}
					label="Browser speech recognition"
					description="If the device model isn't ready, compatible browsers can turn speech into text. The browser may send audio to its own speech service."
				/>
				<SwitchField
					path="wisp.features.backupBrains"
					optional={false}
					label="Backup brains"
					description="Google AI Studio, OpenRouter and Groq require WISP_FREE_BACKUPS=1 and provider keys on the server. Only use accounts with enforced free limits. Without these, Wisp uses the device model or its notes."
				/>
				<SwitchField
					path="wisp.features.deviceBrain"
					optional={false}
					label="On-device brain"
					description="When no hosted model answers, Wisp can use a built-in model already on the device. The site receives the question and recent context to select published facts. Wisp never downloads the language model."
				/>
			</div>
		</EditorGroup>
	);
}

function AvailabilityGroup() {
	return (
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
					path="wisp.features.lookToTalk"
					optional={false}
					label="Look to talk"
					description="For visitors who tapped Wisp on an earlier visit and allowed the microphone: resting the mouse on Wisp for a second opens its ears, no tap needed. Browsers that want a tap first get a silent hint instead."
				/>
				<SwitchField
					path="wisp.features.captions"
					optional={false}
					label="Captions while typing"
					description="Show spoken answers beside Wisp when visitors type. Voice conversations start without captions. Visitors can say “show captions” or “hide captions” to save their preference. Screen readers always hear every line."
				/>
				<SwitchField
					path="wisp.features.studioVoice"
					optional={false}
					label="Studio voice"
					description="Use Aura when Workers AI is enabled on the server and there is room in the daily budget. The on-device voice takes priority."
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
	);
}

function PersonalityGroup() {
	return (
		<EditorGroup
			title="Personality"
			description="Wisp stays a small, curious light that guides visitors around the portfolio. These settings tune how it talks."
		>
			<SegmentedField path="wisp.personality.tone" label="Tone" options={TONES} />
			<SegmentedField path="wisp.personality.replyLength" label="Reply length" options={LENGTHS} />
			<TextAreaField
				path="wisp.personality.guidance"
				label="Notes for Wisp"
				optional
				maxLength={L.guidance}
				description="Private. Extra instructions, such as what to highlight this month. Wisp follows them unless they conflict with the facts or its character."
			/>
			<FavoriteFields />
			<StringListField
				path="wisp.personality.lore"
				label="Lore"
				description="Private. Small truths about Wisp itself, one a line. It brings one up now and then."
				itemLabel="Line"
				addLabel="Add line"
				placeholder="Afraid of the close-tab button."
				max={L.lore}
				maxLength={L.loreLine}
			/>
		</EditorGroup>
	);
}

function FavoriteFields() {
	const projects = useDraftValue<ProjectContent[] | undefined>("projects") ?? [];
	const options: ChoiceOption<string>[] = projects
		.filter((project) => project.slug.trim() && project.title.trim())
		.map((project) => ({ value: project.slug.trim(), label: project.title.trim() }));
	return (
		<div className="cms-field-pair">
			<SelectField
				path="wisp.personality.favorite.project"
				label="Favourite project"
				optional
				options={options}
				description="Wisp names it when asked for the best work. None: the first featured project."
			/>
			<WrappingLineField
				path="wisp.personality.favorite.reason"
				label="Why it's the favourite"
				optional
				maxLength={L.favoriteReason}
				placeholder="It haunts terminals. Relatable."
				description="Private. One line; Wisp says it in its own words."
			/>
		</div>
	);
}

function KnowledgeGroup() {
	return (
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
	);
}

function VoiceGroup() {
	return (
		<EditorGroup
			title="Voice"
			description="Wisp always speaks real words. On capable devices it uses the on-device voice, which costs nothing; elsewhere the studio voice speaks while its daily share lasts. Character changes how every voice sounds, never what it says."
		>
			<div className="cms-field-pair">
				<SegmentedField path="wisp.voice.local" label="On-device voice" options={LOCAL_VOICES} />
				<SelectField
					path="wisp.voice.localSpeaker"
					label="On-device speaker"
					options={POCKET_VOICES}
				/>
			</div>
			<LocalVoicePreview />
			<p className="m-0 text-[12px] text-muted-foreground">
				Runs in the visitor's browser: fetched in the background after their first tap, only on a
				fast connection and a device that can speak in real time, then cached. Voice: Pocket TTS by
				Kyutai, CC BY 4.0.
			</p>
			<div className="cms-field-pair">
				<SegmentedField path="wisp.voice.character" label="Character" options={VOICE_CHARACTERS} />
				<SegmentedField
					path="wisp.voice.fallback"
					label="When the studio voice can't speak"
					options={VOICE_FALLBACKS}
				/>
			</div>
			<VoicePreview
				sample={STUDIO_SAMPLE}
				note="A recorded reply in Luna's voice, with this character and pitch. No neurons used."
			/>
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
	);
}

function LookAndMotionGroup() {
	return (
		<EditorGroup title="Look and motion">
			<div className="cms-field-pair">
				<SelectField path="wisp.appearance.color" label="Color" options={COLORS} />
				<SegmentedField path="wisp.appearance.size" label="Size" options={SIZES} />
			</div>
			<div className="cms-field-pair">
				<SwitchField
					path="wisp.appearance.light"
					optional={false}
					label="Lights the page"
					description="Wisp is a little light: its glow falls on the page around it, brightens as it speaks or hears the visitor, and its landings leave rings of light."
				/>
				<SwitchField
					path="wisp.appearance.fireflies"
					optional={false}
					label="Fireflies after dark"
					description="In the dark theme a few fireflies drift about the page, scatter from the pointer, and gather round Wisp while it naps."
				/>
			</div>
			<SwitchField
				path="wisp.appearance.home"
				optional={false}
				label="Sleeps in the headline's full stop"
				description="On the home page Wisp naps as the full stop at the end of the headline, and wakes from there. Off: it sleeps in its corner, as on other pages."
			/>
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
				<SwitchField
					path="wisp.motion.playful"
					optional={false}
					label="Play with visitors"
					description="Now and then Wisp trails the mouse pointer, peeks from an edge, or waves when ignored, and it plays tag when chased. Never while the visitor reads. Needs Roam."
				/>
				<SwitchField
					path="wisp.motion.haptics"
					optional={false}
					label="Haptics"
					description="A light buzz on phones that support it when Wisp is tapped, grabbed, tossed, or starts listening."
				/>
			</div>
		</EditorGroup>
	);
}

function SoundsGroup() {
	return (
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
				<SwitchField
					path="wisp.sounds.moods"
					optional={false}
					label="Mood sounds"
					description="A soft sigh when bored, an “ooh” when curious, a chirrup when the visitor comes back, and little sounds for its games."
				/>
				<SwitchField
					path="wisp.sounds.expressions"
					optional={false}
					label="Expression sounds"
					description="A tiny blip each time Wisp's face changes: rising when it brightens, falling when it droops."
				/>
			</div>
			<SoundBoard />
		</EditorGroup>
	);
}

function ProactiveMomentsGroup() {
	return (
		<EditorGroup
			title="Proactive moments"
			description="Wisp greets visitors through movement. Visitors who turn on captions can also read its thoughts."
		>
			<div className="cms-field-pair">
				<SwitchField
					path="wisp.proactive.intro"
					optional={false}
					label="Welcome"
					description="A greeting made for each visitor, once a visit, with the how-to on a first visit."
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
			<SwitchField
				path="wisp.proactive.tricks"
				optional={false}
				label="Page tricks"
				description="Offers to explain text the visitor selects, answers about whatever Wisp is dropped on, cheers at the end of a long page, and keeps a few small surprises."
			/>
		</EditorGroup>
	);
}

function DailyLimitsGroup() {
	return (
		<EditorGroup
			title="Daily limits"
			description="These estimates apply only when the server enables Workers AI. The free allowance is shared across the account. Leave hosted inference off to avoid model charges."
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
	);
}

function AnswerFields({ path }: { path: string }) {
	return (
		<>
			<WrappingLineField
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
	const studioOn = useDraftValue<boolean | undefined>("wisp.features.studioVoice") ?? false;
	const cappedDaily = Math.min(Math.max(daily, R.dailyNeurons.min), R.dailyNeurons.max);
	const studioShare = studioOn ? Math.min(Math.max(studio, 0), cappedDaily) : 0;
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
				: ", all in the free voice"}{" "}
			when Workers AI is enabled. On-device speech uses no neurons. When the allowance runs out,
			Wisp can use configured backups, an available device model or its notes.
		</p>
	);
}

const STUDIO_SAMPLE = "/wisp-voice-sample.mp3";

function LocalVoicePreview() {
	const local = useDraftValue<WispLocalVoice | undefined>("wisp.voice.local") ?? D.voice.local;
	const speaker =
		useDraftValue<WispPocketVoice | undefined>("wisp.voice.localSpeaker") ?? D.voice.localSpeaker;
	if (local === "off") return null;
	return (
		<VoicePreview
			key={speaker}
			sample={`/wisp-voices/pocket-${speaker}.mp3`}
			note="A recording of this speaker, with the character and pitch below. Nothing large is downloaded."
		/>
	);
}

function VoicePreview({ sample, note }: { sample: string; note: string }) {
	const character =
		useDraftValue<WispVoiceCharacter | undefined>("wisp.voice.character") ?? D.voice.character;
	const pitch = useDraftValue<number | undefined>("wisp.voice.pitch") ?? D.voice.pitch;
	const [state, setState] = useState<PreviewState>("idle");
	const [player] = useState(() => new VoiceSamplePlayer(sample, setState));
	useEffect(() => () => player.dispose(), [player]);

	return (
		<div className="flex flex-wrap items-center gap-2">
			<Button
				type="button"
				variant="outline"
				size="sm"
				disabled={state === "loading"}
				onClick={() => void player.toggle(character, pitch)}
			>
				{state === "playing" ? "Stop" : "Hear this voice"}
			</Button>
			<p className="m-0 text-[12px] text-muted-foreground" aria-live="polite">
				{state === "failed" ? "The sample couldn't play in this browser." : note}
			</p>
		</div>
	);
}

function SoundBoard() {
	const volume = useDraftValue<number | undefined>("wisp.sounds.volume") ?? D.sounds.volume;
	const [busy, setBusy] = useState(false);
	const [player] = useState(() => new SoundBoardPlayer(setBusy));
	useEffect(() => () => player.dispose(), [player]);

	return (
		<div className="grid gap-3">
			<p className="m-0 text-[13px] font-medium">Preview</p>
			<div className="grid gap-3" role="group" aria-label="Preview Wisp's sounds">
				{PREVIEW_SOUNDS.map(({ title, sounds }) => (
					<div key={title} className="grid gap-1.5">
						<p className="m-0 text-[12px] text-muted-foreground">{title}</p>
						<div className="flex flex-wrap gap-2" role="group" aria-label={`Preview: ${title}`}>
							{sounds.map(({ kind, label }) => (
								<Button
									key={kind}
									type="button"
									variant="outline"
									size="sm"
									disabled={busy}
									onClick={() => void player.play(kind, volume)}
								>
									{label}
								</Button>
							))}
						</div>
					</div>
				))}
			</div>
			<p className="m-0 text-[12px] text-muted-foreground">
				Each play varies a little in pitch and timing, as it does on the site.
				{volume <= 0 ? " Volume is 0, so nothing plays." : ""}
			</p>
		</div>
	);
}
