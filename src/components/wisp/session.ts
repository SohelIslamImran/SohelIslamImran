import type * as Fallback from "../../lib/wisp/fallback";
import type { FallbackLine } from "../../lib/wisp/fallback";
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
import { WISP_LINES, type SpokenLines } from "../../lib/wisp/persona";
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
import { arrivalDownloadAllowed } from "../../lib/wisp/local-voice-policy";
import { deviceTraits, localVoiceCapable } from "./asset-cache";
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

export type WispPhase =
	"closed" | "waking" | "listening" | "hearing" | "thinking" | "speaking" | "idle";

export interface WispSnapshot {
	phase: WispPhase;
	caption: string;
	captionId: number;
	visitorLine: string;
	mood: WispMood;
	typing: boolean;
	micOn: boolean;
	voiceOn: boolean;
	canUseMic: boolean;
	heardBy: "device" | "server" | "browser";
	hello: string;
	consent: boolean;
	voiceLoad: number | null;
	engine: SpeechEngine | null;
	muted: boolean;
	voicing: boolean;
}

export type SpeechEngine = "pocket" | "studio" | "browser" | "captions";

export interface VoiceDiagnostics {
	engine: SpeechEngine | null;
	recent: SpeechEngine[];
	pocket: LocalVoiceDiagnostics | { state: "off" | "not requested"; reason?: string };
	crossOriginIsolated: boolean;
	muted: boolean;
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
	onHeard?: () => void;
	onLine?: (text: string, mood: WispMood) => void;
	onPause?: () => void;
	onYield?: (resumed: boolean) => void;
	onVisitorWords?: (text: string) => void;
	onVoiceReady?: () => void;
	onCommand?: (command: VoiceCommand) => void;
	hello?: () => string | undefined;
	consented?: () => boolean;
	persona?: SessionPersona;
}

export interface SessionPersona {
	lines: SpokenLines;
	answer: (question: string, history: readonly WispHistoryItem[]) => FallbackLine[];
	filmed?: (question: string) => string | undefined;
}

type SentenceMode = "studio" | "local" | "device" | "caption";

type SentenceStatus = "waiting" | "queued" | "playing" | "done";

interface SentenceState {
	index: number;
	text: string;
	mood: WispMood;
	actions: WispAction[];
	mode: SentenceMode;
	status: SentenceStatus;
	shown: boolean;
	shownAt?: number;
	track?: SpeechTrack;
	timer?: ReturnType<typeof setTimeout>;
	awaitVoice?: boolean;
	held?: ReturnType<typeof setTimeout>;
	waited?: boolean;
	noLocal?: boolean;
	cut?: boolean;
}

interface Reply {
	id: number;
	sentences: Map<number, SentenceState>;
	cursor: number;
	done: boolean;
	finished: boolean;
	trailing: { after: number; actions: WispAction[] }[];
	said: string[];
	committed: boolean;
	held: (() => void)[];
	abort: AbortController;
	question?: string;
	frames?: Float32Array[];
	hmm?: ReturnType<typeof setTimeout>;
	pace?: ReturnType<typeof setTimeout>;
	slowLocal?: boolean;
	scripted?: boolean;
	onEnd?: () => void;
	brief?: WispBrief;
	notes?: { text: string; mood: WispMood; actions: WispAction[]; voice: WispVoice }[];
	thinking?: boolean;
	broken?: boolean;
}

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

interface Suspended {
	reply: Reply;
	timer: ReturnType<typeof setTimeout>;
	hidden: boolean;
}

const PREROLL_FRAMES = 100;
const KEEP_SILENCE_MS = 340;
const DEAF_AFTER_SPEECH_MS = 280;
const LISTEN_TIMEOUT_MS = 40_000;
const AUDIO_GRACE_MS = 5_000;
const STREAM_STALL_MS = 4_000;
const BRAIN_FIRST_MS = 7_000;
const BRAIN_STALL_MS = 4_000;
const POCKET_SOON_LOADED = 0.4;
const VOICE_WAIT_MS = 2_500;
const CONSENT_VOICE_WAIT_MS = 3_500;
const AUTOPLAY_PROBE_MS = 400;
const WELCOME_TURN = -1;
const SUSPEND_MS = 12_000;
const HIDDEN_RESUME_MS = 90_000;
const THINKING_HMM_MS = 1_400;
const CLOCK_STALL_MS = 1_500;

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

function trace(event: string, data: Record<string, unknown> = {}) {
	if (!import.meta.env.DEV) return;
	const log = ((window as unknown as { __wispTrace?: unknown[] }).__wispTrace ??= []);
	log.push({ t: Math.round(performance.now()), event, ...data });
}

