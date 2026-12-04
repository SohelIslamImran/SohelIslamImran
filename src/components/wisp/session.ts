import type * as Fallback from "../../lib/wisp/fallback";
import { isLikelyEcho, isNoiseTranscript, toSpeechText } from "../../lib/wisp/markup";
import { LISTEN_AGAIN, LISTEN_FIRST, MOMENTS } from "../../lib/wisp/persona";
import {
	WISP_LIMITS,
	type WispAction,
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
} from "../../lib/wisp/sound-gate";
import {
	WispAudio,
	audioSupported as audioSupportedHere,
	micSupported,
	prefetchSounds,
	type ChirpKind,
} from "./audio";
import { DeviceVoice, deviceVoiceSupported } from "./device-voice";
import type { BrowserEars } from "./browser-ears";
import type * as Ears from "./ears";
import type { LocalEars } from "./local-ears";
import type { LocalVoice } from "./local-voice";
import { voiceRateFor } from "./voice-chain";
import { TurnClient, type TurnBody, type TurnOutcome } from "./link";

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
 * speech recognition listens where it exists (`browser-ears.ts`). Wisp always
 * says whose service hears the visitor.
 *
 * From the moment a reply is committed until it is over (thinking, the
 * pauses between sentences, chirps), nothing is sent unless the detector
 * hears the visitor clearly over Wisp's own voice (barge-in), so Wisp never
 * answers itself or a noise in the room.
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
}

export interface SessionHooks {
	context: () => WispContext;
	onActions: (actions: WispAction[]) => void;
	onChirp?: (kind: ChirpKind) => void;
	/** The visitor's turn ended and Wisp is about to answer. */
	onHeard?: () => void;
}

type SentenceMode = "studio" | "local" | "device" | "caption";

interface SentenceState {
	text: string;
	mood: WispMood;
	actions: WispAction[];
	mode: SentenceMode;
	shown: boolean;
	gotAudio: boolean;
	timer?: ReturnType<typeof setTimeout>;
}

interface Reply {
	id: number;
	sentences: Map<number, SentenceState>;
	next: number;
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
	/** The on-device voice fell behind real time during this reply. */
	slowLocal?: boolean;
}

