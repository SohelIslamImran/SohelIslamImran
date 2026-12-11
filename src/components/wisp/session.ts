import type * as Fallback from "../../lib/wisp/fallback";
import {
	CueStream,
	isLikelyEcho,
	isBackchannel,
	isNoiseTranscript,
	taggedReply,
	toSpeechText,
	type Sentence,
} from "../../lib/wisp/markup";
import { allowanceFrom, voiceCommand, type VoiceCommand } from "../../lib/wisp/commands";
import { LISTEN_AGAIN, LISTEN_FIRST, MOMENTS } from "../../lib/wisp/persona";
import {
	WISP_LIMITS,
	type WispAction,
	type WispBrief,
	type WispContext,
	type WispErrorCode,
	type WispEvent,
	type WispHistoryItem,
	type WispMood,
	type WispVoice,
} from "../../lib/wisp/protocol";
import { DEFAULT_WISP_CLIENT_SETTINGS, type WispClientSettings } from "../../lib/wisp/settings";
import {
	FACE_SOUNDS,
	MOOD_REACTIONS,
	REACTION_SOUNDS,
	type FaceName,
	type LifeReaction,
	type SoundDetail,
} from "../../lib/wisp/sound-gate";
import {
	CaptureError,
	WispAudio,
	audioSupported as audioSupportedHere,
	micSupported,
	prefetchSounds,
	probeAutoplay,
	type ChirpKind,
} from "./audio";
import { localVoiceCapable } from "./asset-cache";
import { DeviceVoice, deviceVoiceSupported } from "./device-voice";
import type { BrowserEars } from "./browser-ears";
import type { DeviceBrain } from "./device-brain";
import type * as Ears from "./ears";
import type { LocalEars } from "./local-ears";
import type { LocalVoice, LocalVoiceDiagnostics } from "./local-voice";
import { voiceRateFor } from "./voice-chain";
import { TurnClient, type TurnBody, type TurnOutcome } from "./link";
import type { SpeechTrack, TrackSource } from "./speech-player";
import { CLOSED_MOUTH, type MouthShape } from "./mouth";
import { blend, estimateSeconds } from "../../lib/wisp/speech-plan";
import { recordDeeds } from "./visit";

/**
 * One conversation with Wisp. Owns the microphone, playback, and the turn
 * requests, and turns server events into the snapshot the UI renders.
 *
 * Turn-taking is hands-free: once the visitor taps Wisp and allows the
 * microphone, Wisp listens, answers, and listens again, like a phone call.
 * The browser's own voice detector cuts each utterance; only that audio is
 * sent, as one request, so silence costs nothing. On a short pause the turn
 * is sent early ("eager") and its reply held back; if the visitor carries on,
 * that request is cancelled, and if they have finished, the reply is already
 * on its way.
 *
 * Ears: the server listens first (Whisper large-v3 on Workers AI, or its backup
 * ears once that is spent): it hears accents and names best. On a day it
 * can't, a capable device fetches its own ears (`local-ears.ts`), turns each
 * utterance into words itself, and only the words are sent; an utterance the
 * server turned away is heard again there. Without those, the browser's own
 * speech recognition listens where it exists (`browser-ears.ts`); where that
 * API exists without its service (Brave, de-Googled or headless Chromium), it
 * gives up within seconds and the device's ears take over. Wisp always says
 * whose service hears the visitor. Words heard on the device are flagged
 * `heard`, so the server puts misheard names right ("QNO" → "Kuno",
 * `names.ts`) and shows the visitor what it understood.
 *
 * Asking first: before the browser's own prompt, Wisp asks in words (the
 * consent card) what turns on and what is sent; tapping Wisp means yes.
 *
 * From the moment a reply is committed until it is over (thinking, the
 * pauses between sentences, chirps), nothing is sent unless the detector
 * hears the visitor clearly over Wisp's own voice (barge-in), so Wisp never
 * answers itself or a noise in the room. A barge-in is soft: Wisp pauses and
 * keeps its place. If the words turn out to be noise, or only "go on"
 * ("yeah", "mm-hmm", `isBackchannel`), it nods and carries on from the start
 * of the sentence it was in; real words drop the paused reply. A hidden tab
 * pauses the same way (and frees the microphone) and resumes when it's back.
 *
 * Playback (`speech-player.ts`) is per sentence: a sentence starts once it
 * can play to the end at the rate its audio is being made, running dry is a
 * pause and never its end, and sentences chain on the audio clock, so
 * navigation and spotlights never cut a word short.
 *
 * Voices: once a capable device has fetched it (in the background, after the
 * first tap), the on-device voice (`local-voice.ts`) speaks everything at no
 * AI cost. Otherwise `studio` speech streams from the server while the day's
 * studio share lasts; then the browser's own free voice reads the words; without
 * sound, captions are paced by reading time. When the day's AI allowance is
 * spent, the server answers typed questions from Wisp's notes (no AI); when
 * the server can't be reached at all, the browser's offline notes answer.
 */

export type WispPhase =
	| "closed"
	/** Asking for the microphone. */
	| "waking"
	| "listening"
	/** The visitor is talking. */
	| "hearing"
	| "thinking"
	| "speaking"
	/** Open, microphone off (typing, or rested after a quiet spell). */
	| "idle";

export interface WispSnapshot {
	phase: WispPhase;
	/** Wisp's current line. */
	caption: string;
	/** Changes whenever a new line is shown, for live-region announcements and pop-in. */
	captionId: number;
	/** What the visitor said or typed. */
	visitorLine: string;
	mood: WispMood;
	/** Whether the small text box is showing. */
	typing: boolean;
	micOn: boolean;
	voiceOn: boolean;
	canUseMic: boolean;
	/** Who turns the visitor's speech into words, for the privacy note. */
	heardBy: "device" | "server" | "browser";
	/** The first hello said this visit ("" before it): the privacy note shows beside it. */
	hello: string;
	/** Asking the visitor, in words, whether Wisp may use the microphone (before the browser asks). */
	consent: boolean;
	/** Wisp is fetching its own voice: 0–1 while it downloads, null otherwise. */
	voiceLoad: number | null;
	/** Which voice is saying the current line (null between lines). */
	engine: SpeechEngine | null;
	/** Sound muted by the visitor: lines still show and the mouth still moves. */
	muted: boolean;
	/** Saying a line outside a conversation (the spoken welcome): the mouth follows it. */
	voicing: boolean;
}

/**
 * Who speaks a line: Pocket TTS on the device, the server's studio voice, the
 * browser's own speech synthesis, or no voice (captions paced by reading time).
 */
export type SpeechEngine = "pocket" | "studio" | "browser" | "captions";

/** Everything needed to tell which voice speaks and why (`?wisp-debug`, the console). */
export interface VoiceDiagnostics {
	engine: SpeechEngine | null;
	/** The engine of each line said so far this visit, most recent last. */
	recent: SpeechEngine[];
	pocket: LocalVoiceDiagnostics | { state: "off" | "not requested"; reason?: string };
	crossOriginIsolated: boolean;
	muted: boolean;
	/** Times speech ran dry mid-sentence this visit (each one a stutter heard). */
	stalls: number;
}

const ENGINE_OF: Record<SentenceMode, SpeechEngine> = {
	local: "pocket",
	studio: "studio",
	device: "browser",
	caption: "captions",
};

export interface SessionHooks {
	context: () => WispContext;
	onActions: (actions: WispAction[]) => void;
	onChirp?: (kind: ChirpKind) => void;
	/** The visitor's turn ended and Wisp is about to answer. */
	onHeard?: () => void;
	/** Wisp starts saying a line (for gestures that fit it). */
	onLine?: (text: string, mood: WispMood) => void;
	/** The visitor paused mid-sentence: a small nod says "I'm following". */
	onPause?: () => void;
	/** Wisp stopped to let the visitor talk; `resumed` once it turned out to be nothing. */
	onYield?: (resumed: boolean) => void;
	/** What the visitor said or typed (Wisp listens for a name they offer). */
	onVisitorWords?: (text: string) => void;
	/** The on-device voice is ready: Wisp speaks in its own voice from now on. */
	onVoiceReady?: () => void;
	/**
	 * The visitor said a command ("be quiet", "bye"), not a question, so no
	 * turn is asked for. Afterwards the session listens on (or carries on with
	 * what it was saying) unless the command ended the conversation.
	 */
	onCommand?: (command: VoiceCommand) => void;
	/**
	 * What Wisp says aloud the first time its ears open on this page, composed
	 * for the visitor (`lib/wisp/welcome.ts`). Without one, `LISTEN_FIRST`.
	 */
	hello?: () => string | undefined;
	/**
	 * Whether the visitor has already agreed to the microphone (on this visit
	 * or before, or the browser already allows it). Until then a tap asks first.
	 */
	consented?: () => boolean;
}

type SentenceMode = "studio" | "local" | "device" | "caption";

/**
 * A sentence's place in the reply: waiting for its turn, handed to the
 * speech player (or the browser's voice, or a caption timer), being heard,
 * or over.
 */
type SentenceStatus = "waiting" | "queued" | "playing" | "done";

interface SentenceState {
	index: number;
	text: string;
	mood: WispMood;
	actions: WispAction[];
	mode: SentenceMode;
	status: SentenceStatus;
	/** Shown (and its actions run) once; a resumed sentence isn't shown twice. */
	shown: boolean;
	/** When it was first shown (`performance.now()`), for how long its words stay up. */
	shownAt?: number;
	/** Studio or on-device audio for this sentence. */
	track?: SpeechTrack;
	/** Falls back to another voice if no audio turns up in time. */
	timer?: ReturnType<typeof setTimeout>;
	/**
	 * Shown as words only because Wisp's own voice isn't ready yet: spoken
	 * after all if it is ready by the time this sentence's turn comes.
	 */
	awaitVoice?: boolean;
	/** Held a moment for Wisp's own voice, which was loading from the device. */
	held?: ReturnType<typeof setTimeout>;
	/** Already held once: it goes ahead as words. */
	waited?: boolean;
	/** Wisp's own voice made nothing for it: another voice (or words) only. */
	noLocal?: boolean;
	/**
	 * Its audio stopped part-way (the voice failed or went quiet mid-sentence):
	 * what arrived is played and the whole sentence is shown, so no words are lost.
	 */
	cut?: boolean;
}

interface Reply {
	id: number;
	sentences: Map<number, SentenceState>;
	/** The first sentence that isn't over. */
	cursor: number;
	done: boolean;
	finished: boolean;
	trailing: { after: number; actions: WispAction[] }[];
	said: string[];
	/** Eager replies stay held until the visitor's turn really ends. */
	committed: boolean;
	held: (() => void)[];
	abort: AbortController;
	/** What the visitor typed (for the offline notes if the AI can't answer). */
	question?: string;
	/** What the visitor said, kept so the device can hear it if the server can't today. */
	frames?: Float32Array[];
	/** A thoughtful "hmm" if the first sentence is slow to arrive. */
	hmm?: ReturnType<typeof setTimeout>;
	/** The browser voice or a caption timer for the current sentence. */
	pace?: ReturnType<typeof setTimeout>;
	/** The on-device voice fell far behind real time during this reply. */
	slowLocal?: boolean;
	/** One of Wisp's own lines (a hello, the microphone ask), not an answer: never remembered. */
	scripted?: boolean;
	/** Called once when the reply is over, heard to the end or cut off. */
	onEnd?: () => void;
	/**
	 * No server brain answered and the server sent Wisp's prompt: the device's
	 * own model answers at `done`, and the notes (`notes`) wait in case it can't.
	 */
	brief?: WispBrief;
	notes?: { text: string; mood: WispMood; actions: WispAction[]; voice: WispVoice }[];
	/** The device's own model is answering. */
	thinking?: boolean;
	/** The server failed after some sentences: what was said ends the reply. */
	broken?: boolean;
}

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

/** A reply paused because the visitor may be talking over it. */
interface Suspended {
	reply: Reply;
	/** Gives up on the reply if the visitor's words never settle it. */
	timer: ReturnType<typeof setTimeout>;
	/** Paused by a hidden tab rather than by the visitor's voice. */
	hidden: boolean;
}

const PREROLL_FRAMES = 100; // 2 s before the detector was sure, so first words aren't lost
const KEEP_SILENCE_MS = 200; // trailing silence kept on an utterance
const DEAF_AFTER_SPEECH_MS = 280; // the room's echo of Wisp's last word
const LISTEN_TIMEOUT_MS = 40_000;
/** A sentence whose audio hasn't started this long after its turn falls back to another voice. */
const AUDIO_GRACE_MS = 5_000;
/**
 * Once a sentence's audio has begun, the longest wait for its next piece
 * before the sentence is taken as cut short (a stream or the device voice
 * that stopped mid-sentence without saying so).
 */
const STREAM_STALL_MS = 4_000;
/**
 * The device's own model gets this long for its first words (the first turn
 * also reads Wisp's instructions), then this long between pieces, before the
 * notes answer instead or the reply ends where it got to.
 */
const BRAIN_FIRST_MS = 7_000;
const BRAIN_STALL_MS = 4_000;
/** How far a download must be (voiceLoad, 0–0.85) for Wisp's own voice to take the conversation. */
const POCKET_SOON_LOADED = 0.4;
/**
 * How long a line waits for Wisp's own voice while it loads from the device
 * (a second or two), rather than starting as words only.
 */