export class WispSession {
	#hooks: SessionHooks;
	#lines: SpokenLines;
	#listeners = new Set<() => void>();
	#snapshot: WispSnapshot;
	#audio: WispAudio | undefined;
	#device: DeviceVoice | undefined;
	#local: LocalVoice | undefined;
	#localRequested = false;
	#localLoading = false;
	#localCold = false;
	#spokeWith: SentenceMode | null = null;
	#studio: TrackSource = { speed: 1.5, grain: 0.12 };
	#holdAdvance = false;
	#welcomeHeard = false;
	#announcing: SpeechTrack | undefined;
	#autoplay: Promise<boolean> | undefined;
	#engines: SpeechEngine[] = [];
	#fallback: Promise<typeof Fallback | null> | undefined;
	#brain: DeviceBrain | null = null;
	#brainLoad: Promise<DeviceBrain | null> | undefined;
	#briefSystem: string | undefined;
	#client = new TurnClient();
	#ears: typeof Ears | undefined;
	#earsLoad: Promise<typeof Ears | null> | undefined;
	#vad: InstanceType<typeof Ears.VoiceActivityDetector> | undefined;
	#localEars: LocalEars | undefined;
	#localEarsLoad: Promise<LocalEars | null> | undefined;
	#disposed = false;
	#browserEars: BrowserEars | undefined;
	#browserEarsLoad: Promise<BrowserEars | null> | undefined;
	#browserEarsBroken = false;
	#hello: Promise<unknown> = Promise.resolve();
	#heardTicket = 0;
	#reply: Reply | undefined;
	#suspended: Suspended | undefined;
	#replyIds = 0;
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
	#offline: "budget" | "visitor_limit" | undefined;
	#offlineExplained = false;
	#explainAfterReply = false;
	#settings: WispClientSettings = DEFAULT_WISP_CLIENT_SETTINGS;
	#consented = false;
	#soundAllowed = false;
	#clockStopped = false;
	#stallTimer: ReturnType<typeof setTimeout> | undefined;

	constructor(hooks: SessionHooks) {
		this.#hooks = hooks;
		this.#lines = hooks.persona?.lines ?? WISP_LINES;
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
		if (this.#snapshot.phase !== "speaking" && this.#snapshot.engine) {
			this.#snapshot = { ...this.#snapshot, engine: null };
		}
		for (const listener of this.#listeners) listener();
	}

	#say(caption: string, patch: Partial<WispSnapshot> = {}) {
		this.#set({ caption, captionId: this.#snapshot.captionId + 1, ...patch });
	}