const PREROLL_FRAMES = 100; // 2 s before the detector was sure, so first words aren't lost
const KEEP_SILENCE_MS = 200; // trailing silence kept on an utterance
const DEAF_AFTER_SPEECH_MS = 280; // the room's echo of Wisp's last word
const LISTEN_TIMEOUT_MS = 40_000;
const AUDIO_GRACE_MS = 4_000;
const THINKING_HMM_MS = 1_400; // a reply this slow to start gets a "hmm", so the wait feels like thought
/** Assumed output level of the browser voice, which the page cannot measure. */
const DEVICE_VOICE_DB = -22;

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
	/** The browser's offline notes: fetched with the first question, used only if a turn fails. */
	#fallback: Promise<typeof Fallback | null> | undefined;
	#client = new TurnClient();
	/** The voice detector and encoder: loaded when Wisp is about to listen (`ears.ts`). */
	#ears: typeof Ears | undefined;
	#earsLoad: Promise<typeof Ears | null> | undefined;
	#vad: InstanceType<typeof Ears.VoiceActivityDetector> | undefined;
	/** The on-device ears (Moonshine), fetched after the first tap that opens the microphone. */
	#localEars: LocalEars | undefined;
	#localEarsLoad: Promise<LocalEars | null> | undefined;
	/** The browser's speech recognition: the ears for a day nothing else can listen. */
	#browserEars: BrowserEars | undefined;
	#browserEarsLoad: Promise<BrowserEars | null> | undefined;
	/** The hello after the first tap; listening chirps after it, never over it. */
	#hello: Promise<unknown> = Promise.resolve();
	/** Bumped per utterance heard on the device, so a stale one is dropped. */
	#heardTicket = 0;
	#reply: Reply | undefined;
	#replyIds = 0;
	#history: WispHistoryItem[] = [];
	#listening = false;
	#bargedIn = false;
	#deafUntil = 0;
	#preroll: Float32Array[] = [];
	#utterance: Float32Array[] | undefined;
	#inputDb = -120;
	#listenTimer: ReturnType<typeof setTimeout> | undefined;
	#pumpTimer: ReturnType<typeof setTimeout> | undefined;
	#listenedBefore = false;
	/** Set when the day's allowance (site-wide or this visitor's) is spent: typed questions, notes only. */
	#offline: "budget" | "visitor_limit" | undefined;
	/** Whether Wisp has explained why it can't listen today (said once, not on every tap). */
	#offlineExplained = false;
	#explainAfterReply = false;
	#settings: WispClientSettings = DEFAULT_WISP_CLIENT_SETTINGS;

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
		};
	}

	subscribe = (listener: () => void) => {
		this.#listeners.add(listener);
		return () => this.#listeners.delete(listener);
	};

	getSnapshot = () => this.#snapshot;

	#set(patch: Partial<WispSnapshot>) {
		this.#snapshot = { ...this.#snapshot, ...patch };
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
		const { character, pitch } = this.#settings.voice;
		this.#audio.setVoice(character, voiceRateFor(character, pitch));
	}

	setMicPermission(state: PermissionState) {
		if (state === "denied" || !this.#settings.features.voiceInput) this.#set({ canUseMic: false });
		else if (micSupported()) this.#set({ canUseMic: true });
	}

	/** 0–1 output level for the mouth and aurora. */
	get outputLevel(): number {
		if (this.#audio?.speaking) return Math.min(1, this.#audio.level() * 4.5);
		return this.#device?.level(performance.now()) ?? 0;
	}

	/** 0–1 microphone level for the listening ripples. */
	get inputLevel(): number {
		if (!this.#listening) return 0;
		return Math.max(0, Math.min(1, (this.#inputDb + 60) / 40));
	}

	/**
	 * Plays a sound only once the visitor has chosen sound (their first tap on
	 * Wisp) and the CMS allows it. Pitch follows the current mood.
	 */
	chirp(kind: ChirpKind): boolean {
		if (!this.#snapshot.voiceOn || !this.#settings.sounds.enabled) return false;
		const speaking = !!this.#audio?.speaking || !!this.#device?.speaking;
		const played = !!this.#audio?.chirp(kind, { mood: this.#snapshot.mood, speaking });
		if (played) this.#hooks.onChirp?.(kind);
		return played;
	}

	/** A life-engine reaction (hover, petting, a toss…), voiced if the settings allow. */
	react(reaction: LifeReaction): boolean {
		const sounds = this.#settings.sounds;
		if (reaction === "hover" && !sounds.hover) return false;
		if ((reaction === "pet" || reaction === "purr") && !sounds.petting) return false;
		if (MOOD_REACTIONS.has(reaction) && !sounds.moods) return false;
		// Try each sound in a random order, so one cooling down doesn't silence the reaction.
		const options = [...(REACTION_SOUNDS[reaction] as readonly ChirpKind[])];
		while (options.length) {
			const [kind] = options.splice(Math.floor(Math.random() * options.length), 1);
			if (this.chirp(kind!)) return true;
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
		// Without permission to play, Chrome leaves resume() pending rather than failing it.
		await Promise.race([
			this.#audio.resume().catch(() => {}),
			new Promise((resolve) => setTimeout(resolve, 400)),
		]);
		if (this.#audio.ctx.state !== "running" || this.#snapshot.phase !== "closed") return false;
		await this.talk();
		return true;
	}

	/** The visitor looks about to talk to Wisp: warm up the bot check so the first turn is quick. */
	prepare() {
		this.#client.prepare();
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
		if (this.#serverListens() || this.#localEars?.ready || !this.#browserEarsSupported()) {
			return false;
		}
		return !this.#earsCached();
	}

	/** The device loaded its own ears on an earlier visit, so they'll load from disk. */
	#earsCached(): boolean {
		if (!this.#settings.features.deviceEars) return false;
		try {
			return !!localStorage.getItem(EARS_READY_KEY);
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
		if (!this.#settings.features.deviceEars || !this.#settings.features.voiceInput) {
			return Promise.resolve(null);
		}
		this.#localEarsLoad ??= import("./local-ears").then(
			({ LocalEars }) => {
				const ears = new LocalEars();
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
				(this.#browserEars = new BrowserEars({
					onSpeech: () => this.#hearing(),
					onInterim: (text) => {
						if (this.#listening) this.#set({ phase: "hearing", visitorLine: text });
					},
					onHeard: (text) => this.#heardWords(text),
					onQuiet: () => this.#listenAgainInBrowser(),
					onRefused: () => {
						this.#stopListening();
						this.#say(MOMENTS.noMic, { phase: "idle", typing: true, mood: "sad", visitorLine: "" });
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
		// Start the bot check while the permission prompt is open.
		void this.#client.ensurePass();
		if (this.#snapshot.canUseMic && this.#useBrowserEars()) {
			await this.#listenWithBrowser();
			// Next time, perhaps, this device hears on its own.
			void this.#loadLocalEars();
			return;
		}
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
		} catch {
			this.#say(MOMENTS.micDenied, { phase: "idle", typing: true, canUseMic: false, mood: "sad" });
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

	/** Cut Wisp off (tap, Escape, or the visitor talking over it). */
	interrupt(byVoice = false): boolean {
		const reply = this.#reply;
		if (!reply || reply.finished || !reply.committed) return false;
		this.#dropReply();
		if (!byVoice) this.chirp("heard");
		this.#set({ phase: this.#listening ? "listening" : "idle" });
		if (this.#listening) this.#armListenTimer();
		this.#listenAgainInBrowser();
		return true;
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
		this.#remember({ role: "visitor", text: question });
		this.#fallback ??= import("../../lib/wisp/fallback").catch(() => null);
		// Even on a day without AI, the server answers from Wisp's notes (published content and
		// the owner's knowledge), which know far more than the browser's offline notes.
		this.#set({ phase: "thinking", visitorLine: question, mood: "thinking" });
		this.#startTurn({ text: question }, true, question);
	}

	showTyping() {
		if (this.#snapshot.phase === "closed") this.#say(MOMENTS.typing, { phase: "idle" });
		this.#set({ typing: true });
	}

	/** The page changed. Context travels with each turn, so there is nothing to send. */
	updateContext() {}

	/** The tab was hidden: stop talking and listening at once. */
	pause() {
		if (this.#snapshot.phase === "closed") return;
		this.interrupt();
		this.#dropReply();
		this.#stopListening();
		this.#set({ phase: "idle", visitorLine: "" });
	}

	close() {
		this.#dropReply();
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
		this.close();
		this.#device?.stop();
		this.#local?.dispose();
		this.#local = undefined;
		this.#localEars?.dispose();
		this.#localEars = undefined;
		this.#audio?.dispose();
		this.#audio = undefined;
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
	 * the CMS allows it and the device can run it. Until it's ready (and on
	 * devices that can't), the studio and browser voices speak.
	 */
	#ensureLocal() {
		if (this.#localRequested || !this.#audio || this.#settings.voice.local !== "pocket") return;
		this.#localRequested = true;
		const speaker = this.#settings.voice.localSpeaker;
		// Just after the hello chirp. Its code, its downloads (low priority), and its work
		// (a worker) all wait for this tap, so visitors who never tap pay for none of it.
		setTimeout(() => {
			void import("./local-voice")
				.then(({ LocalVoice }) => {
					if (!this.#audio || this.#local) return;
					const local = new LocalVoice(speaker);
					this.#local = local;
					return local.prepare();
				})
				.catch(() => {});
		}, 400);
	}

	/** Whether the on-device voice can speak right now. */
	#localReady(): boolean {
		return !!this.#local?.ready && !!this.#audio && this.#snapshot.voiceOn;
	}

	#createAudio(): WispAudio {
		const audio = new WispAudio();
		audio.onFrame = (frame, output) => this.#onFrame(frame, output);
		audio.onSentence = (id, index) => {
			if (this.#reply?.id === id) this.#showSentence(index);
		};
		audio.onIdle = () => {
			this.#deafUntil = performance.now() + DEAF_AFTER_SPEECH_MS;
			this.#pump();
		};
		return audio;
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
		const line = this.#listenedBefore ? pick(LISTEN_AGAIN) : LISTEN_FIRST;
		this.#listenedBefore = true;
		this.#set({ phase: "listening", micOn: true, visitorLine: "", mood: "curious", heardBy });
		if (!this.#reply) this.#say(line);
		if (withChirp) this.chirp("listen");
		this.#armListenTimer();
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

		// What Wisp is playing, on the microphone's clock; the browser's own voice only by level.
		const playback = this.#device?.speaking
			? DEVICE_VOICE_DB
			: (output ?? (this.#audio?.speaking ? this.#audio.levelDb() : -120));
		if (this.#wispTalking() && !this.#bargedIn) {
			const event = vad.process(frame, playback, true);
			// Maybe someone talking over Wisp: it lowers its voice while the detector makes sure.
			if (event?.type === "duck" || event?.type === "unduck") {
				this.#audio?.duck(event.type === "duck");
			} else if (event?.type === "barge-in") {
				// The visitor is talking over Wisp: stop at once and let them be heard,
				// starting from a moment before the detector was sure.
				this.#bargedIn = true;
				this.interrupt(true);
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
		if (!this.#listening) return;
		const lastWisp = [...this.#history].reverse().find((item) => item.role === "wisp")?.text ?? "";
		if (isNoiseTranscript(text) || isLikelyEcho(text, lastWisp)) {
			// Breath, a cough, or Wisp's own echo: keep listening quietly.
			this.#set({ phase: "listening", visitorLine: "" });
			this.#armListenTimer();
			this.#listenAgainInBrowser();
			return;
		}
		const question = text.slice(0, WISP_LIMITS.textChars);
		this.#clearListenTimer();
		if (this.#snapshot.heardBy === "browser") this.chirp("heard");
		this.#remember({ role: "visitor", text: question });
		this.#fallback ??= import("../../lib/wisp/fallback").catch(() => null);
		this.#set({ phase: "thinking", visitorLine: question, mood: "thinking" });
		this.#startTurn({ text: question }, true, question);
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

	#startTurn(
		input: { text?: string; audio?: string },
		committed: boolean,
		question?: string,
		frames?: Float32Array[],
	) {
		this.#dropReply();
		// The browser's ears never listen while Wisp answers: they would hear Wisp.
		this.#browserEars?.stop();
		const reply: Reply = {
			id: ++this.#replyIds,
			sentences: new Map(),
			next: 0,
			done: false,
			finished: false,
			trailing: [],
			said: [],
			committed: false,
			held: [],
			abort: new AbortController(),
			question,
			frames,
		};
		this.#reply = reply;
		// A typed question is already the last history item: don't send it twice.
		const history = input.text ? this.#history.slice(0, -1) : this.#history;
		const body: TurnBody = {
			...input,
			history: history.slice(-WISP_LIMITS.historyItems),
			context: this.#hooks.context(),
			voice: this.#snapshot.voiceOn && (!!this.#audio || !!this.#device),
			local: this.#localReady(),
		};
		const deliver = (run: () => void) => {
			if (this.#reply !== reply || reply.finished) return;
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
			if (this.#reply === reply && reply.next === 0 && !reply.finished) this.chirp("hmm");
		}, THINKING_HMM_MS);
		this.#hooks.onHeard?.();
		const held = reply.held;
		reply.held = [];
		for (const run of held) run();
	}

	#onOutcome(reply: Reply, outcome: TurnOutcome) {
		if (outcome === "aborted") return;
		if (outcome === "ok") {
			reply.done = true;
			this.#pump();
			return;
		}
		this.#onError(reply, outcome);
	}

	#onEvent(reply: Reply, event: WispEvent) {
		switch (event.type) {
			case "transcript":
				this.#remember({ role: "visitor", text: event.text });
				this.#set({ phase: "thinking", visitorLine: event.text, mood: "thinking" });
				return;
			case "say": {
				const sentence: SentenceState = {
					text: event.text,
					mood: event.mood,
					actions: event.actions,
					mode: this.#modeFor(event.voice),
					shown: false,
					gotAudio: false,
				};
				if (sentence.mode === "studio") {
					// If no audio turns up, use the free voice instead.
					sentence.timer = setTimeout(() => this.#degrade(sentence), AUDIO_GRACE_MS);
				}
				reply.sentences.set(event.index, sentence);
				if (sentence.mode === "local") this.#speakLocal(reply, event.index, sentence);
				this.#pump();
				return;
			}
			case "spoken": {
				const sentence = reply.sentences.get(event.index);
				if (sentence && !sentence.gotAudio) this.#degrade(sentence);
				return;
			}
			case "act":
				reply.trailing.push({ after: event.after, actions: event.actions });
				this.#pump();
				return;
			case "notes":
				this.#goOffline(event.reason);
				return;
			case "done":
				reply.done = true;
				this.#pump();
				return;
			case "error":
				this.#onError(reply, event.code);
				return;
		}
	}

	#modeFor(voice: WispVoice): SentenceMode {
		if (voice === "studio" && this.#audio) return "studio";
		if (voice !== "none" && this.#localReady()) return "local";
		if (voice !== "none" && this.#canUseDeviceVoice()) return "device";
		return "caption";
	}

	/** Whether the browser's voice may read a sentence (sound on, and the CMS allows it). */
	#canUseDeviceVoice(): boolean {
		return !!this.#device && this.#snapshot.voiceOn && this.#settings.voice.fallback === "browser";
	}

	/** Studio or on-device audio failed for a sentence: read it with the free voice (or show it). */
	#degrade(sentence: SentenceState) {
		clearTimeout(sentence.timer);
		if ((sentence.mode !== "studio" && sentence.mode !== "local") || sentence.gotAudio) return;
		sentence.mode = this.#canUseDeviceVoice() ? "device" : "caption";
		this.#pump();
	}

	#onError(reply: Reply, code: WispErrorCode) {
		const { question, frames } = reply;
		this.#dropReply();
		if (code === "no_speech") {
			// Breath, a cough, or Wisp's own echo: keep listening quietly.
			if (this.#listening) {
				this.#set({ phase: "listening", visitorLine: "" });
				this.#armListenTimer();
			} else {
				this.#set({ phase: "idle" });
			}
			return;
		}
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
		const reply: Reply = {
			id: ++this.#replyIds,
			sentences: new Map(),
			next: 0,
			done: false,
			finished: false,
			trailing: [],
			said: [],
			committed: true,
			held: [],
			abort: new AbortController(),
		};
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
			notes.fallbackAnswer(question, this.#hooks.context().path).forEach((line, index) => {
				const sentence: SentenceState = {
					...line,
					mode: this.#modeFor("device"),
					shown: false,
					gotAudio: false,
				};
				reply.sentences.set(index, sentence);
				if (sentence.mode === "local") this.#speakLocal(reply, index, sentence);
			});
			reply.done = true;
			this.#pump();
		});
	}

	#onSpeech(reply: Reply, index: number, pcm: Uint8Array) {
		const sentence = reply.sentences.get(index);
		if (!sentence || sentence.mode !== "studio" || !this.#audio) return;
		if (!sentence.gotAudio && this.#studioBlocked(reply, index)) {
			// An earlier sentence is being read by another voice: don't talk over it.
			this.#degrade(sentence);
			return;
		}
		sentence.gotAudio = true;
		clearTimeout(sentence.timer);
		this.#audio.push(reply.id, index, pcm);
	}

	#studioBlocked(reply: Reply, index: number): boolean {
		if (this.#device?.speaking || this.#pumpTimer) return true;
		for (let i = reply.next; i < index; i++) {
			const earlier = reply.sentences.get(i);
			if (earlier && !earlier.shown && earlier.mode !== "studio" && earlier.mode !== "local") {
				return true;
			}
		}
		return false;
	}

	/**
	 * Has the on-device voice make one sentence. Sentences are made in order,
	 * each streaming into the same audio queue as studio speech, so the audio
	 * clock shows them as they start. If nothing comes out (or it would talk
	 * over another voice), the sentence falls back like a failed studio one.
	 */
	#speakLocal(reply: Reply, index: number, sentence: SentenceState) {
		const local = this.#local;
		const audio = this.#audio;
		if (!local || !audio) {
			this.#degrade(sentence);
			return;
		}
		const current = () => this.#reply === reply && !reply.finished && sentence.mode === "local";
		void local
			.speak(
				toSpeechText(sentence.text),
				(samples, sampleRate) => {
					if (!current()) return;
					if (!sentence.gotAudio) {
						if (this.#studioBlocked(reply, index)) {
							this.#degrade(sentence);
							return;
						}
						sentence.gotAudio = true;
						clearTimeout(sentence.timer);
					}
					audio.pushSamples(reply.id, index, samples, sampleRate);
				},
				() => {
					// Its turn to be made: give it the same grace as studio audio.
					if (current() && !sentence.gotAudio) {
						sentence.timer = setTimeout(() => this.#degrade(sentence), AUDIO_GRACE_MS);
					}
				},
			)
			.then(({ ok, behind }) => {
				if (behind) reply.slowLocal = true;
				if (current() && !ok) this.#degrade(sentence);
			});
	}

	/**
	 * Moves the reply forward, one sentence at a time. Studio sentences are
	 * shown by the audio clock as they start playing; device sentences when the
	 * browser starts reading them; captions are paced by reading time.
	 */
	#pump() {
		const reply = this.#reply;
		if (!reply || reply.finished || !reply.committed || this.#pumpTimer) return;
		if (this.#device?.speaking) return;
		const next = reply.sentences.get(reply.next);
		if (!next) {
			if (reply.done && !this.#audio?.speaking) this.#finishReply(reply);
			return;
		}
		if (next.shown) {
			reply.next++;
			this.#pump();
			return;
		}
		if (next.mode === "studio" || next.mode === "local") return; // its audio will show it
		if (this.#audio?.speaking) return; // wait for the sentence before it to finish
		const index = reply.next;
		if (next.mode === "device" && this.#device) {
			const device = this.#device;
			void device
				.speak(next.text, () => {
					if (this.#reply === reply) this.#showSentence(index);
				})
				.then((ok) => {
					if (this.#reply !== reply || reply.finished) return;
					if (!ok && !next.shown) {
						// The browser could not speak: show the words instead.
						next.mode = "caption";
					}
					this.#deafUntil = performance.now() + DEAF_AFTER_SPEECH_MS;
					this.#pump();
				});
			return;
		}
		this.#showSentence(index);
		this.#pumpTimer = setTimeout(() => {
			this.#pumpTimer = undefined;
			this.#pump();
		}, readingMs(next.text));
	}

	#showSentence(index: number) {
		const reply = this.#reply;
		const sentence = reply?.sentences.get(index);
		if (!reply || !sentence || sentence.shown) return;
		sentence.shown = true;
		clearTimeout(sentence.timer);
		reply.next = Math.max(reply.next, index + 1);
		reply.said.push(sentence.text);
		this.#say(sentence.text, { phase: "speaking", mood: sentence.mood });
		this.#runTrailing(reply, index - 1);
		if (sentence.actions.length) this.#hooks.onActions(sentence.actions);
	}

	#runTrailing(reply: Reply, upTo: number) {
		const due = reply.trailing.filter((t) => t.after <= upTo);
		if (!due.length) return;
		reply.trailing = reply.trailing.filter((t) => t.after > upTo);
		for (const item of due) this.#hooks.onActions(item.actions);
	}

	#finishReply(reply: Reply) {
		reply.finished = true;
		// It fell behind real time: this device keeps its other voices from now on.
		if (reply.slowLocal) this.#local?.markSlow();
		this.#runTrailing(reply, Number.POSITIVE_INFINITY);
		if (reply.said.length) {
			this.#remember({
				role: "wisp",
				text: reply.said.join(" ").slice(0, WISP_LIMITS.historyChars),
			});
		}
		this.#deafUntil = performance.now() + DEAF_AFTER_SPEECH_MS;
		if (this.#explainAfterReply) {
			this.#explainAfterReply = false;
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

	/** Forget the current reply: cancel its request, stop its audio and timers. */
	#dropReply() {
		clearTimeout(this.#pumpTimer);
		this.#pumpTimer = undefined;
		const reply = this.#reply;
		if (!reply) return;
		clearTimeout(reply.hmm);
		reply.abort.abort();
		if (reply.committed) {
			this.#audio?.stop();
			this.#device?.stop();
		}
		this.#local?.stop();
		for (const sentence of reply.sentences.values()) clearTimeout(sentence.timer);
		if (!reply.finished && reply.said.length) {
			this.#remember({
				role: "wisp",
				text: `${reply.said.join(" ")}…`.slice(0, WISP_LIMITS.historyChars),
			});
		}
		reply.finished = true;
		this.#reply = undefined;
	}

	#remember(item: WispHistoryItem) {
		this.#history.push(item);
		if (this.#history.length > WISP_LIMITS.historyItems) this.#history.shift();
	}
}