const VOICE_WAIT_MS = 2_500;
/** How long the autoplay probe gives a fresh audio context to start running. */
const AUTOPLAY_PROBE_MS = 400;
/** The speech player's turn number for a spoken welcome (no reply has it). */
const WELCOME_TURN = -1;
/** A paused reply waits this long for the visitor's words to settle whether it resumes. */
const SUSPEND_MS = 12_000;
/** After a hidden tab, a reply resumes only if the visitor is back within this. */
const HIDDEN_RESUME_MS = 90_000;
const THINKING_HMM_MS = 1_400; // a reply this slow to start gets a "hmm", so the wait feels like thought
/**
 * Speech waiting on a stopped audio clock (a phone call, Siri, a page Safari
 * suspended) gets this long for it to run again; then the rest of the reply is
 * read by the browser's voice, or shown.
 */
const CLOCK_STALL_MS = 1_500;

/** Set by `local-ears.ts` once a device has loaded its own ears. */
const EARS_READY_KEY = "wisp.localEars.readyFor";

function joinFrames(frames: Float32Array[]): Float32Array {
	const out = new Float32Array(frames.reduce((n, frame) => n + frame.length, 0));
	let at = 0;
	for (const frame of frames) {
		out.set(frame, at);
		at += frame.length;
	}
	return out;
}

function readingMs(text: string) {
	return Math.min(5200, 900 + text.length * 42);
}

const pick = <T>(items: readonly T[]) => items[Math.floor(Math.random() * items.length)]!;

/**
 * Development aid (stripped from production builds): a timeline of what the
 * conversation did, read by the end-to-end checks as `window.__wispTrace`.
 */
function trace(event: string, data: Record<string, unknown> = {}) {
	if (!import.meta.env.DEV) return;
	const log = ((window as unknown as { __wispTrace?: unknown[] }).__wispTrace ??= []);
	log.push({ t: Math.round(performance.now()), event, ...data });
}

export class WispSession {
	#hooks: SessionHooks;
	#listeners = new Set<() => void>();
	#snapshot: WispSnapshot;
	#audio: WispAudio | undefined;
	/** The browser's own voice, for when the studio voice can't speak (CMS `voice.fallback`). */
	#device: DeviceVoice | undefined;
	/** The on-device voice (Pocket TTS), fetched after the first tap when the CMS allows it. */
	#local: LocalVoice | undefined;
	#localRequested = false;
	/** Pocket's code is on its way (`#startLocal`), and whether a cold download is allowed. */
	#localLoading = false;
	#localCold = false;
	/**
	 * The voice this conversation has spoken with. A conversation keeps one
	 * voice: lines it can no longer say in that voice are shown as words.
	 */
	#spokeWith: SentenceMode | null = null;
	/**
	 * The studio voice as the player plans for it. Aura streams 40 ms pieces
	 * at about 1.5× real time (measured through Workers AI), not the 4× once
	 * assumed: with a creature voice playing at 1.24× that margin is thin, so
	 * the real speed is measured on every sentence, and network jitter counts
	 * as a chunk gap.
	 */
	#studio: TrackSource = { speed: 1.5, grain: 0.12 };
	/** A sentence is changing voice: the player's callbacks don't move the reply on meanwhile. */
	#holdAdvance = false;
	/** The spoken welcome was heard (in part, at least): the first tap needs no second hello. */
	#welcomeHeard = false;
	/** A spoken welcome being heard (`announce`). */
	#announcing: SpeechTrack | undefined;
	/** Whether this visit may start audio without a gesture (`probeAutoplay`), once known. */
	#autoplay: Promise<boolean> | undefined;
	/** The engines of the last few lines, for diagnostics. */
	#engines: SpeechEngine[] = [];
	/** The browser's offline notes: fetched with the first question, used only if a turn fails. */
	#fallback: Promise<typeof Fallback | null> | undefined;
	/** The device's own model (desktop Chrome's Gemini Nano) when it is ready, else null. */
	#brain: DeviceBrain | null = null;
	#brainLoad: Promise<DeviceBrain | null> | undefined;
	/** Wisp's instructions from the last brief: the device's model can answer even offline. */
	#briefSystem: string | undefined;
	#client = new TurnClient();
	/** The voice detector and encoder: loaded when Wisp is about to listen (`ears.ts`). */
	#ears: typeof Ears | undefined;
	#earsLoad: Promise<typeof Ears | null> | undefined;
	#vad: InstanceType<typeof Ears.VoiceActivityDetector> | undefined;
	/** The on-device ears (Moonshine or Whistle, per the CMS), fetched after the first tap that opens the microphone. */
	#localEars: LocalEars | undefined;
	#localEarsLoad: Promise<LocalEars | null> | undefined;
	/** Disposed: work still on its way (a module, a model, a timer) lands nowhere. */
	#disposed = false;
	/** The browser's speech recognition: the ears for a day nothing else can listen. */
	#browserEars: BrowserEars | undefined;
	#browserEarsLoad: Promise<BrowserEars | null> | undefined;
	/** The browser's speech service refused to work this visit: the device's ears listen instead. */
	#browserEarsBroken = false;
	/** The hello after the first tap; listening chirps after it, never over it. */
	#hello: Promise<unknown> = Promise.resolve();
	/** Bumped per utterance heard on the device, so a stale one is dropped. */
	#heardTicket = 0;
	#reply: Reply | undefined;
	#suspended: Suspended | undefined;
	#replyIds = 0;
	/** The visitor's usual speaking level (dBFS), to tell a whisper from a shout. */
	#voiceDb: number | undefined;
	#history: WispHistoryItem[] = [];
	#listening = false;
	#bargedIn = false;
	#deafUntil = 0;
	#preroll: Float32Array[] = [];
	#utterance: Float32Array[] | undefined;
	#inputDb = -120;
	#listenTimer: ReturnType<typeof setTimeout> | undefined;
	#listenedBefore = false;
	#answers = 0;
	/** Set when the day's allowance (site-wide or this visitor's) is spent: typed questions, notes only. */
	#offline: "budget" | "visitor_limit" | undefined;
	/** Whether Wisp has explained why it can't listen today (said once, not on every tap). */
	#offlineExplained = false;
	#explainAfterReply = false;
	#settings: WispClientSettings = DEFAULT_WISP_CLIENT_SETTINGS;
	/** Agreed to the microphone on this visit (the consent card). */
	#consented = false;
	/** The audio clock stopped and didn't come back in time: speech skips the player until it runs. */
	#clockStopped = false;
	#stallTimer: ReturnType<typeof setTimeout> | undefined;