	configure(settings: WispClientSettings) {
		this.#settings = settings;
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

	get answers(): number {
		return this.#answers;
	}

	get replying(): boolean {
		const reply = this.#reply;
		return (!!reply?.committed && !reply.finished) || !!this.#suspended;
	}

	get outputLevel(): number {
		if (this.#audio?.speaking) return Math.min(1, this.#audio.level() * 4.5);
		return this.#device?.level(performance.now()) ?? 0;
	}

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

	setMuted(muted: boolean) {
		if (muted) this.#endAnnounce();
		this.#set({ muted });
		this.#audio?.setMuted(muted);
		this.#device?.setMuted(muted);
	}

	get inputLevel(): number {
		if (!this.#listening) return 0;
		return Math.max(0, Math.min(1, (this.#inputDb + 60) / 40));
	}

	chirp(kind: ChirpKind, detail?: SoundDetail): boolean {
		if (
			this.#snapshot.muted ||
			!this.#soundAllowed ||
			!this.#snapshot.voiceOn ||
			!this.#settings.sounds.enabled
		)
			return false;
		const speaking = !!this.#audio?.speaking || !!this.#device?.speaking;
		const played = !!this.#audio?.chirp(kind, {
			mood: this.#snapshot.mood,
			speaking,
			pan: detail?.pan,
			strength: detail?.strength,
			tune: detail?.tune,
		});
		if (played) this.#hooks.onChirp?.(kind);
		return played;
	}

	react(reaction: LifeReaction, detail?: SoundDetail): boolean {
		const sounds = this.#settings.sounds;
		if (reaction === "hover" && !sounds.hover) return false;
		if ((reaction === "pet" || reaction === "purr") && !sounds.petting) return false;
		if (MOOD_REACTIONS.has(reaction) && !sounds.moods) return false;
		const options = [...(REACTION_SOUNDS[reaction] as readonly ChirpKind[])];
		while (options.length) {
			const [kind] = options.splice(Math.floor(Math.random() * options.length), 1);
			if (this.chirp(kind!, detail)) return true;
		}
		return false;
	}

	express(face: FaceName): boolean {
		if (!this.#settings.sounds.expressions) return false;
		const kind = FACE_SOUNDS[face];
		return !!kind && this.chirp(kind);
	}

	async listenByLook(): Promise<boolean> {
		if (!this.canListenByLook() || this.#snapshot.phase !== "closed" || !audioSupportedHere()) {
			return false;
		}
		if (!this.#audio) {
			this.#audio = this.#createAudio();
			this.#applySound();
		}
		const audio = this.#audio;
		await Promise.race([
			audio.resume().catch(() => {}),
			new Promise((resolve) => setTimeout(resolve, 400)),
		]);
		if (this.#disposed || audio !== this.#audio) return false;
		if (audio.ctx.state !== "running" || this.#snapshot.phase !== "closed") return false;
		await this.talk();
		return true;
	}

	warmUp() {
		if (this.#disposed) return;
		this.prepareVoice("arrival");
		void this.#loadBrain();
		if (this.#settings.sounds.enabled) void prefetchSounds();
		void deviceTraits().then((traits) => {
			if (this.#disposed) return;
			const desktop =
				traits.mobile === false &&
				traits.connectionType !== "cellular" &&
				(!traits.downlink || traits.downlink >= 5) &&
				!traits.saveData &&
				(!traits.effectiveType || traits.effectiveType === "4g");
			if (desktop) this.prepareVoice("intent");
			if (
				!this.#serverListens() &&
				this.#settings.features.deviceEars &&
				this.#snapshot.canUseMic
			) {
				const size =
					this.#settings.features.deviceEarsModel === "kirinki" ? 250_000_000 : 75_000_000;
				if (
					this.#earsCached() ||
					arrivalDownloadAllowed(traits, size) ||
					(desktop && this.#settings.features.deviceEarsModel !== "kirinki")
				)
					void this.#loadLocalEars();
			}
		});
	}

	get energy(): number | null {
		const ears = this.#localEars;
		const hearing = ears?.coming;
		if (!this.voiceComing && !hearing) return null;
		const voice = this.voiceComing ? (this.#snapshot.voiceLoad ?? 0.04) : 1;
		const listener = hearing ? Math.min(0.92, 0.04 + 0.88 * ears.progress) : 1;
		return Math.min(voice, listener);
	}

	prepare() {
		this.#client.prepare();
		void this.#loadBrain();
		if (this.#settings.sounds.enabled) void prefetchSounds();
		if (this.#settings.features.voiceInput && this.#snapshot.canUseMic) {
			void this.#loadEars();
			if (this.#useBrowserEars()) void this.#loadBrowserEars();
		}
	}

	#serverListens(): boolean {
		return !this.#offline || (this.#offline === "budget" && !!this.#settings.backupEars);
	}

	#micCanHear(): boolean {
		const local = this.#localEars;
		if (this.#serverListens() || local?.ready || local?.coming) return true;
		if (local || !this.#settings.features.deviceEars) return false;
		return true;
	}

	#browserEarsSupported(): boolean {
		return (
			this.#settings.features.browserEars &&
			typeof window !== "undefined" &&
			("SpeechRecognition" in window || "webkitSpeechRecognition" in window)
		);
	}

	#useBrowserEars(): boolean {
		if (
			this.#browserEarsBroken ||
			this.#serverListens() ||
			this.#localEars?.ready ||
			this.#localEars?.coming ||
			!this.#browserEarsSupported()
		) {
			return false;
		}
		return !!this.#localEars || !this.#earsCached();
	}

	#earsCached(): boolean {
		if (!this.#settings.features.deviceEars) return false;
		try {
			const version = localStorage.getItem(EARS_READY_KEY);
			return !!version?.startsWith(`${this.#settings.features.deviceEarsModel}-`);
		} catch {
			return false;
		}
	}

	canListenByLook(): boolean {
		if (!this.#settings.features.voiceInput || !this.#snapshot.canUseMic) return false;
		if (this.#offline === "visitor_limit") return false;
		return this.#serverListens() || !!this.#localEars?.ready || this.#earsCached();
	}

	canListen(): boolean {
		const { voiceInput } = this.#settings.features;
		if (!voiceInput || !this.#snapshot.canUseMic || this.#offline === "visitor_limit") return false;
		return this.#micCanHear() || this.#browserEarsSupported();
	}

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
								if (reason === "unavailable" && this.#settings.features.deviceEars && this.#audio) {
									this.#browserEarsBroken = true;
									void this.#listenWithMic(false);
									return;
								}
								this.#say(this.#lines.moments.noMic, {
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

	async talk(): Promise<void> {
		const first = this.#snapshot.phase === "closed";
		this.#endAnnounce();
		if (this.#offline && !this.canListen()) {
			const explained = this.#offlineExplained;
			this.#offlineExplained = true;
			this.#say(explained ? this.#lines.moments.typing : this.#offlineLine(), {
				phase: "idle",
				typing: true,
				mood: explained ? "curious" : "sleepy",
			});
			return;
		}
		if (this.#snapshot.canUseMic && !this.#consented && !(this.#hooks.consented?.() ?? true)) {
			this.#enableSound(false);
			if (!this.#serverListens()) void this.#loadLocalEars();
			this.#set({ phase: "idle", consent: true, typing: false, caption: "", mood: "curious" });
			void this.#askForConsent();
			return;
		}
		this.#enableSound();
		this.#set({ consent: false });
		void this.#client.ensurePass();
		if (this.#reply?.scripted) this.#dropReply();
		if (this.#snapshot.canUseMic && this.#useBrowserEars()) {
			await this.#listenWithBrowser();
			void this.#loadLocalEars();
			return;
		}
		await this.#listenWithMic(first);
	}

	async #listenWithMic(first: boolean) {
		const audio = this.#audio;
		if (!this.#snapshot.canUseMic || !audio) {
			this.#set({ phase: "idle", typing: true });
			if (first) this.#say(this.#lines.moments.noMic);
			return;
		}
		this.#set({ phase: "waking", typing: false, visitorLine: "", mood: "curious" });
		const ears = this.#loadEars();
		try {
			await audio.startMic();
		} catch (error) {
			const refused = !(error instanceof CaptureError);
			if (refused) this.#set({ canUseMic: false });
			if (this.#snapshot.phase === "waking") {
				const line = refused ? this.#lines.moments.micDenied : this.#lines.moments.offline;
				this.#say(line, { phase: "idle", typing: true, mood: "sad" });
			}
			return;
		}
		if (!(await ears)) {
			this.#audio?.stopMic();
			if (this.#snapshot.phase === "waking") {
				this.#say(this.#lines.moments.offline, { phase: "idle", typing: true, mood: "sad" });
			}
			return;
		}
		if (this.#snapshot.phase !== "waking") {
			this.#audio?.stopMic();
			return;
		}
		if (!this.#serverListens()) void this.#loadLocalEars();
		this.#startListening(true);
	}

	consent(): Promise<void> {
		if (this.#snapshot.consent && this.#snapshot.caption !== this.#lines.consent)
			return Promise.resolve();
		this.#consented = true;
		return this.talk();
	}

	async #askForConsent() {
		const audio = this.#audio;
		const current = () =>
			!this.#disposed && this.#snapshot.consent && this.#snapshot.phase !== "closed";
		if (
			audio &&
			!this.#hooks.persona &&
			this.#settings.voice.localSpeaker === "alba" &&
			this.#awaitingVoice()
		) {
			const clip = await fetch("/wisp-invitation.mp3", { signal: AbortSignal.timeout(1600) })
				.then(async (response) =>
					response.ok ? audio.ctx.decodeAudioData(await response.arrayBuffer()) : null,
				)
				.catch(() => null);
			if (!current()) return;
			if (clip && !this.#snapshot.muted && !this.#clockStopped) {
				this.#sayAloud(this.#lines.consent, "shy", clip);
				return;
			}
		}
		if (!this.#canSayAloud() && this.#awaitingVoice()) {
			this.#startLocal(true);
			await this.voiceWithin(CONSENT_VOICE_WAIT_MS);
		}
		if (!current()) return;
		if (this.#canSayAloud()) this.#sayAloud(this.#lines.consent, "shy");
		else this.#say(this.#lines.consent, { mood: "shy", typing: true });
	}

	declineMic() {
		this.showTyping();
	}

	stopListening(quietly = false) {
		this.#stopListening();
		if (this.#snapshot.phase === "listening" || this.#snapshot.phase === "hearing") {
			if (quietly) return this.#set({ phase: "idle", visitorLine: "" });
			this.#say(this.#lines.moments.restedMic, {
				phase: "idle",
				visitorLine: "",
				typing: false,
				mood: "neutral",
			});
		}
	}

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

	#suspend(hidden = false): boolean {
		const reply = this.#reply;
		if (!reply || reply.finished || !reply.committed) return false;
		trace("suspend", { turn: reply.id, hidden });
		this.#discardSuspended();
		this.#audio?.player.pause();
		this.#audio?.duck(false);
		this.#device?.stop();
		clearTimeout(reply.pace);
		reply.pace = undefined;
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

	#pausedWords(): string {
		return this.#suspended?.reply.said.join(" ") ?? "";
	}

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

	async ask(text: string, options: { voice?: boolean } = {}) {
		const question = text.trim().slice(0, WISP_LIMITS.textChars);
		if (!question) return;
		this.interrupt();
		if (this.#command(question)) return;
		if (options.voice) this.#enableSound();
		this.#hooks.onVisitorWords?.(question);
		this.#remember({ role: "visitor", text: question });
		if (this.#filmed(question)) return;
		this.#fallback ??= import("../../lib/wisp/fallback").catch(() => null);
		void this.#loadBrain();
		this.#set({ phase: "thinking", visitorLine: question, mood: "thinking" });
		this.#startTurn({ text: question }, true, question);
	}

	showTyping() {
		if (this.#snapshot.consent) {
			this.#endAnnounce();
			this.#dropReply();
		}
		if (this.#snapshot.phase === "closed" || this.#snapshot.consent) {
			this.#say(this.#lines.moments.typing, { phase: "idle" });
		}
		this.#set({ typing: true, consent: false });
	}

	updateContext() {}

	pause() {
		this.#endAnnounce();
		if (this.#snapshot.phase === "closed") return;
		const kept = this.#suspend(true);
		if (!kept) this.#dropReply();
		this.#stopListening();
		this.#set({ phase: "idle", visitorLine: "" });
	}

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

	#enableSound(playCue = true) {
		if (playCue) this.#soundAllowed = true;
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
		this.#hello = (this.#audio?.resume() ?? Promise.resolve())
			.then(() => this.#audio?.soundsReady)
			.then(() => first && playCue && this.chirp("hello"))
			.catch(() => {});
	}

	#ensureLocal() {
		if (this.#localRequested || !this.#audio || this.#settings.voice.local !== "pocket") return;
		this.#localRequested = true;
		setTimeout(() => this.#startLocal(true), this.#local || this.#localLoading ? 0 : 400);
	}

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
				local.onProgress = (fraction) => this.#set({ voiceLoad: Math.min(0.85, fraction * 0.85) });
				local.onStateChange = (state) => this.#onLocalState(state);
				return local.prepare({ cold: this.#localCold });
			})
			.catch(() => {})
			.finally(() => {
				this.#localLoading = false;
			});
	}

	#pocketPossible(): boolean {
		if (this.#settings.voice.local !== "pocket") return false;
		const state = this.#local?.state;
		if (state === "failed" || state === "slow" || state === "unsupported") return false;
		if (state) return true;
		return localVoiceCapable();
	}

	#pocketSoon(): boolean {
		if (this.#localReady()) return true;
		if (!this.#pocketPossible()) return false;
		const state = this.#local?.state;
		if (state === "loading") return true;
		return state === "downloading" && (this.#snapshot.voiceLoad ?? 0) >= POCKET_SOON_LOADED;
	}

	probeAutoplay(): Promise<boolean> {
		this.#autoplay ??= probeAutoplay(AUTOPLAY_PROBE_MS);
		return this.#autoplay;
	}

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
		const until = Date.now() + (track.duration ?? 0) * 1000 + 15_000;
		const settle = () => {
			if (this.#announcing !== track) return;
			if (!audio.speaking || Date.now() > until) this.#endAnnounce();
			else setTimeout(settle, 120);
		};
		setTimeout(settle, 200);
		return ok;
	}

	#endAnnounce() {
		const track = this.#announcing;
		if (!track) return;
		if (this.#audio?.player.heard(track)) this.#welcomeHeard = true;
		this.#announcing = undefined;
		this.#audio?.player.cancel(track);
		this.#local?.stop();
		this.#set({ voicing: false });
	}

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
			this.#set({ voiceLoad: Math.max(this.#snapshot.voiceLoad ?? 0, 0.6) });
			return;
		}
		this.#set({ voiceLoad: null });
		if (state === "deferred") return;
		if (state === "ready") this.#hooks.onVoiceReady?.();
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

	get voiceComing(): boolean {
		const state = this.#local?.state;
		return this.#localLoading || state === "idle" || state === "downloading" || state === "loading";
	}

	get voiceReady(): boolean {
		return !!this.#local?.ready;
	}

	#localReady(): boolean {
		return !!this.#local?.ready && !!this.#audio && this.#snapshot.voiceOn && !this.#clockStopped;
	}

	#createAudio(): WispAudio {
		const audio = new WispAudio();
		audio.onFrame = (frame, output) => this.#onFrame(frame, output);
		audio.onRunningChange = (running) => this.#onClock(running);
		audio.onMicEnded = () => {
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

	#sentenceFor(track: SpeechTrack): SentenceState | undefined {
		const reply = this.#reply;
		if (!reply || reply.id !== track.turn || reply.finished) return undefined;
		const sentence = reply.sentences.get(track.index);
		return sentence?.track === track ? sentence : undefined;
	}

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

	#watchClock() {
		if (this.#stallTimer || this.#audio?.running !== false) return;
		this.#stallTimer = setTimeout(() => {
			this.#stallTimer = undefined;
			if (this.#audio?.running !== false) return;
			this.#clockStopped = true;
			this.#bypassPlayer();
		}, CLOCK_STALL_MS);
	}

	#bypassPlayer() {
		const reply = this.#reply;
		const audio = this.#audio;
		if (!reply || reply.finished || !reply.committed || !audio) return;
		let moved = false;
		let making = false;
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

	#wispTalking(): boolean {
		const reply = this.#reply;
		return (
			(!!reply?.committed && !reply.finished) ||
			!!this.#audio?.speaking ||
			!!this.#device?.speaking ||
			performance.now() < this.#deafUntil
		);
	}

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
		if (!this.#reply) {
			if (first && !this.#welcomeHeard) {
				const hello = this.#firstHello();
				this.#set({ hello });
				this.#sayAloud(hello, "happy");
			} else this.#say(pick(this.#lines.again));
		}
		this.#armListenTimer();
	}

	#firstHello(): string {
		return this.#hooks.hello?.() ?? this.#lines.first;
	}

	async #listenWithBrowser() {
		this.#set({ phase: "waking", typing: false, visitorLine: "", mood: "curious" });
		const ears = await this.#loadBrowserEars();
		await Promise.race([this.#hello, new Promise((resolve) => setTimeout(resolve, 600))]);
		if (this.#snapshot.phase !== "waking") return;
		if (!ears) {
			this.#say(this.#lines.moments.offline, { phase: "idle", typing: true, mood: "sad" });
			return;
		}
		this.#listening = true;
		this.#announceListening(true, "browser");
		if (this.#reply && !this.#reply.finished) return;
		if (!ears.start()) {
			this.#stopListening();
			this.#say(this.#lines.moments.noMic, { phase: "idle", typing: true, mood: "sad" });
		}
	}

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
			this.#say(this.#lines.moments.sleepyMic, { phase: "idle", mood: "sleepy" });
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

		const playback = ears.VoiceActivityDetector.playback(
			output ?? (this.#audio?.speaking ? this.#audio.levelDb() : -120),
			{ browserVoice: !!this.#device?.speaking, muted: this.#snapshot.muted },
		);
		if (this.#wispTalking() && !this.#bargedIn) {
			const event = vad.process(frame, playback, true);
			if (event?.type === "duck" || event?.type === "unduck") {
				this.#audio?.duck(event.type === "duck");
			} else if (event?.type === "barge-in") {
				this.#bargedIn = true;
				this.#audio?.duck(false);
				this.#suspend();
				this.#utterance = this.#preroll.slice(-event.preRollFrames);
				this.#hearing();
			}
			return;
		}

		this.#utterance?.push(frame);
		const event = vad.process(frame, playback, false);
		if (!event) return;
		switch (event.type) {
			case "start":
				this.#utterance = this.#preroll.slice(-(event.preRollFrames + 6));
				this.#hearing();
				return;
			case "eager": {
				this.#hooks.onPause?.();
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

	#sendUtterance(frames: Float32Array[]) {
		if (this.#serverListens())
			this.#startTurn({ audio: this.#wav(frames) }, true, undefined, frames);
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
		else if (local?.ready) {
			this.#set({ phase: "listening", visitorLine: "", mood: "curious" });
			this.#armListenTimer();
			this.chirp("hmm");
		} else if (this.#useBrowserEars()) {
			this.#stopListening();
			await this.#listenWithBrowser();
		} else this.#noEars();
	}

	#heardWords(text: string) {
		trace("heard", { text });
		if (!this.#listening) return;
		const lastWisp = [...this.#history].reverse().find((item) => item.role === "wisp")?.text ?? "";
		const heardBefore = [lastWisp, this.#pausedWords()].filter(Boolean).join(" ");
		if (isNoiseTranscript(text) || isLikelyEcho(text, heardBefore)) {
			if (this.#resumeSuspended()) return;
			this.#set({ phase: "listening", visitorLine: "" });
			this.#armListenTimer();
			this.#listenAgainInBrowser();
			return;
		}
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
		if (this.#filmed(question)) return;
		this.#fallback ??= import("../../lib/wisp/fallback").catch(() => null);
		this.#set({ phase: "thinking", visitorLine: question, mood: "thinking" });
		this.#startTurn({ text: question, heard: true }, true, question);
	}

	#filmed(question: string): boolean {
		const said = this.#hooks.persona?.filmed?.(question);
		if (said === undefined) return false;
		this.#dropReply();
		this.#stopListening();
		this.#remember({ role: "wisp", text: said.slice(0, WISP_LIMITS.historyChars) });
		this.#answers++;
		this.#set({ phase: "idle", visitorLine: question });
		return true;
	}

	#command(text: string): boolean {
		const command = voiceCommand(text);
		if (!command || !this.#hooks.onCommand) return false;
		trace("command", { command });
		if (command === "stop") this.#discardSuspended();
		this.#hooks.onCommand(command);
		if (this.#snapshot.phase === "closed") return true;
		if (!this.#listening) {
			const { phase } = this.#snapshot;
			if ((phase === "thinking" || phase === "hearing") && !this.#reply) {
				this.#set({ phase: "idle", visitorLine: "" });
			}
			return true;
		}
		if (command !== "stop" && command !== "sing" && command !== "split" && this.#resumeSuspended())
			return true;
		this.#discardSuspended();
		this.#set({ phase: "listening", visitorLine: "" });
		this.#armListenTimer();
		this.#listenAgainInBrowser();
		return true;
	}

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
		this.#browserEars?.stop();
		const reply = this.#newReply(false, question, frames);
		this.#reply = reply;
		if (input.audio && frames) this.#mirror(frames);
		const history = input.text ? this.#history.slice(0, -1) : this.#history;
		const paused = input.audio ? this.#pausedWords() : "";
		const sent = paused
			? [
					...history,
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

	#mirror(frames: Float32Array[]) {
		const ears = this.#ears;
		const audio = this.#audio;
		if (!ears || !audio) return;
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
		if (reply.brief && ended) {
			this.#thinkOnDevice(reply);
			return;
		}
		if (reply.thinking) return;
		if (outcome === "cut" && !reply.sentences.size && !reply.done) {
			this.#onError(reply, "unavailable");
			return;
		}
		if (ended) {
			reply.done = true;
			for (const sentence of reply.sentences.values()) {
				if (sentence.mode === "studio") this.#audioComplete(sentence, outcome === "ok");
			}
			this.#advance();
			return;
		}
		this.#onError(reply, outcome);
	}

	#onEvent(reply: Reply, event: WispEvent) {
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
		if (this.#reply === reply && event.type !== "error") this.#discardSuspended();
		switch (event.type) {
			case "transcript": {
				const last = this.#history.at(-1);
				if (reply.question !== undefined && last?.role === "visitor") last.text = event.text;
				else this.#remember({ role: "visitor", text: event.text });
				reply.question &&= event.text;
				this.#hooks.onVisitorWords?.(event.text);
				if (this.#reply === reply && this.#filmed(event.text)) return;
				if (this.#reply === reply) {
					this.#set({ phase: "thinking", visitorLine: event.text, mood: "thinking" });
				}
				return;
			}
			case "say":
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
		line: {
			text: string;
			mood: WispMood;
			actions: WispAction[];
			mode: SentenceMode;
			clip?: AudioBuffer;
		},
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
			if (line.clip) {
				sentence.track.push(line.clip);
				sentence.track.finish();
			} else if (local) this.#speakLocal(reply, sentence);
		}
		this.#advance();
	}

	tell(text: string, mood: WispMood, actions: WispAction[] = []): Promise<void> {
		this.#discardSuspended();
		this.#endAnnounce();
		this.#clearListenTimer();
		this.#remember({ role: "wisp", text });
		return this.#recite(text, mood, actions);
	}

	#sayAloud(text: string, mood: WispMood, clip?: AudioBuffer): Promise<void> | null {
		if (!clip && !this.#canSayAloud() && !this.#awaitingVoice()) {
			this.#say(text, { mood });
			return null;
		}
		return this.#recite(text, mood, [], clip);
	}

	#recite(text: string, mood: WispMood, actions: WispAction[], clip?: AudioBuffer): Promise<void> {
		this.#dropReply();
		const reply = this.#newReply(true);
		reply.scripted = true;
		reply.done = true;
		this.#reply = reply;
		const over = new Promise<void>((resolve) => (reply.onEnd = resolve));
		this.#addSentence(reply, 0, {
			text,
			mood,
			actions,
			mode: clip ? "local" : this.#modeFor("device"),
			clip,
		});
		return over;
	}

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

	#canUseDeviceVoice(rescue = this.#clockStopped): boolean {
		const spoke = this.#spokeWith;
		if (!rescue && spoke && spoke !== "device") return false;
		const invitation = this.#snapshot.consent && this.#device?.ready;
		if (!rescue && spoke !== "device" && !invitation && this.#pocketPossible()) return false;
		return !!this.#device && this.#snapshot.voiceOn && this.#settings.voice.fallback === "browser";
	}

	#awaitingVoice(): boolean {
		return (
			!this.#snapshot.muted &&
			!this.#localReady() &&
			this.#pocketPossible() &&
			(!this.#spokeWith || this.#spokeWith === "local")
		);
	}

	#audioComplete(sentence: SentenceState, whole = true) {
		const track = sentence.track;
		if (!track || track.complete) return;
		clearTimeout(sentence.timer);
		sentence.timer = undefined;
		if (!whole && track.hasAudio) this.#cutShort(sentence);
		const streamed = (track.lastPushAt - track.firstPushAt) / 1000;
		if (sentence.mode === "studio" && track.duration >= 1.5 && streamed > 0.25) {
			this.#studio.speed = clamp(blend(this.#studio.speed, track.duration / streamed), 0.5, 6);
		}
		if (track.hasAudio) track.finish();
		else this.#degrade(sentence);
	}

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

	#armStreamWatch(sentence: SentenceState) {
		clearTimeout(sentence.timer);
		sentence.timer = setTimeout(() => {
			sentence.timer = undefined;
			const track = sentence.track;
			if (!track || track.complete) return;
			if (document.hidden) {
				this.#armStreamWatch(sentence);
				return;
			}
			if (sentence.mode === "local") this.#local?.stop();
			this.#audioComplete(sentence, false);
		}, STREAM_STALL_MS);
	}

	#degrade(sentence: SentenceState) {
		trace("degrade", { index: sentence.index, had: sentence.track?.duration ?? 0 });
		clearTimeout(sentence.timer);
		const track = sentence.track;
		if ((sentence.mode !== "studio" && sentence.mode !== "local") || !track) return;
		if (track.hasAudio) {
			track.finish();
			return;
		}
		this.#rehome(sentence);
		this.#advance();
	}

	#rehome(sentence: SentenceState) {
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
		if (track && player) {
			this.#holdAdvance = true;
			try {
				player.cancel(track);
			} finally {
				this.#holdAdvance = false;
			}
		}
	}

	#armGrace(sentence: SentenceState) {
		if (sentence.track?.hasAudio || sentence.timer) return;
		sentence.timer = setTimeout(() => {
			sentence.timer = undefined;
			if (!sentence.track?.hasAudio) this.#degrade(sentence);
		}, AUDIO_GRACE_MS);
	}

	#onError(reply: Reply, code: WispErrorCode) {
		trace("error", { turn: reply.id, code });
		if (this.#suspended?.reply === reply) {
			this.#discardSuspended();
			return;
		}
		const { question, frames } = reply;
		if (code === "no_speech") {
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
			this.#say(this.#lines.moments.rateLimited, {
				phase: this.#listening ? "listening" : "idle",
				mood: "sad",
				visitorLine: "",
			});
			if (this.#listening) this.#armListenTimer();
			return;
		}
		if (code === "budget" || code === "visitor_limit") {
			this.#goOffline(code);
			if (frames && this.#listening && !this.#serverListens()) {
				void this.#hearOnDevice(frames);
				return;
			}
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
		if (question) {
			this.#answerOffline(question);
			return;
		}
		if (frames && this.#listening && this.#micCanHear() && this.#settings.features.deviceEars) {
			this.#offline ??= "budget";
			void this.#hearOnDevice(frames);
			return;
		}
		this.chirp("oops");
		this.#stopListening();
		this.#say(this.#lines.moments.offline, {
			phase: "idle",
			typing: true,
			mood: "sad",
			visitorLine: "",
		});
	}

	#goOffline(reason: "budget" | "visitor_limit") {
		this.#offline = reason;
		if (reason === "budget") {
			if (this.#serverListens() || this.#snapshot.heardBy === "browser") return;
			if (this.#listening && this.#micCanHear()) {
				void this.#loadLocalEars();
				this.#set({ heardBy: "device" });
				return;
			}
			if (this.#localEars?.ready) return;
		}
		if (this.#listening) {
			this.#stopListening();
			if (!this.#offlineExplained) this.#explainAfterReply = true;
		}
		this.#set({ typing: true });
	}

	#offlineLine(): string {
		return this.#offline === "visitor_limit"
			? this.#lines.moments.visitorLimit
			: this.#lines.moments.budget;
	}

	#answerOffline(question: string) {
		this.#dropReply();
		const reply = this.#newReply(true);
		this.#reply = reply;
		this.#set({ phase: "thinking", visitorLine: question, mood: "thinking" });
		void (this.#fallback ?? Promise.resolve(null)).then((notes) => {
			if (this.#reply !== reply || reply.finished) return;
			const persona = this.#hooks.persona;
			if (!notes && !persona) {
				this.#dropReply();
				this.chirp("oops");
				this.#say(this.#lines.moments.offline, {
					phase: "idle",
					typing: true,
					mood: "sad",
					visitorLine: "",
				});
				return;
			}
			const allow = allowanceFrom(this.#settings);
			const lines =
				persona?.answer(question, this.#history.slice(0, -1)) ??
				notes?.fallbackAnswer(question, this.#hooks.context().path, allow) ??
				[];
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
				void 0;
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
					if (current()) this.#armGrace(sentence);
				},
			)
			.then(({ complete, behind }) => {
				if (behind) reply.slowLocal = true;
				if (current()) this.#audioComplete(sentence, complete);
			});
	}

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
		let previous = current;
		for (let i = reply.cursor + 1; ; i++) {
			const next = reply.sentences.get(i);
			const audioPair = (sentence: SentenceState) =>
				(sentence.mode === "studio" || sentence.mode === "local") && !!sentence.track;
			if (!next || !audioPair(previous) || previous.status === "waiting" || !audioPair(next)) break;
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

	#begin(reply: Reply, sentence: SentenceState) {
		const audio = this.#audio;
		const waitsForVoice = sentence.mode === "caption" && sentence.awaitVoice;
		const audioMode = sentence.mode === "local" || sentence.mode === "studio";
		if (audioMode && this.#spokeWith && this.#spokeWith !== sentence.mode && !sentence.shown) {
			this.#rehome(sentence);
			if (this.#spokeWith === "local") this.#toLocal(reply, sentence);
		}
		const spoke = this.#spokeWith;
		if (sentence.mode === "device" && spoke && spoke !== "device" && !this.#clockStopped) {
			if (spoke === "local" && this.#localReady()) this.#toLocal(reply, sentence);
			else sentence.mode = "caption";
		}
		if ((sentence.mode === "device" || waitsForVoice) && this.#localReady())
			this.#toLocal(reply, sentence);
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
			this.#watchClock();
			return;
		}
		if (audio?.speaking) return;
		sentence.status = "playing";
		if (sentence.mode === "device" && this.#device) {
			const device = this.#device;
			void device
				.speak(toSpeechText(sentence.text), () => {
					if (this.#reply === reply) this.#showSentence(sentence);
				})
				.then((ok) => {
					if (this.#reply !== reply || reply.finished || sentence.status !== "playing") return;
					this.#deafUntil = performance.now() + DEAF_AFTER_SPEECH_MS;
					if (!ok && !sentence.shown) {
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
			if (reply && sentence.shown) {
				const engine = ENGINE_OF[sentence.mode];
				const patch = { phase: "speaking" as const, mood: sentence.mood, engine };
				if (this.#snapshot.caption === sentence.text) this.#set(patch);
				else this.#say(sentence.text, patch);
			}
			return;
		}
		sentence.shown = true;
		sentence.shownAt = performance.now();
		if (!sentence.track || sentence.track.complete) clearTimeout(sentence.timer);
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
		if (reply.slowLocal) this.#local?.markSlow();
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

	#abandon(reply: Reply) {
		clearTimeout(reply.hmm);
		clearTimeout(reply.pace);
		reply.abort.abort();
		if (!reply.finished) reply.onEnd?.();
		reply.finished = true;
		if (this.#reply === reply) this.#reply = undefined;
	}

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