	constructor(hooks: SessionHooks) {
		this.#hooks = hooks;
		this.#snapshot = {
			phase: "closed",
			caption: "",
			captionId: 0,
			visitorLine: "",
			mood: "neutral",
			typing: false,
			micOn: false,
			voiceOn: false,
			canUseMic: micSupported(),
			heardBy: "server",
			hello: "",
			consent: false,
			voiceLoad: null,
			engine: null,
			muted: false,
			voicing: false,
		};
	}

	subscribe = (listener: () => void) => {
		this.#listeners.add(listener);
		return () => this.#listeners.delete(listener);
	};

	getSnapshot = () => this.#snapshot;

	#set(patch: Partial<WispSnapshot>) {
		if (import.meta.env.DEV && patch.phase && patch.phase !== this.#snapshot.phase) {
			trace("phase", { phase: patch.phase });
		}
		this.#snapshot = { ...this.#snapshot, ...patch };
		// The engine names the voice of the line being spoken, and nothing else.
		if (this.#snapshot.phase !== "speaking" && this.#snapshot.engine) {
			this.#snapshot = { ...this.#snapshot, engine: null };
		}
		for (const listener of this.#listeners) listener();
	}

	#say(caption: string, patch: Partial<WispSnapshot> = {}) {
		this.#set({ caption, captionId: this.#snapshot.captionId + 1, ...patch });
	}

	/** Settings from the CMS: sounds, voice pitch, and whether the microphone is offered. */
	configure(settings: WispClientSettings) {
		this.#settings = settings;
		// Today's allowance was already spent when the page loaded: start on typing and notes.
		if (settings.resting && !this.#offline) this.#offline = "budget";
		this.#applySound();
		if (!settings.features.voiceInput) this.#set({ canUseMic: false });
	}

	#applySound() {
		if (!this.#audio) return;
		this.#audio.setVolume(this.#settings.sounds.enabled ? this.#settings.sounds.volume : 0);
		this.#audio.setMuted(this.#snapshot.muted);
		const { character, pitch } = this.#settings.voice;
		this.#audio.setVoice(character, voiceRateFor(character, pitch));
	}

	setMicPermission(state: PermissionState) {
		if (state === "denied" || !this.#settings.features.voiceInput) this.#set({ canUseMic: false });
		else if (micSupported()) this.#set({ canUseMic: true });
	}

	/** Answers heard to the end this visit (Wisp's own hellos and asks don't count). */
	get answers(): number {
		return this.#answers;
	}

	/**
	 * Wisp is in the middle of an answer: committed and not yet over, or paused
	 * while the visitor may be talking over it (it may still carry on).
	 */
	get replying(): boolean {
		const reply = this.#reply;
		return (!!reply?.committed && !reply.finished) || !!this.#suspended;
	}

	/** 0–1 output level for the glow and aurora. */
	get outputLevel(): number {
		if (this.#audio?.speaking) return Math.min(1, this.#audio.level() * 4.5);
		return this.#device?.level(performance.now()) ?? 0;
	}

	/**
	 * The mouth, read from the speech itself: how open (loudness), how wide
	 * ("ee", bright sound) or round ("oo", dark sound). Studio and on-device
	 * speech are measured on the voice's own path, so chirps don't move it;
	 * the browser's voice can't be measured, so its word boundaries drive it.
	 */
	get mouthShape(): MouthShape {
		if (this.#audio?.speaking) return this.#audio.mouth();
		return this.#device?.mouth(performance.now()) ?? CLOSED_MOUTH;
	}

	get diagnostics(): VoiceDiagnostics {
		const local = this.#local;
		const allowed = this.#settings.voice.local === "pocket";
		return {
			engine: this.#snapshot.engine,
			recent: [...this.#engines],
			pocket: local
				? local.diagnostics
				: { state: allowed ? "not requested" : "off", ...(!allowed && { reason: "CMS" }) },
			crossOriginIsolated: typeof crossOriginIsolated !== "undefined" && crossOriginIsolated,
			muted: this.#snapshot.muted,
			stalls: this.#audio?.player.stalls ?? 0,
		};
	}

	/** Mutes or unmutes Wisp's sound. Speech still plays silently, so lines and the mouth keep time. */
	setMuted(muted: boolean) {
		// A welcome is a greeting, not a reply: muted, it ends rather than going silent.
		if (muted) this.#endAnnounce();
		this.#set({ muted });
		this.#audio?.setMuted(muted);
		this.#device?.setMuted(muted);
	}

	/** 0–1 microphone level for the listening ripples. */
	get inputLevel(): number {
		if (!this.#listening) return 0;
		return Math.max(0, Math.min(1, (this.#inputDb + 60) / 40));
	}

	/**
	 * Plays a sound only once the visitor has chosen sound (their first tap on
	 * Wisp) and the CMS allows it. The current mood colours it; `detail` places
	 * it by Wisp's spot on screen and sizes it by how hard it moved.
	 */
	chirp(kind: ChirpKind, detail?: SoundDetail): boolean {
		if (!this.#snapshot.voiceOn || !this.#settings.sounds.enabled) return false;
		const speaking = !!this.#audio?.speaking || !!this.#device?.speaking;
		const played = !!this.#audio?.chirp(kind, {
			mood: this.#snapshot.mood,
			speaking,
			pan: detail?.pan,
			strength: detail?.strength,
		});
		if (played) this.#hooks.onChirp?.(kind);
		return played;
	}

	/** A life-engine reaction (hover, petting, a toss, a hop…), voiced if the settings allow. */
	react(reaction: LifeReaction, detail?: SoundDetail): boolean {
		const sounds = this.#settings.sounds;
		if (reaction === "hover" && !sounds.hover) return false;
		if ((reaction === "pet" || reaction === "purr") && !sounds.petting) return false;
		if (MOOD_REACTIONS.has(reaction) && !sounds.moods) return false;
		// Try each sound in a random order, so one cooling down doesn't silence the reaction.
		const options = [...(REACTION_SOUNDS[reaction] as readonly ChirpKind[])];
		while (options.length) {
			const [kind] = options.splice(Math.floor(Math.random() * options.length), 1);
			if (this.chirp(kind!, detail)) return true;
		}
		return false;
	}

	/** Wisp's face just changed: a tiny blip shaped like the new one. */
	express(face: FaceName): boolean {
		if (!this.#settings.sounds.expressions) return false;
		const kind = FACE_SOUNDS[face];
		return !!kind && this.chirp(kind);
	}

	/**
	 * Look-to-talk: the visitor rested on Wisp, and the controller has checked
	 * they opted in with a tap on an earlier visit. Opens the microphone only if
	 * the browser lets sound start without a tap right now; otherwise returns
	 * false so Wisp can invite a tap instead.
	 */
	async listenByLook(): Promise<boolean> {
		if (!this.canListenByLook() || this.#snapshot.phase !== "closed" || !audioSupportedHere()) {
			return false;
		}
		if (!this.#audio) {
			this.#audio = this.#createAudio();
			this.#applySound();
		}
		const audio = this.#audio;
		// Without permission to play, Chrome leaves resume() pending rather than failing it.
		await Promise.race([
			audio.resume().catch(() => {}),
			new Promise((resolve) => setTimeout(resolve, 400)),
		]);
		if (this.#disposed || audio !== this.#audio) return false;
		if (audio.ctx.state !== "running" || this.#snapshot.phase !== "closed") return false;
		await this.talk();
		return true;
	}

	/** The visitor looks about to talk to Wisp: warm up the bot check so the first turn is quick. */
	prepare() {
		this.#client.prepare();
		void this.#loadBrain();
		if (this.#settings.sounds.enabled) void prefetchSounds();
		if (this.#settings.features.voiceInput && this.#snapshot.canUseMic) {
			void this.#loadEars();
			if (this.#useBrowserEars()) void this.#loadBrowserEars();
		}
	}

	/** The server can turn audio into words: today's allowance lasts, or its backup ears are set up. */
	#serverListens(): boolean {
		return !this.#offline || (this.#offline === "budget" && !!this.#settings.backupEars);
	}

	/** The microphone path has ears: the server's, or the device's own (ready or on the way). */
	#micCanHear(): boolean {
		const local = this.#localEars;
		if (this.#serverListens() || local?.ready || local?.coming) return true;
		if (local || !this.#settings.features.deviceEars) return false;
		// Not fetched yet: a device that loaded them before will again; others may be able to.
		return true;
	}

	#browserEarsSupported(): boolean {
		return (
			this.#settings.features.browserEars &&
			typeof window !== "undefined" &&
			("SpeechRecognition" in window || "webkitSpeechRecognition" in window)
		);
	}

	/** Nothing better can listen today, but the browser can. */
	#useBrowserEars(): boolean {
		if (
			this.#browserEarsBroken ||
			this.#serverListens() ||
			this.#localEars?.ready ||
			!this.#browserEarsSupported()
		) {
			return false;
		}
		return !this.#earsCached();
	}

	/** The device loaded its own ears on an earlier visit, so they'll load from disk. */
	#earsCached(): boolean {
		if (!this.#settings.features.deviceEars) return false;
		try {
			// Versions start with the model's name ("moonshine-…", "whistle-…"): a switch in the CMS
			// means the other model, not yet on this device.
			const version = localStorage.getItem(EARS_READY_KEY);
			return !!version?.startsWith(`${this.#settings.features.deviceEarsModel}-`);
		} catch {
			return false;
		}
	}

	/**
	 * Look to talk opens the microphone without a tap, so only where it can hear:
	 * the server's ears, or the device's own (ready, or loaded on an earlier visit).
	 * Never the browser's: they need a tap on some browsers.
	 */
	canListenByLook(): boolean {
		if (!this.#settings.features.voiceInput || !this.#snapshot.canUseMic) return false;
		if (this.#offline === "visitor_limit") return false;
		return this.#serverListens() || !!this.#localEars?.ready || this.#earsCached();
	}

	/** Whether Wisp can listen today at all (the intro's invitation, the tap's first move). */
	canListen(): boolean {
		const { voiceInput } = this.#settings.features;
		if (!voiceInput || !this.#snapshot.canUseMic || this.#offline === "visitor_limit") return false;
		return this.#micCanHear() || this.#browserEarsSupported();
	}

	/**
	 * The device's own model, only if it is already on the device: Wisp never
	 * starts its download. Checked once a visit, on interest.
	 */
	#loadBrain(): Promise<DeviceBrain | null> {
		if (
			!this.#settings.features.deviceBrain ||
			typeof self === "undefined" ||
			!("LanguageModel" in self)
		) {
			return Promise.resolve(null);
		}
		this.#brainLoad ??= import("./device-brain")
			.then(({ DeviceBrain }) => DeviceBrain.find())
			.then(
				(brain) => {
					if (this.#disposed) {
						brain?.dispose();
						return null;
					}
					if (brain) trace("brain", { device: true });
					return (this.#brain = brain);
				},
				() => {
					this.#brainLoad = undefined;
					return null;
				},
			);
		return this.#brainLoad;
	}

	#loadEars(): Promise<typeof Ears | null> {
		this.#earsLoad ??= import("./ears").then(
			(ears) => {
				this.#ears = ears;
				this.#vad = new ears.VoiceActivityDetector();
				return ears;
			},
			() => {
				// Offline or a new deploy: try again next time.
				this.#earsLoad = undefined;
				return null;
			},
		);
		return this.#earsLoad;
	}

	#loadLocalEars(): Promise<LocalEars | null> {
		const { deviceEars, voiceInput } = this.#settings.features;
		if (this.#disposed || !deviceEars || !voiceInput) return Promise.resolve(null);
		this.#localEarsLoad ??= import("./local-ears").then(
			({ LocalEars }) => {
				// Gone while the code came: never start a model download for nobody.
				if (this.#disposed) return null;
				const ears = new LocalEars(this.#settings.features.deviceEarsModel);
				this.#localEars = ears;
				void ears.prepare();
				return ears;
			},
			() => {
				this.#localEarsLoad = undefined;
				return null;
			},
		);
		return this.#localEarsLoad;
	}

	#loadBrowserEars(): Promise<BrowserEars | null> {
		this.#browserEarsLoad ??= import("./browser-ears").then(
			({ BrowserEars }) =>
				this.#disposed
					? null
					: (this.#browserEars = new BrowserEars({
							onSpeech: () => this.#hearing(),
							onInterim: (text) => {
								if (this.#listening) this.#set({ phase: "hearing", visitorLine: text });
							},
							onHeard: (text) => this.#heardWords(text),
							onQuiet: () => this.#listenAgainInBrowser(),
							onRefused: (reason) => {
								this.#stopListening();
								trace("browser-ears", { refused: reason });
								// No speech service here: the device's own ears take over, for good this visit.
								if (reason === "unavailable" && this.#settings.features.deviceEars && this.#audio) {
									this.#browserEarsBroken = true;
									void this.#listenWithMic(false);
									return;
								}
								this.#say(MOMENTS.noMic, {
									phase: "idle",
									typing: true,
									mood: "sad",
									visitorLine: "",
								});
							},
						})),
			() => {
				this.#browserEarsLoad = undefined;
				return null;
			},
		);
		return this.#browserEarsLoad;
	}

	// ── Visitor actions ────────────────────────────────────────────────────

	/** Tap on Wisp: start (or resume) talking. Must run inside the tap handler. */
	async talk(): Promise<void> {
		const first = this.#snapshot.phase === "closed";
		this.#endAnnounce();
		this.#enableSound();
		if (this.#offline && !this.canListen()) {
			// Listening needs the AI too, so today it's typing. Explain once, then just open the box.
			const explained = this.#offlineExplained;
			this.#offlineExplained = true;
			this.#say(explained ? MOMENTS.typing : this.#offlineLine(), {
				phase: "idle",
				typing: true,
				mood: explained ? "curious" : "sleepy",
			});
			return;
		}
		// Ask in words before the browser's own prompt, once: what turns on, and what is sent.
		if (this.#snapshot.canUseMic && !this.#consented && !(this.#hooks.consented?.() ?? true)) {
			void this.#client.ensurePass();
			this.#set({ phase: "idle", consent: true, typing: false });
			this.#sayAloud(MOMENTS.askMic, "shy");
			return;
		}
		this.#set({ consent: false });
		// Start the bot check while the permission prompt is open.
		void this.#client.ensurePass();
		if (this.#reply?.scripted) this.#dropReply();
		if (this.#snapshot.canUseMic && this.#useBrowserEars()) {
			await this.#listenWithBrowser();
			// Next time, perhaps, this device hears on its own.
			void this.#loadLocalEars();
			return;
		}
		await this.#listenWithMic(first);
	}

	/** Listens through Wisp's own microphone path: the server's ears, or the device's. */
	async #listenWithMic(first: boolean) {
		const audio = this.#audio;
		if (!this.#snapshot.canUseMic || !audio) {
			this.#set({ phase: "idle", typing: true });
			if (first) this.#say(MOMENTS.noMic);
			return;
		}
		this.#set({ phase: "waking", typing: false, visitorLine: "", mood: "curious" });
		const ears = this.#loadEars();
		try {
			await audio.startMic();
		} catch (error) {
			// Refused, or no microphone: typing from now on. Only Wisp's own capture failing to
			// start (its worklet didn't load, like the ears below) is worth another tap.
			const refused = !(error instanceof CaptureError);
			if (refused) this.#set({ canUseMic: false });
			// Closed (or switched to typing) while the browser asked: nothing more to say.
			if (this.#snapshot.phase === "waking") {
				const line = refused ? MOMENTS.micDenied : MOMENTS.offline;
				this.#say(line, { phase: "idle", typing: true, mood: "sad" });
			}
			return;
		}
		if (!(await ears)) {
			this.#audio?.stopMic();
			if (this.#snapshot.phase === "waking") {
				this.#say(MOMENTS.offline, { phase: "idle", typing: true, mood: "sad" });
			}
			return;
		}
		// Closed (or switched to typing) while the permission prompt was open: never keep the mic.
		if (this.#snapshot.phase !== "waking") {
			this.#audio?.stopMic();
			return;
		}
		// On a day the server can't listen, the device's own ears download in the background.
		if (!this.#serverListens()) void this.#loadLocalEars();
		this.#startListening(true);
	}

	/** The visitor agreed to the microphone on the consent card. Must run inside that tap. */
	consent(): Promise<void> {
		this.#consented = true;
		return this.talk();
	}

	/** The visitor chose typing on the consent card. */
	declineMic() {
		this.showTyping();
	}

	/**
	 * Tap while listening: rest the microphone, keep the conversation open, and
	 * offer the text box, the only way to type on a phone without a keyboard.
	 */
	stopListening() {
		this.#stopListening();
		if (this.#snapshot.phase === "listening" || this.#snapshot.phase === "hearing") {
			this.#say(MOMENTS.restedMic, {
				phase: "idle",
				visitorLine: "",
				typing: true,
				mood: "neutral",
			});
		}
	}

	/** Cut Wisp off on purpose (a tap, Escape, or a new question). */
	interrupt(): boolean {
		this.#discardSuspended();
		this.#endAnnounce();
		const reply = this.#reply;
		if (!reply || reply.finished || !reply.committed) return false;
		this.#dropReply();
		this.chirp("heard");
		this.#set({ phase: this.#listening ? "listening" : "idle" });
		if (this.#listening) this.#armListenTimer();
		this.#listenAgainInBrowser();
		return true;
	}

	/**
	 * Someone may be talking over Wisp: it stops at once, as a person would,
	 * but keeps its place. Real words drop the reply (`#discardSuspended`);
	 * a cough, a door, or its own echo resume it (`#resumeSuspended`).
	 */
	#suspend(hidden = false): boolean {
		const reply = this.#reply;
		if (!reply || reply.finished || !reply.committed) return false;
		trace("suspend", { turn: reply.id, hidden });
		this.#discardSuspended();
		this.#audio?.player.pause();
		// Lowered under the visitor's voice: back to full for whatever plays next.
		this.#audio?.duck(false);
		this.#device?.stop();
		clearTimeout(reply.pace);
		reply.pace = undefined;
		// The browser voice and captions can't resume mid-sentence: they start the sentence again.
		for (const sentence of reply.sentences.values()) {
			if (
				sentence.status !== "done" &&
				(sentence.mode === "device" || sentence.mode === "caption")
			) {
				sentence.status = "waiting";
			}
		}
		clearTimeout(reply.hmm);
		this.#reply = undefined;
		this.#suspended = {
			reply,
			hidden,
			timer: setTimeout(() => this.#discardSuspended(), hidden ? HIDDEN_RESUME_MS : SUSPEND_MS),
		};
		if (!hidden) this.#hooks.onYield?.(false);
		return true;
	}

	/** What Wisp had said of the reply it paused for the visitor, as far as it got. */
	#pausedWords(): string {
		return this.#suspended?.reply.said.join(" ") ?? "";
	}

	/** It was nothing: carry on from the start of the sentence Wisp was in. */
	#resumeSuspended(): boolean {
		const held = this.#suspended;
		if (!held || this.#reply) return false;
		clearTimeout(held.timer);
		this.#suspended = undefined;
		const { reply } = held;
		if (reply.finished) return false;
		trace("resume", { turn: reply.id });
		this.#reply = reply;
		this.#bargedIn = false;
		// Everything not yet heard goes back in line; the player may have been cleared meanwhile.
		for (const sentence of reply.sentences.values()) {
			if (sentence.status === "queued" || sentence.status === "playing")
				sentence.status = "waiting";
		}
		const current = reply.sentences.get(reply.cursor);
		this.#set({ phase: current?.shown ? "speaking" : "thinking", visitorLine: "" });
		if (!held.hidden) this.#hooks.onYield?.(true);
		this.#audio?.player.resume();
		this.#advance();
		return true;
	}

	/** The visitor really did say something new: the paused reply is over. */
	#discardSuspended() {
		const held = this.#suspended;
		if (!held) return;
		trace("discard", { turn: held.reply.id });
		clearTimeout(held.timer);
		this.#suspended = undefined;
		const current = this.#reply;
		this.#reply = held.reply;
		this.#dropReply(true);
		this.#reply = current;
	}

	/**
	 * A typed question, or one asked on the visitor's behalf when they tap a
	 * thought. `voice` (only from a tap) lets Wisp answer out loud.
	 */
	async ask(text: string, options: { voice?: boolean } = {}) {
		const question = text.trim().slice(0, WISP_LIMITS.textChars);
		if (!question) return;
		this.interrupt();
		if (options.voice) this.#enableSound();
		this.#hooks.onVisitorWords?.(question);
		this.#remember({ role: "visitor", text: question });
		this.#fallback ??= import("../../lib/wisp/fallback").catch(() => null);
		void this.#loadBrain();
		// Even on a day without AI, the server answers from Wisp's notes (published content and
		// the owner's knowledge), which know far more than the browser's offline notes.
		this.#set({ phase: "thinking", visitorLine: question, mood: "thinking" });
		this.#startTurn({ text: question }, true, question);
	}

	showTyping() {
		if (this.#snapshot.phase === "closed" || this.#snapshot.consent) {
			this.#say(MOMENTS.typing, { phase: "idle" });
		}
		this.#set({ typing: true, consent: false });
	}

	/** The page changed. Context travels with each turn, so there is nothing to send. */
	updateContext() {}

	/**
	 * The tab was hidden: stop talking and listening at once. The reply keeps
	 * its place, so a visitor who comes back soon hears the rest.
	 */
	pause() {
		this.#endAnnounce();
		if (this.#snapshot.phase === "closed") return;
		const kept = this.#suspend(true);
		if (!kept) this.#dropReply();
		this.#stopListening();
		this.#set({ phase: "idle", visitorLine: "" });
	}

	/** The tab is visible again: finish what Wisp was saying, if it was cut off by the tab. */
	unpause() {
		if (this.#suspended?.hidden && this.#snapshot.phase !== "closed") {
			void this.#audio?.resume().catch(() => {});
			this.#resumeSuspended();
		}
	}

	close() {
		this.#discardSuspended();
		this.#endAnnounce();
		this.#dropReply();
		this.#spokeWith = null;
		// The microphone it would have explained is closed anyway.
		this.#explainAfterReply = false;
		this.#set({ consent: false });
		this.#stopListening();
		this.#set({
			phase: "closed",
			caption: "",
			visitorLine: "",
			mood: "neutral",
			typing: false,
		});
	}

	dispose() {
		this.#disposed = true;
		this.close();
		clearTimeout(this.#stallTimer);
		this.#stallTimer = undefined;
		this.#device?.dispose();
		this.#device = undefined;
		this.#local?.dispose();
		this.#local = undefined;
		this.#localEars?.dispose();
		this.#localEars = undefined;
		this.#audio?.dispose();
		this.#audio = undefined;
		this.#brain?.dispose();
		this.#brain = null;
		this.#listeners.clear();
	}

	// ── Sound ──────────────────────────────────────────────────────────────

	/** Runs inside a tap: unlocks audio output and the device voice. */
	#enableSound() {
		if (audioSupportedHere()) {
			if (!this.#audio) {
				this.#audio = this.#createAudio();
				this.#applySound();
			}
		}
		if (!this.#device && deviceVoiceSupported()) {
			this.#device = new DeviceVoice();
			this.#device.setMuted(this.#snapshot.muted);
			this.#device.prime();
		}
		this.#ensureLocal();
		const first = !this.#snapshot.voiceOn;
		if (first) this.#set({ voiceOn: true });
		// The tap that turns sound on is answered with a hello: Wisp heard the visitor arrive.
		this.#hello = (this.#audio?.resume() ?? Promise.resolve())
			.then(() => this.#audio?.soundsReady)
			.then(() => first && this.chirp("hello"))
			.catch(() => {});
	}

	/**
	 * After the first tap: fetch the on-device voice in the background, when
	 * the CMS allows it and the device can run it (unless `prepareVoice` began
	 * already). Until it's ready, Wisp's lines show as words; where it can't
	 * run, the studio and browser voices speak.
	 */
	#ensureLocal() {
		if (this.#localRequested || !this.#audio || this.#settings.voice.local !== "pocket") return;
		this.#localRequested = true;
		// Just after the hello chirp, so the two don't compete for the tap's first moment.
		setTimeout(() => this.#startLocal(true), this.#local || this.#localLoading ? 0 : 400);
	}

	/**
	 * Wisp's own voice before any tap. On arrival it loads only if it is
	 * already on this device, or the connection is plainly fast and roomy
	 * (`arrivalDownloadAllowed`); once the visitor shows interest (the pointer
	 * on Wisp, focus), whenever the device can run it. Its download and its
	 * work (a worker) never touch the page's main thread for long.
	 */
	prepareVoice(trigger: "arrival" | "intent") {
		if (this.#disposed || this.#settings.voice.local !== "pocket") return;
		this.#startLocal(trigger === "intent");
	}

	#startLocal(cold: boolean) {
		this.#localCold ||= cold;
		if (this.#local) {
			void this.#local.prepare({ cold: this.#localCold });
			return;
		}
		if (this.#localLoading) return;
		this.#localLoading = true;
		const speaker = this.#settings.voice.localSpeaker;
		void import("./local-voice")
			.then(({ LocalVoice }) => {
				if (this.#disposed || this.#local) return;
				const local = new LocalVoice(speaker);
				this.#local = local;
				// Download is most of the wait; loading and warming up are the rest.
				local.onProgress = (fraction) => this.#set({ voiceLoad: Math.min(0.85, fraction * 0.85) });
				local.onStateChange = (state) => this.#onLocalState(state);
				return local.prepare({ cold: this.#localCold });
			})
			.catch(() => {})
			.finally(() => {
				this.#localLoading = false;
			});
	}

	/**
	 * Whether Wisp's own voice will speak this conversation: it is ready, on
	 * its way, or not yet tried on a device that can run it. Then no other
	 * voice starts meanwhile (Wisp never changes voice mid-conversation): its
	 * lines show as words until it is ready.
	 */
	#pocketPossible(): boolean {
		if (this.#settings.voice.local !== "pocket") return false;
		const state = this.#local?.state;
		if (state === "failed" || state === "slow" || state === "unsupported") return false;
		if (state) return true;
		return localVoiceCapable();
	}

	/**
	 * Wisp's own voice will speak this conversation: it is ready, loading from
	 * the device, or most of the way downloaded. Further off (a download just
	 * begun on a slow line), the studio voice takes this conversation rather
	 * than leave it in words for minutes, and Wisp's own voice the next.
	 */
	#pocketSoon(): boolean {
		if (this.#localReady()) return true;
		if (!this.#pocketPossible()) return false;
		const state = this.#local?.state;
		if (state === "loading") return true;
		return state === "downloading" && (this.#snapshot.voiceLoad ?? 0) >= POCKET_SOON_LOADED;
	}

	/**
	 * Whether this visit may play sound before the visitor's first gesture
	 * (the browser's autoplay policy, which a site the visitor uses a lot, or
	 * has allowed, may grant). Asked once: where the browser says, it is
	 * believed; elsewhere a fresh audio context is given a moment to start.
	 */
	probeAutoplay(): Promise<boolean> {
		this.#autoplay ??= probeAutoplay(AUTOPLAY_PROBE_MS);
		return this.#autoplay;
	}

	/**
	 * Resolves true once Wisp's own voice is ready, waiting up to `ms` while it
	 * is on its way (loading from the device, or downloading); false at once
	 * when it isn't coming.
	 */
	voiceWithin(ms: number): Promise<boolean> {
		const until = performance.now() + ms;
		return new Promise((resolve) => {
			const check = () => {
				if (this.#disposed) return resolve(false);
				if (this.#local?.ready) return resolve(true);
				if (!this.voiceComing || performance.now() >= until) return resolve(false);
				setTimeout(check, 100);
			};
			check();
		});
	}

	/**
	 * Says one of Wisp's lines aloud without opening a conversation (the
	 * welcome), in its own voice only, and only when that is ready, sound is
	 * on, and the browser allows it now. Resolves with whether it was heard.
	 * A tap, a word or mute cuts it off.
	 */
	async announce(text: string): Promise<boolean> {
		const local = this.#local;
		if (!local?.ready || this.#snapshot.muted || this.#snapshot.phase !== "closed") return false;
		if (document.visibilityState !== "visible") return false;
		if (!this.#audio) {
			if (!(await this.probeAutoplay()) || !audioSupportedHere()) return false;
			if (!this.#audio) {
				this.#audio = this.#createAudio();
				this.#applySound();
			}
		}
		const audio = this.#audio;
		await audio.resume().catch(() => {});
		// Everything may have changed while the browser was asked.
		const still = () =>
			this.#snapshot.phase === "closed" &&
			!this.#snapshot.muted &&
			document.visibilityState === "visible" &&
			!this.#announcing;
		if (!audio.running || !still()) return false;
		const spoken = toSpeechText(text);
		const track = audio.player.track(
			WELCOME_TURN,
			0,
			estimateSeconds(spoken, local.charsPerSecond),
			local,
		);
		this.#announcing = track;
		trace("announce", { chars: spoken.length });
		this.#set({ voicing: true });
		audio.player.play(track);
		const { ok } = await local.speak(spoken, (samples, rate) => {
			if (this.#announcing === track) audio.pushSamples(track, samples, rate);
		});
		if (this.#announcing !== track) return ok;
		if (track.hasAudio) track.finish();
		else this.#endAnnounce();
		// Heard to its end (or cut off): the mouth closes with the last sound.
		const until = Date.now() + (track.duration ?? 0) * 1000 + 15_000;
		const settle = () => {
			if (this.#announcing !== track) return;
			if (!audio.speaking || Date.now() > until) this.#endAnnounce();
			else setTimeout(settle, 120);
		};
		setTimeout(settle, 200);
		return ok;
	}

	/** Cuts off a spoken welcome (a tap, a word, mute, close). */
	#endAnnounce() {
		const track = this.#announcing;
		if (!track) return;
		// Heard if any of it sounded, judged on the audio clock (not a timer).
		if (this.#audio?.player.heard(track)) this.#welcomeHeard = true;
		this.#announcing = undefined;
		this.#audio?.player.cancel(track);
		this.#local?.stop();
		this.#set({ voicing: false });
	}

	/** Pocket's lifecycle: said in the console, so which voice speaks is never a guess. */
	#onLocalState(state: LocalVoice["state"]) {
		const local = this.#local;
		if (!local) return;
		const info = local.diagnostics;
		trace("pocket", { ...info });
		const detail =
			state === "ready"
				? `ready in ${info.readyMs} ms (${info.cached ? "from cache" : "downloaded"}, ${info.threads} thread${info.threads === 1 ? "" : "s"}, ${info.speed}× real time)`
				: info.reason
					? `${state}: ${info.reason}`
					: state;
		console.info(`Wisp voice · Pocket TTS ${detail}`);
		if (state === "downloading") return;
		if (state === "loading") {
			// Downloaded, or on the device already: the runtime starts (about a second from cache).
			this.#set({ voiceLoad: Math.max(this.#snapshot.voiceLoad ?? 0, 0.6) });
			return;
		}
		this.#set({ voiceLoad: null });
		if (state === "deferred") return;
		if (state === "ready") this.#hooks.onVoiceReady?.();
		// Lines waiting for Wisp's own voice: spoken now, or (it can't run here) shown as words.
		const reply = this.#reply;
		if (reply && !reply.finished) {
			for (const sentence of reply.sentences.values()) {
				clearTimeout(sentence.held);
				sentence.held = undefined;
				sentence.waited = true;
				if (state !== "ready" || sentence.status !== "waiting") continue;
				if (sentence.mode === "device" || (sentence.mode === "caption" && sentence.awaitVoice))
					this.#toLocal(reply, sentence);
			}
			this.#advance();
		}
	}

	/** Moves a sentence that hasn't started from the browser's voice to Pocket. */
	#toLocal(reply: Reply, sentence: SentenceState) {
		const audio = this.#audio;
		const local = this.#local;
		if (!audio || !local || !this.#localReady() || sentence.noLocal) return;
		if (this.#spokeWith && this.#spokeWith !== "local") return;
		trace("upgrade", { turn: reply.id, index: sentence.index });
		sentence.mode = "local";
		sentence.track = audio.player.track(
			reply.id,
			sentence.index,
			estimateSeconds(toSpeechText(sentence.text), local.charsPerSecond),
			local,
		);
		this.#speakLocal(reply, sentence);
	}

	/** Wisp's own voice is on its way (about to load, downloading or loading), not ready yet. */
	get voiceComing(): boolean {
		const state = this.#local?.state;
		return this.#localLoading || state === "idle" || state === "downloading" || state === "loading";
	}

	/** Wisp's own voice (on this device) is loaded: it can speak as soon as sound may play. */
	get voiceReady(): boolean {
		return !!this.#local?.ready;
	}

	/** Whether the on-device voice can speak right now (its audio clock runs, or may). */
	#localReady(): boolean {
		return !!this.#local?.ready && !!this.#audio && this.#snapshot.voiceOn && !this.#clockStopped;
	}

	#createAudio(): WispAudio {
		const audio = new WispAudio();
		audio.onFrame = (frame, output) => this.#onFrame(frame, output);
		audio.onRunningChange = (running) => this.#onClock(running);
		audio.onMicEnded = () => {
			// Unplugged or revoked: rest the ears, as a tap would, rather than listen to nothing.
			trace("mic-ended");
			if (this.#listening && this.#snapshot.heardBy !== "browser") this.stopListening();
		};
		const player = audio.player;
		player.onTrackStart = (track) => {
			trace("track-start", { turn: track.turn, index: track.index, have: track.duration });
			const sentence = this.#sentenceFor(track);
			if (!sentence || sentence.status === "done") return;
			sentence.status = "playing";
			this.#showSentence(sentence);
		};
		player.onTrackEnd = (track) => {
			trace("track-end", {
				turn: track.turn,
				index: track.index,
				seconds: Number(track.duration.toFixed(2)),
				complete: track.complete,
			});
			const sentence = this.#sentenceFor(track);
			this.#deafUntil = performance.now() + DEAF_AFTER_SPEECH_MS;
			// Its audio broke off: its words stay on screen long enough to be read.
			const reply = this.#reply;
			const left =
				sentence?.cut && sentence.shownAt !== undefined
					? readingMs(sentence.text) - (performance.now() - sentence.shownAt)
					: 0;
			if (sentence && reply && left > 0) {
				clearTimeout(reply.pace);
				reply.pace = setTimeout(() => {
					reply.pace = undefined;
					if (this.#reply !== reply || sentence.status !== "playing") return;
					sentence.status = "done";
					this.#advance();
				}, left);
				return;
			}
			if (sentence) sentence.status = "done";
			this.#advance();
		};
		player.onStall = (track) => {
			trace("stall", { turn: track.turn, index: track.index, have: track.duration });
		};
		player.onIdle = () => {
			audio.duck(false);
			this.#deafUntil = performance.now() + DEAF_AFTER_SPEECH_MS;
			this.#advance();
		};
		return audio;
	}

	/** The current reply's sentence for a track, if the track still belongs to it. */
	#sentenceFor(track: SpeechTrack): SentenceState | undefined {
		const reply = this.#reply;
		if (!reply || reply.id !== track.turn || reply.finished) return undefined;
		const sentence = reply.sentences.get(track.index);
		return sentence?.track === track ? sentence : undefined;
	}

	/**
	 * The audio clock stopped (a phone call, Siri, a page Safari suspended) or
	 * runs again. `audio.ts` asks it to run at the visitor's next touch or key,
	 * and when the page is shown again; speech waiting on it gets a moment.
	 */
	#onClock(running: boolean) {
		trace("audio-clock", { running });
		if (!running) {
			this.#watchClock();
			return;
		}
		clearTimeout(this.#stallTimer);
		this.#stallTimer = undefined;
		this.#clockStopped = false;
	}

	/**
	 * Speech is on the player but the audio clock isn't running: if it doesn't
	 * run again soon, the browser's voice (or captions) reads the rest of the
	 * reply, so an answer never stalls in silence.
	 */
	#watchClock() {
		if (this.#stallTimer || this.#audio?.running !== false) return;
		this.#stallTimer = setTimeout(() => {
			this.#stallTimer = undefined;
			if (this.#audio?.running !== false) return;
			this.#clockStopped = true;
			this.#bypassPlayer();
		}, CLOCK_STALL_MS);
	}

	/** Takes the current reply off the stopped player: what isn't heard yet is read another way. */
	#bypassPlayer() {
		const reply = this.#reply;
		const audio = this.#audio;
		if (!reply || reply.finished || !reply.committed || !audio) return;
		let moved = false;
		let making = false;
		// A conversation that has a voice of its own keeps it: the rest is shown, not read by
		// another voice. Only one still choosing may turn to the browser's.
		const another = !this.#spokeWith && this.#canUseDeviceVoice(true);
		for (const sentence of reply.sentences.values()) {
			const track = sentence.track;
			if (sentence.status === "done" || !track) continue;
			if (sentence.mode !== "studio" && sentence.mode !== "local") continue;
			making ||= sentence.mode === "local" && !track.complete;
			clearTimeout(sentence.timer);
			sentence.timer = undefined;
			track.cancelled = true;
			sentence.track = undefined;
			sentence.mode = another ? "device" : "caption";
			sentence.status = "waiting";
			moved = true;
		}
		if (!moved) return;
		trace("bypass", { turn: reply.id });
		console.info("Wisp voice · audio stopped (interrupted): the rest of this reply another way");
		if (making) this.#local?.stop();
		audio.stop();
		this.#advance();
	}

	/**
	 * Wisp's turn: from the moment a reply is committed (thinking, the pauses
	 * between sentences, its chirps) until it is over. Noise then has to pass
	 * the stricter test for talking over Wisp, not the one for starting to talk.
	 */
	#wispTalking(): boolean {
		const reply = this.#reply;
		return (
			(!!reply?.committed && !reply.finished) ||
			!!this.#audio?.speaking ||
			!!this.#device?.speaking ||
			performance.now() < this.#deafUntil
		);
	}

	// ── Listening ──────────────────────────────────────────────────────────

	#startListening(withChirp: boolean) {
		if (!this.#audio?.micActive || !this.#vad) return;
		this.#listening = true;
		this.#vad.reset();
		this.#preroll = [];
		this.#utterance = undefined;
		const heardBy = this.#serverListens() ? "server" : "device";
		this.#announceListening(withChirp, heardBy);
	}

	#announceListening(withChirp: boolean, heardBy: WispSnapshot["heardBy"]) {
		const first = !this.#listenedBefore;
		this.#listenedBefore = true;
		this.#set({ phase: "listening", micOn: true, visitorLine: "", mood: "curious", heardBy });
		if (withChirp) this.chirp("listen");
		// The first time its ears open (inside the tap, so the browser allows them),
		// Wisp says hello out loud while they listen, as it would any answer.
		if (!this.#reply) {
			// Already greeted aloud (the spoken welcome): no second hello, it just listens.
			if (first && !this.#welcomeHeard) {
				const hello = this.#firstHello();
				this.#set({ hello });
				this.#sayAloud(hello, "happy");
			} else this.#say(pick(LISTEN_AGAIN));
		}
		this.#armListenTimer();
	}

	/**
	 * The first hello: the visitor's own (`hooks.hello`), or `LISTEN_FIRST`
	 * before the welcome's words have loaded. The presence layer notes beside
	 * it whose service listens, when it's the browser's (`WispPresence.tsx`).
	 */
	#firstHello(): string {
		return this.#hooks.hello?.() ?? LISTEN_FIRST;
	}

	/** The browser's speech recognition, one utterance at a time. */
	async #listenWithBrowser() {
		this.#set({ phase: "waking", typing: false, visitorLine: "", mood: "curious" });
		const ears = await this.#loadBrowserEars();
		await Promise.race([this.#hello, new Promise((resolve) => setTimeout(resolve, 600))]);
		if (this.#snapshot.phase !== "waking") return;
		if (!ears) {
			this.#say(MOMENTS.offline, { phase: "idle", typing: true, mood: "sad" });
			return;
		}
		this.#listening = true;
		this.#announceListening(true, "browser");
		// Saying hello: the browser's ears would hear it, so they start once it's said (`#finishReply`).
		if (this.#reply && !this.#reply.finished) return;
		if (!ears.start()) {
			this.#stopListening();
			this.#say(MOMENTS.noMic, { phase: "idle", typing: true, mood: "sad" });
		}
	}

	/** Browser ears end with each utterance: start them again once Wisp is quiet and still listening. */
	#listenAgainInBrowser() {
		if (this.#snapshot.heardBy !== "browser" || !this.#listening || !this.#browserEars) return;
		const reply = this.#reply;
		if (reply && !reply.finished) return;
		if (this.#snapshot.phase === "hearing") this.#set({ phase: "listening", visitorLine: "" });
		this.#browserEars.start();
	}

	#stopListening() {
		this.#clearListenTimer();
		this.#listening = false;
		this.#bargedIn = false;
		this.#utterance = undefined;
		this.#heardTicket++;
		const eager = this.#reply;
		if (eager && !eager.committed) this.#dropReply();
		this.#audio?.stopMic();
		this.#browserEars?.stop();
		this.#inputDb = -120;
		this.#set({ micOn: false });
	}

	#armListenTimer() {
		this.#clearListenTimer();
		this.#listenTimer = setTimeout(() => {
			if (this.#snapshot.phase !== "listening") return;
			this.#stopListening();
			this.chirp("yawn");
			this.#say(MOMENTS.sleepyMic, { phase: "idle", mood: "sleepy" });
		}, LISTEN_TIMEOUT_MS);
	}

	#clearListenTimer() {
		clearTimeout(this.#listenTimer);
		this.#listenTimer = undefined;
	}

	#onFrame(frame: Float32Array, output: Float32Array | undefined) {
		const ears = this.#ears;
		const vad = this.#vad;
		if (!ears || !vad) return;
		const db = ears.frameDb(frame);
		this.#inputDb += (db - this.#inputDb) * 0.35;
		if (!this.#listening) return;
		this.#preroll.push(frame);
		if (this.#preroll.length > PREROLL_FRAMES) this.#preroll.shift();

		// What Wisp is playing, on the microphone's clock; the browser's own voice only by an
		// assumed level. Muted, there is no echo to expect.
		const playback = ears.VoiceActivityDetector.playback(
			output ?? (this.#audio?.speaking ? this.#audio.levelDb() : -120),
			{ browserVoice: !!this.#device?.speaking, muted: this.#snapshot.muted },
		);
		if (this.#wispTalking() && !this.#bargedIn) {
			const event = vad.process(frame, playback, true);
			// Maybe someone talking over Wisp: it lowers its voice while the detector makes sure.
			if (event?.type === "duck" || event?.type === "unduck") {
				this.#audio?.duck(event.type === "duck");
			} else if (event?.type === "barge-in") {
				// The visitor is talking over Wisp: stop at once and let them be heard,
				// starting from a moment before the detector was sure. Wisp keeps its
				// place until their words show whether it was really them.
				this.#bargedIn = true;
				this.#audio?.duck(false);
				this.#suspend();
				this.#utterance = this.#preroll.slice(-event.preRollFrames);
				this.#hearing();
			}
			// Wisp's own voice is never sent anywhere.
			return;
		}

		this.#utterance?.push(frame);
		const event = vad.process(frame, playback, false);
		if (!event) return;
		switch (event.type) {
			case "start":
				this.#utterance = this.#preroll.slice(-event.preRollFrames);
				this.#hearing();
				return;
			case "eager": {
				this.#hooks.onPause?.();
				// Prepare the reply early, unless Wisp is still busy with the last one, or the
				// device hears on its own (it only needs the finished utterance).
				const active = this.#reply;
				if (active && active.committed && !active.finished) return;
				if (!this.#serverListens()) return;
				const frames = this.#takeFrames(event.silentMs, false);
				if (frames) this.#startTurn({ audio: this.#wav(frames) }, false, undefined, frames);
				return;
			}
			case "resume": {
				const eager = this.#reply;
				if (eager && !eager.committed) this.#dropReply();
				return;
			}
			case "end": {
				this.#bargedIn = false;
				const eager = this.#reply;
				if (eager && !eager.committed && !eager.finished) {
					this.#utterance = undefined;
					this.#commit(eager);
					return;
				}
				const frames = this.#takeFrames(event.silentMs, true);
				if (frames) this.#sendUtterance(frames);
				return;
			}
			case "discard": {
				this.#bargedIn = false;
				this.#utterance = undefined;
				const eager = this.#reply;
				if (eager && !eager.committed) this.#dropReply();
				// Too short to be words: whatever Wisp was saying carries on.
				if (this.#resumeSuspended()) return;
				if (this.#snapshot.phase === "hearing") {
					this.#set({ phase: "listening" });
					this.#armListenTimer();
				}
				return;
			}
		}
	}

	#hearing() {
		this.#clearListenTimer();
		const phase = this.#snapshot.phase;
		if (phase === "listening" || phase === "idle" || phase === "speaking") {
			this.#set({ phase: "hearing", visitorLine: "", mood: "curious" });
		}
	}

	/** The utterance so far, without most of its trailing silence. */
	#takeFrames(silentMs: number, final: boolean): Float32Array[] | undefined {
		const frames = this.#utterance;
		const ears = this.#ears;
		if (final) this.#utterance = undefined;
		if (!frames?.length || !ears) return undefined;
		const { FRAME_MS } = ears;
		const trim = Math.max(0, Math.floor((silentMs - KEEP_SILENCE_MS) / FRAME_MS));
		const maxFrames = Math.floor((WISP_LIMITS.audioSeconds * 1000) / FRAME_MS) - 1;
		const kept = frames.slice(Math.max(0, frames.length - trim - maxFrames), frames.length - trim);
		return kept.length ? kept : undefined;
	}

	#wav(frames: Float32Array[]): string {
		const ears = this.#ears!;
		return ears.toBase64(ears.encodeWav(frames));
	}

	/** A finished utterance: audio for the server's ears, or words from the device's own on a day it can't. */
	#sendUtterance(frames: Float32Array[]) {
		if (this.#serverListens())
			this.#startTurn({ audio: this.#wav(frames) }, true, undefined, frames);
		// On a day only the device can listen, its ears may still be on their way.
		else if (this.#micCanHear()) void this.#hearOnDevice(frames);
		else this.#noEars();
	}

	async #hearOnDevice(frames: Float32Array[]) {
		const ticket = ++this.#heardTicket;
		this.#clearListenTimer();
		this.#set({ phase: "thinking", mood: "thinking" });
		this.chirp("heard");
		const stale = () => ticket !== this.#heardTicket || !this.#listening;
		const local = await this.#loadLocalEars();
		const ready = !!local && (local.ready || (await local.settled()));
		const text = ready ? await local!.hear(joinFrames(frames)) : null;
		if (stale()) return;
		if (text !== null) this.#heardWords(text);
		else if (this.#serverListens()) this.#startTurn({ audio: this.#wav(frames) }, true);
		else this.#noEars();
	}

	/** Words from the device's or the browser's ears: answered like a typed question, out loud. */
	#heardWords(text: string) {
		trace("heard", { text });
		if (!this.#listening) return;
		const lastWisp = [...this.#history].reverse().find((item) => item.role === "wisp")?.text ?? "";
		const heardBefore = [lastWisp, this.#pausedWords()].filter(Boolean).join(" ");
		if (isNoiseTranscript(text) || isLikelyEcho(text, heardBefore)) {
			// Breath, a cough, or Wisp's own echo: carry on (or keep listening quietly).
			if (this.#resumeSuspended()) return;
			this.#set({ phase: "listening", visitorLine: "" });
			this.#armListenTimer();
			this.#listenAgainInBrowser();
			return;
		}
		// "Mm-hmm", "yeah", said over Wisp: a nod, and it carries on.
		if (this.#suspended && isBackchannel(text) && this.#resumeSuspended()) {
			this.#hooks.onPause?.();
			return;
		}
		if (this.#command(text)) return;
		const question = text.slice(0, WISP_LIMITS.textChars);
		this.#discardSuspended();
		this.#hooks.onVisitorWords?.(question);
		this.#clearListenTimer();
		if (this.#snapshot.heardBy === "browser") this.chirp("heard");
		this.#remember({ role: "visitor", text: question });
		this.#fallback ??= import("../../lib/wisp/fallback").catch(() => null);
		this.#set({ phase: "thinking", visitorLine: question, mood: "thinking" });
		this.#startTurn({ text: question, heard: true }, true, question);
	}

	/**
	 * A spoken command instead of a question. Settings ("be quiet", "show
	 * captions") let Wisp carry on with what it was saying; "stop" drops it.
	 * Either way Wisp listens on, unless the command ended the conversation.
	 */
	#command(text: string): boolean {
		const command = voiceCommand(text);
		if (!command || !this.#hooks.onCommand) return false;
		trace("command", { command });
		if (command === "stop") this.#discardSuspended();
		this.#hooks.onCommand(command);
		if (this.#snapshot.phase === "closed") return true;
		if (!this.#listening) {
			// The ears rested while the words were on their way: never stay "thinking" with no reply.
			const { phase } = this.#snapshot;
			if ((phase === "thinking" || phase === "hearing") && !this.#reply) {
				this.#set({ phase: "idle", visitorLine: "" });
			}
			return true;
		}
		if (command !== "stop" && this.#resumeSuspended()) return true;
		this.#discardSuspended();
		this.#set({ phase: "listening", visitorLine: "" });
		this.#armListenTimer();
		this.#listenAgainInBrowser();
		return true;
	}

	/** Nothing can listen any more today: rest the microphone and offer the text box. */
	#noEars() {
		this.#stopListening();
		this.#offlineExplained = true;
		this.chirp("sad");
		this.#say(this.#offlineLine(), {
			phase: "idle",
			typing: true,
			mood: "sleepy",
			visitorLine: "",
		});
	}

	// ── Turns ──────────────────────────────────────────────────────────────

	#newReply(committed: boolean, question?: string, frames?: Float32Array[]): Reply {
		return {
			id: ++this.#replyIds,
			sentences: new Map(),
			cursor: 0,
			done: false,
			finished: false,
			trailing: [],
			said: [],
			committed,
			held: [],
			abort: new AbortController(),
			question,
			frames,
		};
	}

	/** The reply is still wanted: current, or paused while the visitor may be talking. */
	#alive(reply: Reply): boolean {
		return !reply.finished && (this.#reply === reply || this.#suspended?.reply === reply);
	}

	#startTurn(
		input: { text?: string; audio?: string; heard?: boolean },
		committed: boolean,
		question?: string,
		frames?: Float32Array[],
	) {
		this.#dropReply();
		// The browser's ears never listen while Wisp answers: they would hear Wisp.
		this.#browserEars?.stop();
		const reply = this.#newReply(false, question, frames);
		this.#reply = reply;
		if (input.audio && frames) this.#mirror(frames);
		// A typed question is already the last history item: don't send it twice.
		const history = input.text ? this.#history.slice(0, -1) : this.#history;
		// Words over a paused reply: what Wisp had said of it is the latest thing it said,
		// so its own echo is known for one (and the ears hear with it as context).
		const paused = input.audio ? this.#pausedWords() : "";
		const sent = paused
			? [
					...history,
					// The end of what it said, which is what the visitor is answering (and could echo).
					{
						role: "wisp" as const,
						text:
							paused.length < WISP_LIMITS.historyChars
								? `${paused}…`
								: `…${paused.slice(-(WISP_LIMITS.historyChars - 2))}…`,
					},
				]
			: history;
		const body: TurnBody = {
			...input,
			history: sent.slice(-WISP_LIMITS.historyItems),
			context: this.#hooks.context(),
			voice: this.#snapshot.voiceOn && (!!this.#audio || !!this.#device),
			// The conversation's voice decides: studio audio only for a studio
			// conversation, and before any voice is heard only while Wisp's own
			// is far off. No studio audio made for nobody.
			local: this.#spokeWith ? this.#spokeWith !== "studio" : this.#pocketSoon(),
			...(!committed && { speculative: true }),
			...(this.#brain && { thinks: true }),
		};
		const deliver = (run: () => void) => {
			if (!this.#alive(reply)) return;
			if (reply.committed) run();
			else reply.held.push(run);
		};
		void this.#client
			.turn(
				body,
				{
					onEvent: (event) => deliver(() => this.#onEvent(reply, event)),
					onSpeech: (index, pcm) => deliver(() => this.#onSpeech(reply, index, pcm)),
				},
				reply.abort.signal,
			)
			.then((outcome) => deliver(() => this.#onOutcome(reply, outcome)));
		if (committed) this.#commit(reply);
	}

	#commit(reply: Reply) {
		reply.committed = true;
		this.#clearListenTimer();
		if (!reply.question) {
			this.#set({ phase: "thinking", mood: "thinking" });
			this.chirp("heard");
		}
		reply.hmm = setTimeout(() => {
			if (this.#reply === reply && !reply.said.length && !reply.finished) this.chirp("hmm");
		}, THINKING_HMM_MS);
		this.#hooks.onHeard?.();
		const held = reply.held;
		reply.held = [];
		for (const run of held) run();
	}

	/**
	 * Mirrors the visitor's loudness: a whisper is answered softly, a normal
	 * voice at full volume. Levels are relative to how this visitor usually
	 * sounds, with an absolute floor for the first turn.
	 */
	#mirror(frames: Float32Array[]) {
		const ears = this.#ears;
		const audio = this.#audio;
		if (!ears || !audio) return;
		// The louder half of the frames: the words, not the gaps between them.
		const levels = frames.map((frame) => ears.frameDb(frame)).sort((a, b) => b - a);
		const voiced = levels.slice(0, Math.max(1, Math.floor(levels.length / 2)));
		const db = voiced.reduce((sum, level) => sum + level, 0) / voiced.length;
		const usual = this.#voiceDb;
		const whisper = usual === undefined ? db < -46 : db < usual - 9;
		audio.setHush(whisper ? 0.5 : 1);
		if (!whisper) this.#voiceDb = usual === undefined ? db : usual + (db - usual) * 0.3;
	}

	#onOutcome(reply: Reply, received: TurnOutcome) {
		if (received === "aborted") return;
		const outcome = reply.broken && received !== "cut" ? "cut" : received;
		const ended = outcome === "ok" || outcome === "cut";
		// The device's own model answers this one (or is about to).
		if (reply.brief && ended) {
			this.#thinkOnDevice(reply);
			return;
		}
		if (reply.thinking) return;
		// Broke off before saying anything: as if the server couldn't be reached.
		if (outcome === "cut" && !reply.sentences.size && !reply.done) {
			this.#onError(reply, "unavailable");
			return;
		}
		if (ended) {
			reply.done = true;
			// Every studio sentence's audio is in by now (all of it only if the stream was
			// whole); one that never got any falls back.
			for (const sentence of reply.sentences.values()) {
				if (sentence.mode === "studio") this.#audioComplete(sentence, outcome === "ok");
			}
			this.#advance();
			return;
		}
		this.#onError(reply, outcome);
	}

	#onEvent(reply: Reply, event: WispEvent) {
		// Only "go on" ("yeah", "mm-hmm") said over Wisp: leave this turn and carry on talking.
		if (
			event.type === "transcript" &&
			this.#reply === reply &&
			this.#suspended &&
			isBackchannel(event.text)
		) {
			this.#abandon(reply);
			if (this.#resumeSuspended()) this.#hooks.onPause?.();
			return;
		}
		// A command heard by the server's ears: leave this turn before it says anything.
		if (
			event.type === "transcript" &&
			this.#reply === reply &&
			this.#hooks.onCommand &&
			voiceCommand(event.text)
		) {
			this.#abandon(reply);
			this.#command(event.text);
			return;
		}
		// The visitor's new words arrived: whatever Wisp was saying before is over.
		// An error decides for itself: "no_speech" (a cough) carries the paused reply on.
		if (this.#reply === reply && event.type !== "error") this.#discardSuspended();
		switch (event.type) {
			case "transcript": {
				// Heard on the device and put right by the server ("QNO" → "Kuno"): replace, don't add.
				const last = this.#history.at(-1);
				if (reply.question !== undefined && last?.role === "visitor") last.text = event.text;
				else this.#remember({ role: "visitor", text: event.text });
				reply.question &&= event.text;
				this.#hooks.onVisitorWords?.(event.text);
				if (this.#reply === reply) {
					this.#set({ phase: "thinking", visitorLine: event.text, mood: "thinking" });
				}
				return;
			}
			case "say":
				// The device's model answers instead; these wait in case it can't.
				if (reply.notes) {
					reply.notes.push(event);
					return;
				}
				this.#addSentence(
					reply,
					event.index,
					{
						text: event.text,
						mood: event.mood,
						actions: event.actions,
						mode: this.#modeFor(event.voice),
					},
					event.voice,
				);
				return;
			case "spoken": {
				const sentence = reply.sentences.get(event.index);
				if (sentence?.mode === "studio") this.#audioComplete(sentence, event.ok);
				return;
			}
			case "act":
				reply.trailing.push({ after: event.after, actions: event.actions });
				this.#advance();
				return;
			case "notes":
				// Only a spent day (the site's or this visitor's) changes what can listen.
				if (event.reason !== "unavailable") this.#goOffline(event.reason);
				if (event.brief && this.#brain) {
					this.#briefSystem = event.brief.system;
					reply.brief = event.brief;
					reply.notes = [];
				}
				return;
			case "done":
				if (reply.brief) {
					this.#thinkOnDevice(reply);
					return;
				}
				reply.done = true;
				this.#advance();
				return;
			case "error":
				// Half a reply stays: it ends where it broke off, with no apology over it.
				if (reply.sentences.size && !reply.notes && !reply.brief) {
					reply.broken = true;
					return;
				}
				this.#onError(reply, event.code);
				return;
		}
	}

	#addSentence(
		reply: Reply,
		index: number,
		line: { text: string; mood: WispMood; actions: WispAction[]; mode: SentenceMode },
		voice: WispVoice = "device",
	) {
		trace("say", { turn: reply.id, index, mode: line.mode, text: line.text });
		const sentence: SentenceState = { index, ...line, status: "waiting", shown: false };
		if (sentence.mode === "caption" && voice !== "none" && this.#awaitingVoice()) {
			sentence.awaitVoice = true;
		}
		reply.sentences.set(index, sentence);
		const audio = this.#audio;
		if ((sentence.mode === "studio" || sentence.mode === "local") && audio) {
			const local = sentence.mode === "local" ? this.#local : undefined;
			sentence.track = audio.player.track(
				reply.id,
				index,
				estimateSeconds(toSpeechText(sentence.text), local?.charsPerSecond),
				local ?? this.#studio,
			);
			if (local) this.#speakLocal(reply, sentence);
		}
		this.#advance();
	}

	/**
	 * One of Wisp's own lines, spoken (by whichever voice is ready) through the
	 * same path as an answer, so its mouth, glow and captions follow. Resolves
	 * when the line is over or cut off; null when it can only be shown (muted,
	 * or no voice here), in which case it is shown at once.
	 */
	#sayAloud(text: string, mood: WispMood): Promise<void> | null {
		if (!this.#canSayAloud() && !this.#awaitingVoice()) {
			this.#say(text, { mood });
			return null;
		}
		this.#dropReply();
		const reply = this.#newReply(true);
		reply.scripted = true;
		reply.done = true;
		this.#reply = reply;
		const over = new Promise<void>((resolve) => (reply.onEnd = resolve));
		this.#addSentence(reply, 0, { text, mood, actions: [], mode: this.#modeFor("device") });
		return over;
	}

	/** Sound is on and some voice can speak right now. */
	#canSayAloud(): boolean {
		return !this.#snapshot.muted && this.#modeFor("device") !== "caption";
	}

	#modeFor(voice: WispVoice): SentenceMode {
		const spoke = this.#spokeWith;
		if (voice === "studio" && this.#audio && !this.#clockStopped && (!spoke || spoke === "studio"))
			return "studio";
		if (voice !== "none" && this.#localReady() && (!spoke || spoke === "local")) return "local";
		if (voice !== "none" && this.#canUseDeviceVoice()) return "device";
		return "caption";
	}

	/**
	 * Whether the browser's voice may read a sentence: sound on, the CMS
	 * allows it, Wisp's own voice can't run here, and this conversation hasn't
	 * spoken with another voice. A `rescue` (the audio clock stopped, or a
	 * sentence's audio never came) may switch: the browser's voice is then the
	 * only way the words are heard.
	 */
	#canUseDeviceVoice(rescue = this.#clockStopped): boolean {
		const spoke = this.#spokeWith;
		if (!rescue && spoke && spoke !== "device") return false;
		// A conversation the browser's voice has been reading keeps it.
		if (!rescue && spoke !== "device" && this.#pocketPossible()) return false;
		return !!this.#device && this.#snapshot.voiceOn && this.#settings.voice.fallback === "browser";
	}

	/** Lines are words only for now, but Wisp's own voice will say the later ones once it is ready. */
	#awaitingVoice(): boolean {
		return (
			!this.#snapshot.muted &&
			!this.#localReady() &&
			this.#pocketPossible() &&
			(!this.#spokeWith || this.#spokeWith === "local")
		);
	}

	/**
	 * A sentence's studio or on-device audio is over: all of it (`whole`), cut
	 * short, or never came.
	 */
	#audioComplete(sentence: SentenceState, whole = true) {
		const track = sentence.track;
		if (!track || track.complete) return;
		clearTimeout(sentence.timer);
		sentence.timer = undefined;
		if (!whole && track.hasAudio) this.#cutShort(sentence);
		// How fast the studio voice really arrives, from its first chunk to its last.
		const streamed = (track.lastPushAt - track.firstPushAt) / 1000;
		if (sentence.mode === "studio" && track.duration >= 1.5 && streamed > 0.25) {
			this.#studio.speed = clamp(blend(this.#studio.speed, track.duration / streamed), 0.5, 6);
		}
		// Whatever audio did arrive is played; only a sentence with none (even a
		// stream that ended "ok" with no samples) falls back.
		if (track.hasAudio) track.finish();
		else this.#degrade(sentence);
	}

	/**
	 * Part of a sentence's audio came and then no more: the words are shown in
	 * full (on screen now if it is already playing) beside what is heard.
	 */
	#cutShort(sentence: SentenceState) {
		if (sentence.cut) return;
		sentence.cut = true;
		trace("cut", { index: sentence.index, had: sentence.track?.duration ?? 0 });
		console.info("Wisp voice · audio stopped mid-sentence: its words are shown");
		if (
			sentence.shown &&
			sentence.status === "playing" &&
			this.#snapshot.caption === sentence.text
		) {
			this.#set({ engine: "captions" });
		}
	}

	/** Audio for a sentence arrived: it has a while for the next piece before it is taken as cut short. */
	#armStreamWatch(sentence: SentenceState) {
		clearTimeout(sentence.timer);
		sentence.timer = setTimeout(() => {
			sentence.timer = undefined;
			const track = sentence.track;
			if (!track || track.complete) return;
			// A hidden tab is throttled, not stuck: look again once it is back.
			if (document.hidden) {
				this.#armStreamWatch(sentence);
				return;
			}
			if (sentence.mode === "local") this.#local?.stop();
			this.#audioComplete(sentence, false);
		}, STREAM_STALL_MS);
	}

	/** Studio or on-device audio failed for a sentence: read it with the free voice (or show it). */
	#degrade(sentence: SentenceState) {
		trace("degrade", { index: sentence.index, had: sentence.track?.duration ?? 0 });
		clearTimeout(sentence.timer);
		const track = sentence.track;
		if ((sentence.mode !== "studio" && sentence.mode !== "local") || !track) return;
		if (track.hasAudio) {
			// Some audio came: never drop words already spoken. Play them and move on.
			track.finish();
			return;
		}
		this.#rehome(sentence);
		this.#advance();
	}

	/**
	 * Moves a sentence off its studio or on-device audio. The browser's voice
	 * may read it if this conversation hasn't been heard in another voice yet
	 * (or no other voice can play at all); otherwise it is shown, so the voice
	 * never changes mid-conversation.
	 */
	#rehome(sentence: SentenceState) {
		// The sentences queued after it wait for it, rather than play first: taken
		// back before its own track goes (that would hand the clock to the next).
		// Its reply may be the current one or one paused with a hidden tab.
		const reply = [this.#reply, this.#suspended?.reply].find(
			(r) => r?.sentences.get(sentence.index) === sentence,
		);
		const player = this.#audio?.player;
		if (reply && player && sentence.status !== "done") {
			for (const later of reply.sentences.values()) {
				if (later.index <= sentence.index || later.status !== "queued" || !later.track) continue;
				if (player.park(later.track)) later.status = "waiting";
			}
		}
		const track = sentence.track;
		if (sentence.mode === "local") sentence.noLocal = true;
		clearTimeout(sentence.timer);
		sentence.timer = undefined;
		sentence.track = undefined;
		const spoke = this.#spokeWith;
		const mayChange = this.#clockStopped || !spoke || spoke === "device";
		sentence.mode = mayChange && this.#canUseDeviceVoice(true) ? "device" : "caption";
		if (sentence.status !== "done") sentence.status = "waiting";
		// Its track goes last, and the player going quiet doesn't move the reply on
		// mid-change: the caller does, once.
		if (track && player) {
			this.#holdAdvance = true;
			try {
				player.cancel(track);
			} finally {
				this.#holdAdvance = false;
			}
		}
	}

	/** Gives a sentence's audio a while to start; after that another voice reads it. */
	#armGrace(sentence: SentenceState) {
		if (sentence.track?.hasAudio || sentence.timer) return;
		sentence.timer = setTimeout(() => {
			sentence.timer = undefined;
			if (!sentence.track?.hasAudio) this.#degrade(sentence);
		}, AUDIO_GRACE_MS);
	}

	#onError(reply: Reply, code: WispErrorCode) {
		trace("error", { turn: reply.id, code });
		// The paused reply itself failed while the visitor was talking: let it go quietly.
		if (this.#suspended?.reply === reply) {
			this.#discardSuspended();
			return;
		}
		const { question, frames } = reply;
		if (code === "no_speech") {
			// Breath, a cough, or Wisp's own echo: carry on, or keep listening quietly. This
			// turn said nothing, so a paused reply's audio stays in the player to resume.
			if (this.#suspended) this.#abandon(reply);
			else this.#dropReply();
			if (this.#resumeSuspended()) return;
			if (this.#listening) {
				this.#set({ phase: "listening", visitorLine: "" });
				this.#armListenTimer();
			} else {
				this.#set({ phase: "idle" });
			}
			return;
		}
		this.#dropReply();
		this.#discardSuspended();
		if (code === "rate_limited") {
			this.chirp("oops");
			this.#say(MOMENTS.rateLimited, {
				phase: this.#listening ? "listening" : "idle",
				mood: "sad",
				visitorLine: "",
			});
			if (this.#listening) this.#armListenTimer();
			return;
		}
		if (code === "budget" || code === "visitor_limit") {
			this.#goOffline(code);
			// The server can't listen any more today: the device hears what was just said.
			if (frames && this.#listening && !this.#serverListens()) {
				void this.#hearOnDevice(frames);
				return;
			}
			// A spoken turn on a day without AI: rest the microphone and switch to typing.
			if (question) {
				this.#answerOffline(question);
				return;
			}
			this.#offlineExplained = true;
			this.chirp("sad");
			this.#say(this.#offlineLine(), {
				phase: "idle",
				typing: true,
				mood: "sleepy",
				visitorLine: "",
			});
			return;
		}
		// Unreachable, bot check failed, or a malformed turn.
		if (question) {
			this.#answerOffline(question);
			return;
		}
		// Heard but couldn't reach the brain: the device's own ears and the notes still can.
		if (frames && this.#listening && this.#micCanHear() && this.#settings.features.deviceEars) {
			this.#offline ??= "budget";
			void this.#hearOnDevice(frames);
			return;
		}
		this.chirp("oops");
		this.#stopListening();
		this.#say(MOMENTS.offline, { phase: "idle", typing: true, mood: "sad", visitorLine: "" });
	}

	/** The day's allowance is spent: no more listening today, typed questions get notes. */
	#goOffline(reason: "budget" | "visitor_limit") {
		this.#offline = reason;
		if (reason === "budget") {
			if (this.#serverListens() || this.#snapshot.heardBy === "browser") return;
			if (this.#listening && this.#micCanHear()) {
				// Mid-conversation: the device's own ears take over (fetched now if need be).
				void this.#loadLocalEars();
				this.#set({ heardBy: "device" });
				return;
			}
			if (this.#localEars?.ready) return;
		}
		if (this.#listening) {
			// The microphone closes under the visitor: say why once this answer is over.
			this.#stopListening();
			if (!this.#offlineExplained) this.#explainAfterReply = true;
		}
		this.#set({ typing: true });
	}

	#offlineLine(): string {
		return this.#offline === "visitor_limit" ? MOMENTS.visitorLimit : MOMENTS.budget;
	}

	/** Answers from the browser's offline notes, through the same playback path as a real reply. */
	#answerOffline(question: string) {
		this.#dropReply();
		const reply = this.#newReply(true);
		this.#reply = reply;
		this.#set({ phase: "thinking", visitorLine: question, mood: "thinking" });
		void (this.#fallback ?? Promise.resolve(null)).then((notes) => {
			if (this.#reply !== reply || reply.finished) return;
			if (!notes) {
				// The notes couldn't load either (truly offline): say so plainly.
				this.#dropReply();
				this.chirp("oops");
				this.#say(MOMENTS.offline, { phase: "idle", typing: true, mood: "sad", visitorLine: "" });
				return;
			}
			const allow = allowanceFrom(this.#settings);
			const lines = notes.fallbackAnswer(question, this.#hooks.context().path, allow);
			// Wisp's instructions came with an earlier brief: its own model can answer offline too.
			if (this.#brain && this.#briefSystem) {
				reply.brief = { system: this.#briefSystem, messages: this.#briefMessages(question) };
				reply.notes = lines.map((line) => ({ ...line, voice: "device" }));
				this.#thinkOnDevice(reply);
				return;
			}
			reply.done = true;
			lines.forEach((line, index) => {
				this.#addSentence(reply, index, { ...line, mode: this.#modeFor("device") });
			});
			this.#advance();
		});
	}

	/** The conversation so far as the device's model reads it, ending with `question`. */
	#briefMessages(question: string): WispBrief["messages"] {
		const messages = this.#history.slice(-WISP_LIMITS.historyItems).map((item) => ({
			role: item.role === "visitor" ? ("user" as const) : ("assistant" as const),
			content: item.text,
		}));
		const last = messages.at(-1);
		if (last?.role !== "user" || last.content !== question) {
			messages.push({ role: "user", content: question });
		}
		while (messages[0]?.role === "assistant") messages.shift();
		return messages;
	}

	/**
	 * No server brain could answer: the device's own model does, from Wisp's
	 * prompt, sentence by sentence as it writes. Its moods are its own; the
	 * notes' actions (checked by the server) ride on its first sentence, as the
	 * model's own cues can't be checked here. If it says nothing in time, the
	 * notes answer as they would have.
	 */
	#thinkOnDevice(reply: Reply) {
		const brief = reply.brief;
		const notes = reply.notes ?? [];
		reply.brief = undefined;
		reply.notes = undefined;
		const brain = this.#brain;
		let index = 0;
		const finish = () => {
			reply.thinking = false;
			reply.done = true;
			this.#advance();
		};
		const fallBack = () => {
			notes.forEach((line, i) => {
				this.#addSentence(reply, i, { ...line, mode: this.#modeFor(line.voice) }, line.voice);
			});
			finish();
		};
		if (!brief || !brain || !this.#alive(reply)) {
			if (this.#alive(reply)) fallBack();
			return;
		}
		reply.thinking = true;
		trace("brain", { turn: reply.id, device: true });
		const voice: WispVoice = notes[0]?.voice ?? (this.#snapshot.voiceOn ? "device" : "none");
		const actions = notes.flatMap((line) => line.actions);
		const slow = new AbortController();
		const signal = AbortSignal.any([reply.abort.signal, slow.signal]);
		let timer = setTimeout(() => slow.abort(), BRAIN_FIRST_MS);
		const add = (sentence: Sentence) => {
			if (index >= WISP_LIMITS.sentences) return;
			// Small models like to sign their lines.
			const text = sentence.text.replace(/^\s*wisp\s*:\s*/i, "").trim();
			if (!text) return;
			this.#addSentence(
				reply,
				index,
				{
					text,
					mood: sentence.mood,
					actions: index === 0 ? actions : [],
					mode: this.#modeFor(voice),
				},
				voice,
			);
			index++;
			this.#advance();
		};
		void (async () => {
			const cues = new CueStream();
			try {
				for await (const delta of brain.answer(brief, signal)) {
					clearTimeout(timer);
					timer = setTimeout(() => slow.abort(), BRAIN_STALL_MS);
					if (!this.#alive(reply)) return;
					cues.push(delta).sentences.forEach(add);
					if (index >= WISP_LIMITS.sentences) break;
				}
				if (this.#alive(reply) && !slow.signal.aborted) cues.end().sentences.forEach(add);
			} catch {
				// Too slow, or the model couldn't answer: the notes do.
			} finally {
				clearTimeout(timer);
			}
			if (!this.#alive(reply)) return;
			if (index === 0) fallBack();
			else finish();
		})();
	}

	#onSpeech(reply: Reply, index: number, pcm: Uint8Array) {
		const sentence = reply.sentences.get(index);
		const track = sentence?.track;
		if (!sentence || sentence.mode !== "studio" || !track || !this.#audio) return;
		this.#armStreamWatch(sentence);
		this.#audio.pushPcm(track, pcm);
	}

	/**
	 * Has the on-device voice make one sentence. Sentences are made in order,
	 * each streaming into its own track; the player starts a track once it can
	 * play to the end. If nothing comes out, the sentence falls back like a
	 * failed studio one.
	 */
	#speakLocal(reply: Reply, sentence: SentenceState) {
		const local = this.#local;
		const audio = this.#audio;
		const track = sentence.track;
		if (!local || !audio || !track) {
			this.#degrade(sentence);
			return;
		}
		const current = () => this.#alive(reply) && sentence.track === track;
		void local
			.speak(
				toSpeechText(sentence.text),
				(samples, sampleRate) => {
					if (!current()) return;
					this.#armStreamWatch(sentence);
					audio.pushSamples(track, samples, sampleRate);
				},
				() => {
					// Its turn to be made: give it the same grace as studio audio.
					if (current()) this.#armGrace(sentence);
				},
			)
			.then(({ complete, behind }) => {
				if (behind) reply.slowLocal = true;
				if (current()) this.#audioComplete(sentence, complete);
			});
	}

	/**
	 * Moves the reply forward. Sentences are heard strictly in order: the
	 * current one is handed to its voice, and while it is studio or on-device
	 * audio, the next audio sentences are queued right behind it so the
	 * player can chain them without a gap. The reply finishes only once every
	 * sentence has been heard to its end.
	 */
	#advance() {
		if (this.#holdAdvance) return;
		const reply = this.#reply;
		if (!reply || reply.finished || !reply.committed) return;
		while (reply.sentences.get(reply.cursor)?.status === "done") reply.cursor++;
		const current = reply.sentences.get(reply.cursor);
		if (!current) {
			const audio = this.#audio;
			const quiet = !audio?.speaking && !this.#device?.speaking;
			if (reply.done && quiet) this.#finishReply(reply);
			return;
		}
		if (current.status === "waiting") this.#begin(reply, current);
		// Chain the audio sentences that follow, so the player never waits on the page.
		let previous = current;
		for (let i = reply.cursor + 1; ; i++) {
			const next = reply.sentences.get(i);
			const audioPair = (sentence: SentenceState) =>
				(sentence.mode === "studio" || sentence.mode === "local") && !!sentence.track;
			if (!next || !audioPair(previous) || previous.status === "waiting" || !audioPair(next)) break;
			// Only the same voice runs on gaplessly; a different one goes through `#begin`,
			// which keeps the conversation to one voice.
			if (next.mode !== previous.mode) break;
			const spoke = this.#spokeWith;
			if (spoke && spoke !== next.mode) break;
			if (next.status === "waiting") {
				next.status = "queued";
				this.#audio?.player.play(next.track!);
				if (next.mode === "studio") this.#armGrace(next);
			}
			previous = next;
		}
	}

	/** Hands the current sentence to its voice. */
	#begin(reply: Reply, sentence: SentenceState) {
		const audio = this.#audio;
		const waitsForVoice = sentence.mode === "caption" && sentence.awaitVoice;
		// One voice per conversation: once the browser's voice has had to take
		// over, it reads the rest too rather than switching back mid-reply.
		const audioMode = sentence.mode === "local" || sentence.mode === "studio";
		if (audioMode && this.#spokeWith && this.#spokeWith !== sentence.mode && !sentence.shown) {
			this.#rehome(sentence);
			// The conversation is in Wisp's own voice and it is ready: it says this one too.
			if (this.#spokeWith === "local") this.#toLocal(reply, sentence);
		}
		// Chosen before the conversation was heard in another voice: shown instead.
		const spoke = this.#spokeWith;
		if (sentence.mode === "device" && spoke && spoke !== "device" && !this.#clockStopped) {
			if (spoke === "local" && this.#localReady()) this.#toLocal(reply, sentence);
			else sentence.mode = "caption";
		}
		if ((sentence.mode === "device" || waitsForVoice) && this.#localReady())
			this.#toLocal(reply, sentence);
		// Wisp's voice is loading from this device (a second or two): the line waits for it.
		else if (waitsForVoice && this.#local?.state === "loading" && !sentence.waited) {
			sentence.held ??= setTimeout(() => {
				sentence.held = undefined;
				sentence.waited = true;
				if (this.#reply === reply) this.#advance();
			}, VOICE_WAIT_MS);
			return;
		}
		if ((sentence.mode === "studio" || sentence.mode === "local") && sentence.track && audio) {
			sentence.status = "queued";
			audio.player.play(sentence.track);
			if (sentence.mode === "studio") this.#armGrace(sentence);
			// Interrupted while hidden, say, and still stopped: it gets a moment to run again.
			this.#watchClock();
			return;
		}
		// Another voice: only once the speech before it has finished playing.
		if (audio?.speaking) return;
		sentence.status = "playing";
		if (sentence.mode === "device" && this.#device) {
			const device = this.#device;
			void device
				// Read as the other voices read it ("Next J S", not "next dot j s").
				.speak(toSpeechText(sentence.text), () => {
					if (this.#reply === reply) this.#showSentence(sentence);
				})
				.then((ok) => {
					if (this.#reply !== reply || reply.finished || sentence.status !== "playing") return;
					this.#deafUntil = performance.now() + DEAF_AFTER_SPEECH_MS;
					if (!ok && !sentence.shown) {
						// The browser could not speak: show the words instead.
						sentence.mode = "caption";
						sentence.status = "waiting";
					} else {
						sentence.status = "done";
					}
					this.#advance();
				});
			return;
		}
		sentence.mode = "caption";
		this.#showSentence(sentence);
		reply.pace = setTimeout(() => {
			reply.pace = undefined;
			if (this.#reply !== reply || sentence.status !== "playing") return;
			sentence.status = "done";
			this.#advance();
		}, readingMs(sentence.text));
	}

	#showSentence(sentence: SentenceState) {
		const reply = this.#reply;
		if (!reply || sentence.shown) {
			// Resumed after a false alarm (or read again by another voice): show the line again,
			// naming the voice that says it now.
			if (reply && sentence.shown) {
				const engine = ENGINE_OF[sentence.mode];
				const patch = { phase: "speaking" as const, mood: sentence.mood, engine };
				// Still the line on show: the same line, so screen readers don't hear it twice.
				if (this.#snapshot.caption === sentence.text) this.#set(patch);
				else this.#say(sentence.text, patch);
			}
			return;
		}
		sentence.shown = true;
		sentence.shownAt = performance.now();
		// Audio still streaming keeps its watch: a stream that goes quiet now must still end.
		if (!sentence.track || sentence.track.complete) clearTimeout(sentence.timer);
		// Wisp's own little lines (the hello, the microphone ask) don't choose the
		// conversation's voice: its first real answer does.
		if (sentence.mode !== "caption" && !reply.scripted) this.#spokeWith ??= sentence.mode;
		reply.said.push(sentence.text);
		const engine = ENGINE_OF[sentence.mode];
		if (engine !== this.#engines.at(-1)) console.info(`Wisp voice · speaking with ${engine}`);
		this.#engines.push(engine);
		if (this.#engines.length > 12) this.#engines.shift();
		trace("engine", { turn: reply.id, index: sentence.index, engine });
		this.#say(sentence.text, {
			phase: "speaking",
			mood: sentence.mood,
			engine: sentence.cut ? "captions" : engine,
		});
		this.#hooks.onLine?.(sentence.text, sentence.mood);
		this.#runTrailing(reply, sentence.index - 1);
		if (sentence.actions.length) this.#hooks.onActions(sentence.actions);
	}

	#runTrailing(reply: Reply, upTo: number) {
		const due = reply.trailing.filter((t) => t.after <= upTo);
		if (!due.length) return;
		reply.trailing = reply.trailing.filter((t) => t.after > upTo);
		for (const item of due) this.#hooks.onActions(item.actions);
	}

	#finishReply(reply: Reply) {
		trace("finish", { turn: reply.id, sentences: reply.sentences.size, said: reply.said.length });
		reply.finished = true;
		if (!reply.scripted) this.#answers++;
		clearTimeout(reply.hmm);
		// It fell far behind real time: this device keeps its other voices from now on.
		if (reply.slowLocal) this.#local?.markSlow();
		// Remembered before the last cues run, while they are still the reply's to name.
		if (reply.said.length && !reply.scripted) this.#rememberReply(reply);
		this.#runTrailing(reply, Number.POSITIVE_INFINITY);
		this.#deafUntil = performance.now() + DEAF_AFTER_SPEECH_MS;
		reply.onEnd?.();
		const explain = this.#explainAfterReply && !this.#offlineExplained;
		this.#explainAfterReply = false;
		if (explain) {
			this.#offlineExplained = true;
			this.#say(this.#offlineLine(), { phase: "idle", typing: true, mood: "sleepy" });
		} else if (this.#listening) {
			this.#set({ phase: "listening", visitorLine: "" });
			this.#armListenTimer();
			this.#listenAgainInBrowser();
		} else {
			this.#set({ phase: "idle" });
		}
	}

	/** Lets go of a turn that never said anything, leaving playback alone (it may be paused). */
	#abandon(reply: Reply) {
		clearTimeout(reply.hmm);
		clearTimeout(reply.pace);
		reply.abort.abort();
		if (!reply.finished) reply.onEnd?.();
		reply.finished = true;
		if (this.#reply === reply) this.#reply = undefined;
	}

	/**
	 * Forget the current reply: cancel its request, stop its audio and timers.
	 * `paused`: it was suspended, so its tracks are still in the (paused) player.
	 */
	#dropReply(paused = false) {
		const reply = this.#reply;
		if (!reply) return;
		clearTimeout(reply.hmm);
		clearTimeout(reply.pace);
		reply.abort.abort();
		if (reply.committed || paused) {
			this.#audio?.stop();
			this.#device?.stop();
		}
		// The on-device voice's queue is shared: stop it only for this reply's own sentences.
		const making = [...reply.sentences.values()].some(
			(sentence) => sentence.mode === "local" && sentence.track && !sentence.track.complete,
		);
		if (making) this.#local?.stop();
		for (const sentence of reply.sentences.values()) clearTimeout(sentence.timer);
		if (!reply.finished) reply.onEnd?.();
		if (!reply.finished && reply.said.length && !reply.scripted) this.#rememberReply(reply, true);
		reply.finished = true;
		this.#reply = undefined;
	}

	#remember(item: WispHistoryItem) {
		this.#history.push(item);
		if (this.#history.length > WISP_LIMITS.historyItems) this.#history.shift();
	}

	/**
	 * A reply as Wisp's history keeps it: the sentences it said, each after the
	 * cues that ran with it (`[[show:work]] This is…`), then the ones at the
	 * end, so the model remembers what it did as well as what it said. The
	 * cues also join the visit's deeds (`visit.ts`). `cut`: the visitor cut
	 * in, so the closing cues never ran.
	 */
	#rememberReply(reply: Reply, cut = false) {
		const said = [...reply.sentences.values()]
			.filter((sentence) => sentence.shown)
			.sort((a, b) => a.index - b.index);
		const trailing = cut ? [] : reply.trailing.flatMap((item) => item.actions);
		recordDeeds([...said.flatMap((sentence) => sentence.actions), ...trailing]);
		const text = taggedReply(said, trailing, WISP_LIMITS.historyChars - (cut ? 1 : 0));
		this.#remember({ role: "wisp", text: cut ? `${text}…` : text });
	}
}
