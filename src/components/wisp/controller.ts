import type * as Offers from "../../lib/wisp/offers";
import { MOMENTS, refusalFor } from "../../lib/wisp/persona";
import { allowanceFrom, commandSwitch, type VoiceCommand } from "../../lib/wisp/commands";
import type { WispAction, WispContext } from "../../lib/wisp/protocol";
import type { WispClientSettings } from "../../lib/wisp/settings";
import type { Point } from "../../lib/wisp/spatial";
import type * as Welcome from "../../lib/wisp/welcome";
import {
	EMPTY_WELCOME_MEMORY,
	clockOf,
	type ArrivalSource,
	type WelcomeContext,
} from "../../lib/wisp/welcome-context";
import type { DirectorHooks, WispDirector } from "./director";
import type * as Haptics from "./haptics";
import type { Haptic } from "./haptics";
import { WispLife, type LifeElements } from "./life";
import { WispSession, type WispPhase } from "./session";
import { SoulStore } from "./soul-store";
import type * as Tricks from "./tricks";
import {
	arrival,
	headingsInView,
	landing,
	recentDeeds,
	recentPaths,
	recordDeeds,
	siteLook,
} from "./visit";

/**
 * Everything the companion does that isn't rendering: it owns the session,
 * the director, and the life engine, and wires them to the page (keys,
 * clicks, visibility, the intro, offers, thoughts). React creates one per
 * companion, feeds it settings and the current path, and reads its state.
 */

const OFFER_GAP_S = 45;
/** Offer lines load lazily, a little before Wisp's first calm moment (at 9 s) can ask for one. */
const OFFERS_LOAD_MS = 6000;
/** Page tricks load a little after Wisp settles in. */
const TRICKS_LOAD_MS = 5000;
const IDLE_CLOSE_MS = 22_000;
/** Look-to-talk: how long the pointer rests on Wisp, and the pause before trying again. */
/** The director chunk: before the hello's sparkles (the intro waits about 2 s). */
const DIRECTOR_LOAD_MS = 800;
const LOOK_DWELL_MS = 1000;
const LOOK_RETRY_MS = 15_000;
/** Two taps this close are a double tap (mute). A single tap mid-conversation waits this long. */
const DOUBLE_TAP_MS = 280;
/** On a first visit, the welcome shows this long before Wisp explains how to talk to it. */
const HOW_TO_AFTER_MS = 5500;
/** A welcome's second act follows its first this much later. */
const ACT_GAP_MS = 1200;
/** An act the body was too busy for (still landing) is tried once more this much later. */
const ACT_RETRY_MS = 700;
/** After Wisp's first frame, its own voice starts loading (at the next idle moment). */
const VOICE_AFTER_DRAW_MS = 600;
/** How long a pointer rests on Wisp before it counts as interest in its voice. */
const LINGER_MS = 350;
/** The welcome waits this long at most for its own voice, still loading from the device, to say it aloud. */
const WELCOME_VOICE_WAIT_MS = 4000;
/** How long a whisper (a status or a one-time tip) stays beside Wisp. */
const WHISPER_MS = 2600;
const TIP_MS = 7000;

const TARGET_NAME = /^[a-z0-9:-]{1,80}$/i;

export interface Thought {
	line: string;
	/** Asked out loud on the visitor's behalf when they tap it; otherwise a tap starts listening. */
	question?: string;
	intro?: boolean;
}

/** A brief line beside Wisp that isn't something it says: "Muted.", or a one-time tip. */
export interface Whisper {
	id: number;
	text: string;
}

export interface CompanionElements extends LifeElements {
	/** Captions, the microphone ask and the text box: moved with Wisp every frame. */
	presence: HTMLElement;
}

export function readStored(key: string, store: "local" | "session" = "local"): string | null {
	try {
		return (store === "local" ? localStorage : sessionStorage).getItem(key);
	} catch {
		return null;
	}
}

export function writeStored(
	key: string,
	value: string | null,
	store: "local" | "session" = "local",
) {
	try {
		const target = store === "local" ? localStorage : sessionStorage;
		if (value === null) target.removeItem(key);
		else target.setItem(key, value);
	} catch {
		// Preferences are conveniences; private modes may refuse storage.
	}
}

const pick = <T>(items: readonly T[]) => items[Math.floor(Math.random() * items.length)]!;

/** What Wisp can point at on this page, so the model only offers real things. */
function pageTargets(): string[] {
	const names = new Set<string>();
	for (const element of document.querySelectorAll<HTMLElement>("[data-wisp-target]")) {
		const name = element.dataset.wispTarget;
		if (name && TARGET_NAME.test(name)) names.add(name);
	}
	for (const element of document.querySelectorAll<HTMLElement>("main section[id]")) {
		if (TARGET_NAME.test(element.id)) names.add(element.id);
	}
	return [...names].slice(0, 40);
}

/**
 * The director (page actions, spotlight, sparkles, confetti) is its own chunk,
 * fetched a moment after Wisp appears or at its first job. Calls made before
 * it arrives wait for it; a cancel drops them.
 */
class LazyDirector {
	#hooks: DirectorHooks;
	#real: WispDirector | undefined;
	#load: Promise<WispDirector | null> | undefined;
	#generation = 0;

	constructor(hooks: DirectorHooks) {
		this.#hooks = hooks;
	}

	load(): Promise<WispDirector | null> {
		this.#load ??= import("./director").then(
			({ WispDirector }) => (this.#real = new WispDirector(this.#hooks)),
			() => {
				this.#load = undefined;
				return null;
			},
		);
		return this.#load;
	}

	#with(job: (director: WispDirector) => void) {
		if (this.#real) return job(this.#real);
		const generation = this.#generation;
		void this.load().then((director) => {
			if (director && generation === this.#generation) job(director);
		});
	}

	run(actions: readonly WispAction[]) {
		if (actions.length) this.#with((director) => director.run(actions));
	}

	sparkle() {
		this.#with((director) => director.sparkle());
	}

	cancel() {
		this.#generation++;
		this.#real?.cancel();
	}

	dispose() {
		this.#generation++;
		this.#real?.dispose();
	}
}

export class WispController {
	readonly session: WispSession;
	readonly director: LazyDirector;
	#settings: WispClientSettings;
	#path: string;
	#navigate: (href: string) => Promise<void> = async () => {};
	#onHide: () => void = () => {};
	#el: CompanionElements | undefined;
	#life: WispLife | null = null;
	#offers = { shown: 0, lastAt: -Infinity };
	#offerLines: typeof Offers | null = null;
	/** A goodbye cue ran while Wisp was still answering: it hides once the answer is over. */
	#hideAfterReply = false;
	/** Hide and seek began mid-answer: the conversation closes once the answer is over. */
	#closeAfterReply = false;
	/** Wisp is playing hide and seek (its button says so, for keyboards and screen readers). */
	#hiding = false;
	#hidingListeners = new Set<() => void>();
	#idleKey = "";
	#idleTimer = 0;
	#voiceTimer = 0;
	#lingerTimer = 0;
	#pageTimer = 0;
	#thought: Thought | null = null;
	#thoughtListeners = new Set<() => void>();
	#thoughtTimer = 0;
	#thoughtScrolls = 0;
	#tricks: typeof Tricks | null = null;
	#introTimer = 0;
	/** The haptics chunk: undefined until asked for, false while loading (or if it failed). */
	#haptics?: typeof Haptics | false;
	#stopTricks: (() => void) | undefined;
	#micGranted = false;
	#phase: WispPhase = "closed";
	#lookTimer = 0;
	#lookTried = -Infinity;
	#tapHinted = false;
	#tapTimer = 0;
	#whisper: Whisper | null = null;
	#whisperListeners = new Set<() => void>();
	#whisperTimer = 0;

	/** The ember was showing: Wisp wakes where it was instead of rising from the edge. */
	#awaken: boolean;
	/** What Wisp remembers of this visitor, across visits, in their own browser. */
	#soul: SoulStore | undefined;
	/** How this visit began, read once before a tap or the welcome marks the visitor as met. */
	#arrival: { firstVisit: boolean; source: ArrivalSource } | undefined;
	/** The welcome's composer and words: their own chunk, fetched as Wisp appears. */
	#welcome: typeof Welcome | undefined;
	#welcomeLoad: Promise<typeof Welcome | null> | undefined;

	constructor(settings: WispClientSettings, path: string, awaken = false) {
		this.#settings = settings;
		this.#path = path;
		this.#awaken = awaken;
		this.director = new LazyDirector({
			life: () => this.#life,
			origin: () => this.#el?.button ?? null,
			path: () => this.#path,
			navigate: (href) => this.#navigate(href),
			onHide: () => {
				// Actions run after the session hands them out, so a cue after the last sentence (or
				// queued behind a slower action) may only run once the answer is over: then hide now.
				if (this.session.replying) this.#hideAfterReply = true;
				else this.hide();
			},
			onNowhereToHide: () => this.#setWhisper(MOMENTS.nowhereToHide),
			effects: () => this.#settings.motion.celebrations,
		});
		this.session = new WispSession({
			context: () => this.#context(),
			onActions: (actions) => this.director.run(actions),
			onHeard: () => {
				// A new turn: a goodbye the visitor talked over no longer stands, and Wisp
				// comes out of hiding to answer.
				this.#hideAfterReply = false;
				this.#closeAfterReply = false;
				this.director.cancel();
				this.#life?.stopHiding();
			},
			onLine: (text, mood) => this.#life?.gesture(text, mood),
			onPause: () => this.#life?.nod(),
			onYield: (resumed) => this.#life?.yieldTo(resumed),
			onVisitorWords: (text) => this.#heardWords(text),
			onVoiceReady: () => this.#foundVoice(),
			onCommand: (command) => this.#command(command),
			hello: () => this.#spokenHello(),
			consented: () => this.#micGranted || readStored("wisp:voice") === "1",
		});
	}

	// ── Inputs from React ──────────────────────────────────────────────────

	configure(settings: WispClientSettings) {
		this.#settings = settings;
		this.session.configure(settings);
	}

	setNavigate(navigate: (href: string) => Promise<void>) {
		this.#navigate = navigate;
	}

	setOnHide(onHide: () => void) {
		this.#onHide = onHide;
	}

	/** A new page: drop stale thoughts, then rescan sections and tell Wisp where the visitor is. */
	setPath(path: string) {
		const moved = this.#path !== path;
		this.#path = path;
		// Wisp keeps its place in the window while the new page comes in under it.
		if (moved) this.#life?.pageChanged();
		if (this.#thought && !this.#thought.intro) this.#setThought(null);
		window.clearTimeout(this.#pageTimer);
		this.#pageTimer = window.setTimeout(() => {
			this.#life?.observeSections();
			this.session.updateContext();
		}, 350);
	}

	/** A conversation opened or closed: Wisp finds a spot with room to talk, or goes back to roaming. */
	conversationChanged() {
		this.#life?.refreshStage();
	}

	// ── Thoughts (a tiny external store) ───────────────────────────────────

	subscribeThought = (listener: () => void) => {
		this.#thoughtListeners.add(listener);
		return () => this.#thoughtListeners.delete(listener);
	};

	getThought = () => this.#thought;

	dismissThought() {
		this.#setThought(null);
	}

	/** Thoughts fade on their own, and whenever the visitor scrolls on. */
	#setThought(thought: Thought | null) {
		this.#thought = thought;
		window.clearTimeout(this.#thoughtTimer);
		this.#thoughtScrolls = 0;
		if (thought) {
			this.#thoughtTimer = window.setTimeout(
				() => this.#setThought(null),
				thought.intro ? 11_000 : 9000,
			);
		}
		for (const listener of this.#thoughtListeners) listener();
	}

	#onScroll = () => {
		if (this.#thought && ++this.#thoughtScrolls > 8) this.#setThought(null);
	};

	// ── Lifecycle ──────────────────────────────────────────────────────────

	/** Bring Wisp to life in the rendered elements. Returns the cleanup. */
	attach(elements: CompanionElements, onDrawn?: () => void): () => void {
		this.#el = elements;
		this.#soul ??= new SoulStore();
		const life = new WispLife(
			elements,
			{
				phase: () => this.session.getSnapshot().phase,
				mood: () => this.session.getSnapshot().mood,
				outputLevel: () => this.session.outputLevel,
				inputLevel: () => this.session.inputLevel,
				mouthShape: () => this.session.mouthShape,
				voiceLoad: () => this.session.getSnapshot().voiceLoad,
				voiceReady: () => this.session.voiceReady,
				voiceComing: () => this.session.voiceComing,
				voicing: () => this.session.getSnapshot().voicing,
				onDrawn: () => {
					onDrawn?.();
					this.#prepareVoiceSoon();
				},
				onReact: (reaction, detail) => {
					this.session.react(reaction, detail);
					this.#buzz(reaction);
				},
				onFace: (face) => this.session.express(face),
				// Held: goodbye. Mid-conversation it ends the talk; otherwise Wisp tucks itself away.
				onLongPress: () => {
					window.clearTimeout(this.#tapTimer);
					this.#tapTimer = 0;
					if (this.session.getSnapshot().phase === "closed") this.hide();
					else this.end();
				},
				onFound: () => this.#setWhisper(MOMENTS.found),
				onHiding: (hiding) => this.#onHiding(hiding),
				onOfferMoment: (section) => this.#offer(section),
				onCarry: (point) => this.#onCarry(point),
				onDrop: (point) => this.#onDrop(point),
			},
			this.#settings,
			this.#awaken,
		);
		this.#life = life;
		life.setBubble(elements.presence);
		life.setDrowsiness(this.#soul.drowsiness);
		// Muting lasts for this visit only: a quiet Wisp on the next visit would just seem broken.
		writeStored("wisp:muted", null);
		if (readStored("wisp:muted", "session") === "1") this.session.setMuted(true);
		elements.root.dataset.ready = "true";
		// Development aid (stripped from production): the session, for sound and phase checks.
		if (import.meta.env.DEV) {
			const dev = window as unknown as {
				__wispSession?: WispSession;
				__wispActions?: (actions: WispAction[]) => void;
			};
			dev.__wispSession = this.session;
			// Page actions as a reply would run them: `__wispActions([{ kind: "play", game: "hide" }])`.
			dev.__wispActions = (actions) => this.director.run(actions);
		}

		const unsubscribe = this.session.subscribe(this.#onSnapshot);
		window.addEventListener("scroll", this.#onScroll, { passive: true });
		window.addEventListener("keydown", this.#onKey);
		document.addEventListener("pointerdown", this.#onPointer);
		document.addEventListener("visibilitychange", this.#onVisibility);
		const stopPermission = this.#watchMicrophone();
		this.#scheduleIntro();
		const offersTimer = window.setTimeout(() => this.#loadOffers(), OFFERS_LOAD_MS);
		const tricksTimer = window.setTimeout(() => this.#loadTricks(), TRICKS_LOAD_MS);
		const directorTimer = window.setTimeout(() => void this.director.load(), DIRECTOR_LOAD_MS);
		if (matchMedia("(pointer: coarse)").matches) this.#loadHaptics();
		const button = elements.button;
		button.addEventListener("pointerenter", this.#onLookStart);
		button.addEventListener("pointerleave", this.#onLookEnd);
		button.addEventListener("pointerdown", this.#onPress);

		return () => {
			unsubscribe();
			window.removeEventListener("scroll", this.#onScroll);
			window.removeEventListener("keydown", this.#onKey);
			document.removeEventListener("pointerdown", this.#onPointer);
			document.removeEventListener("visibilitychange", this.#onVisibility);
			stopPermission();
			window.clearTimeout(this.#introTimer);
			window.clearTimeout(offersTimer);
			window.clearTimeout(tricksTimer);
			window.clearTimeout(directorTimer);
			button.removeEventListener("pointerenter", this.#onLookStart);
			button.removeEventListener("pointerleave", this.#onLookEnd);
			button.removeEventListener("pointerdown", this.#onPress);
			this.#onLookEnd();
			this.#stopTricks?.();
			this.#stopTricks = undefined;
			window.clearTimeout(this.#idleTimer);
			window.clearTimeout(this.#voiceTimer);
			window.clearTimeout(this.#lingerTimer);
			window.clearTimeout(this.#pageTimer);
			window.clearTimeout(this.#thoughtTimer);
			window.clearTimeout(this.#tapTimer);
			window.clearTimeout(this.#whisperTimer);
			life.dispose();
			this.#life = null;
		};
	}

	dispose() {
		this.session.dispose();
		this.director.dispose();
		if (this.#haptics) this.#haptics.disposeHaptics();
	}

	// ── Visitor actions ────────────────────────────────────────────────────

	/**
	 * A tap on Wisp: talk, interrupt, or rest the microphone, depending on the
	 * moment. Two quick taps mute (or unmute) it instead, so mid-conversation a
	 * single tap waits a beat to be sure. Opening a conversation never waits: it
	 * must happen inside the tap for the browser to allow sound and microphone.
	 */
	tap() {
		if (this.#life?.consumeClickSuppression()) return;
		// Hiding: Enter or Space on Wisp finds it, as a tap on its dot would.
		if (this.#life?.seek()) return;
		this.#onLookEnd();
		this.#buzz("tap", true);
		this.#setThought(null);
		if (this.#tapTimer) {
			window.clearTimeout(this.#tapTimer);
			this.#tapTimer = 0;
			this.toggleMute();
			return;
		}
		const { phase, consent } = this.session.getSnapshot();
		if (phase === "closed" || phase === "waking" || consent) {
			this.#singleTap();
			return;
		}
		this.#tapTimer = window.setTimeout(() => {
			this.#tapTimer = 0;
			this.#singleTap();
		}, DOUBLE_TAP_MS);
	}

	#singleTap() {
		const phase = this.session.getSnapshot().phase;
		// Asked "can I listen?" (even while still saying it): tapping Wisp again is a yes.
		if (this.session.getSnapshot().consent) {
			this.consent();
			return;
		}
		if (phase === "speaking" || phase === "thinking") {
			this.session.interrupt();
			this.director.cancel();
			return;
		}
		if (phase === "listening" || phase === "hearing") {
			this.session.stopListening();
			return;
		}
		if (phase === "waking") return;
		if (phase === "idle" && !this.session.getSnapshot().canUseMic) {
			this.#input()?.focus();
			return;
		}
		writeStored("wisp:met", "1");
		this.#life?.react("happy", 1.2);
		void this.session.talk().then(() => {
			// On a day without AI the tap opens (or returns to) the text box. On touch screens it
			// stays a tap away, so the keyboard doesn't jump up over the page unasked.
			if (this.session.getSnapshot().typing && !window.matchMedia?.("(pointer: coarse)").matches) {
				this.#input()?.focus({ preventScroll: true });
			}
		});
	}

	/** Typing on a focused Wisp opens the text box; the companion keeps the draft. */
	startTyping() {
		this.#setThought(null);
		this.session.showTyping();
		this.#input()?.focus({ preventScroll: true });
	}

	accept(thought: Thought) {
		const hadSound = this.session.getSnapshot().voiceOn;
		this.#setThought(null);
		writeStored("wisp:met", "1");
		this.#life?.react("happy", 1);
		if (thought.question) void this.session.ask(thought.question, { voice: true });
		else void this.session.talk();
		// The thought bubble pops (the first tap gets Wisp's hello instead).
		if (hadSound) this.session.chirp("pop");
	}

	ask(text: string) {
		this.director.cancel();
		void this.session.ask(text);
	}

	/**
	 * A sign of interest (focus, a pointer resting on Wisp): get ready to talk,
	 * own voice included. A pointer that only passes over (`linger`) counts
	 * once it has stayed a moment: the voice is a large download.
	 */
	prepare({ linger = false }: { linger?: boolean } = {}) {
		this.session.prepare();
		window.clearTimeout(this.#lingerTimer);
		if (!linger) {
			this.session.prepareVoice("intent");
			return;
		}
		this.#lingerTimer = window.setTimeout(() => this.session.prepareVoice("intent"), LINGER_MS);
	}

	/** The pointer left Wisp before it lingered. */
	passBy() {
		window.clearTimeout(this.#lingerTimer);
	}

	hide() {
		this.#setWhisper(null);
		this.session.close();
		this.director.cancel();
		this.#onHide();
	}

	// ── Wiring ─────────────────────────────────────────────────────────────

	/** What each turn tells the model about the page and the visit (`visit.ts`). */
	#context(): WispContext {
		const section = this.#life?.section;
		const path = this.#path.slice(0, 200) || "/";
		const headings = headingsInView();
		const trail = recentPaths(path);
		const deeds = recentDeeds();
		return {
			path,
			...(section && /^[a-z0-9-]{1,80}$/i.test(section) && { section }),
			title: document.title.slice(0, 160),
			targets: pageTargets(),
			...(this.#soul && { visitor: this.#soul.note() }),
			...siteLook(),
			...(headings.length > 0 && { headings }),
			...(trail.length > 0 && { recentPaths: trail }),
			...(deeds.length > 0 && { actionsDone: deeds }),
		};
	}

	#input() {
		return this.#el?.presence.querySelector<HTMLInputElement>("input") ?? null;
	}

	#onSnapshot = () => {
		const { phase, typing, captionId } = this.session.getSnapshot();
		if (phase !== this.#phase) {
			// The ears opened: remember the opt-in (it unlocks look-to-talk on later visits).
			if (phase === "listening" && this.#phase !== "hearing") {
				writeStored("wisp:voice", "1");
				this.#buzz("listen");
			}
			// A conversation opened: Wisp will remember having talked.
			if (this.#phase === "closed") this.#soul?.chatted();
			// After its first answer ever, Wisp mentions (once) that its controls are gestures and words.
			if (
				this.#phase === "speaking" &&
				phase !== "closed" &&
				this.session.answers > 0 &&
				readStored("wisp:tips") !== "1"
			) {
				writeStored("wisp:tips", "1");
				const touch = window.matchMedia?.("(pointer: coarse)").matches;
				this.#setWhisper(touch ? MOMENTS.gesturesTouch : MOMENTS.gesturesMouse, TIP_MS);
			}
			if (phase === "closed") this.#setWhisper(null);
			this.#phase = phase;
		}
		// "Bye!" hides Wisp once it has finished saying goodbye: not while the visitor talks
		// over it (it may carry on), and not at all if their words dropped it (`onHeard`).
		if (this.#hideAfterReply && !this.session.replying) {
			this.#hideAfterReply = false;
			this.hide();
		}
		if (this.#closeAfterReply && !this.session.replying) {
			this.#closeAfterReply = false;
			this.session.close();
		}
		// A quiet conversation closes by itself and Wisp goes back to wandering.
		const idleKey = phase === "idle" && !typing ? `idle:${captionId}` : "";
		if (idleKey !== this.#idleKey) {
			this.#idleKey = idleKey;
			window.clearTimeout(this.#idleTimer);
			if (idleKey) this.#idleTimer = window.setTimeout(() => this.session.close(), IDLE_CLOSE_MS);
		}
	};

	/** Escape: first stop Wisp talking, then close the conversation. */
	#onKey = (event: KeyboardEvent) => {
		if (event.key !== "Escape" || event.defaultPrevented) return;
		if (this.session.getSnapshot().phase === "closed") return;
		if (this.session.interrupt()) {
			this.director.cancel();
			return;
		}
		const active = document.activeElement;
		const hadFocus = this.#el?.root.contains(active) || this.#el?.presence.contains(active);
		this.session.close();
		this.director.cancel();
		if (hadFocus) this.#el?.button.focus();
	};

	/** Clicking elsewhere closes a resting conversation (not while Wisp is listening or talking). */
	#onPress = (event: PointerEvent) => {
		this.#onLookEnd();
		if (event.pointerType !== "mouse") this.#loadHaptics();
	};

	#onPointer = (event: PointerEvent) => {
		if (event.pointerType !== "mouse") this.#loadHaptics();
		const snapshot = this.session.getSnapshot();
		if (snapshot.phase !== "idle") return;
		const target = event.target as Node | null;
		if (!target || this.#el?.root.contains(target) || this.#el?.presence.contains(target)) return;
		if (snapshot.typing && this.#input()?.value) return;
		this.session.close();
	};

	/**
	 * Hidden tab: stop sound and microphone immediately. Back within a minute
	 * or so, Wisp finishes the sentence it was in the middle of.
	 */
	#onVisibility = () => {
		if (!document.hidden) {
			this.session.unpause();
			return;
		}
		this.session.pause();
	};

	/**
	 * Its own voice is ready. Loaded before any talk (from this device, while
	 * it gathered itself), that is simply how it wakes; found while the
	 * visitor waited, after their tap, it is news.
	 */
	#foundVoice() {
		const { phase, voiceOn } = this.session.getSnapshot();
		if (!voiceOn) return;
		this.#life?.react("proud", 2);
		if (phase === "closed" && !this.#thought) this.#setThought({ line: MOMENTS.foundVoice });
	}

	/**
	 * Its own voice starts loading a moment after Wisp is first drawn, when
	 * the page is idle: from the device at once if it is there, downloaded
	 * only on a plainly fast connection (`local-voice.ts`); otherwise at the
	 * visitor's first sign of interest (`prepare`).
	 */
	#prepareVoiceSoon() {
		window.clearTimeout(this.#voiceTimer);
		this.#voiceTimer = window.setTimeout(() => {
			const start = () => this.session.prepareVoice("arrival");
			if (typeof requestIdleCallback === "function") requestIdleCallback(start, { timeout: 1500 });
			else start();
		}, VOICE_AFTER_DRAW_MS);
	}

	// ── Captions (a per-visitor preference) ─────────────────────────────────

	#captions: boolean | undefined;
	#captionListeners = new Set<() => void>();

	subscribeCaptions = (listener: () => void) => {
		this.#captionListeners.add(listener);
		return () => this.#captionListeners.delete(listener);
	};

	/** Whether Wisp's words show as captions; voice works the same either way. */
	getCaptions = (): boolean => {
		if (this.#captions === undefined) {
			const stored = readStored("wisp:captions");
			this.#captions = stored === null ? this.#settings.features.captions : stored === "1";
		}
		return this.#captions;
	};

	toggleCaptions() {
		this.setCaptions(!this.getCaptions());
	}

	setCaptions(on: boolean) {
		const was = this.getCaptions();
		this.#captions = on;
		writeStored("wisp:captions", on ? "1" : "0");
		for (const listener of this.#captionListeners) listener();
		if (was !== on) this.#setWhisper(on ? MOMENTS.captionsOn : MOMENTS.captionsOff);
	}

	// ── Hide and seek ──────────────────────────────────────────────────────

	subscribeHiding = (listener: () => void) => {
		this.#hidingListeners.add(listener);
		return () => this.#hidingListeners.delete(listener);
	};

	getHiding = () => this.#hiding;

	/**
	 * Wisp set off to hide, or the game ended. It can't hide and keep talking,
	 * so the conversation closes (and its ears rest) once it has said its line.
	 */
	#onHiding(hiding: boolean) {
		this.#hiding = hiding;
		for (const listener of this.#hidingListeners) listener();
		this.#closeAfterReply = false;
		if (!hiding || this.session.getSnapshot().phase === "closed") return;
		if (this.session.replying) this.#closeAfterReply = true;
		else this.session.close();
	}

	// ── Whispers (a tiny external store) ───────────────────────────────────

	subscribeWhisper = (listener: () => void) => {
		this.#whisperListeners.add(listener);
		return () => this.#whisperListeners.delete(listener);
	};

	getWhisper = () => this.#whisper;

	#setWhisper(text: string | null, ms = WHISPER_MS) {
		window.clearTimeout(this.#whisperTimer);
		this.#whisper = text ? { id: (this.#whisper?.id ?? 0) + 1, text } : null;
		if (text) this.#whisperTimer = window.setTimeout(() => this.#setWhisper(null), ms);
		for (const listener of this.#whisperListeners) listener();
	}

	/** The ears control: stop listening, or start (asking first, as a tap on Wisp would). */
	toggleEars() {
		const phase = this.session.getSnapshot().phase;
		if (phase === "listening" || phase === "hearing") {
			this.session.stopListening();
			return;
		}
		this.director.cancel();
		if (phase === "speaking" || phase === "thinking") this.session.interrupt();
		void this.session.talk();
	}

	toggleMute() {
		this.setMuted(!this.session.getSnapshot().muted);
	}

	/**
	 * Mute: Wisp keeps talking with its face, and its words show while muted
	 * even with captions off. Remembered for this visit. Wisp's body says which way it went: a
	 * shy little shrink for quiet, a happy hop when its voice comes back.
	 */
	setMuted(muted: boolean) {
		if (muted === this.session.getSnapshot().muted) return;
		this.session.setMuted(muted);
		writeStored("wisp:muted", muted ? "1" : null, "session");
		if (muted) {
			this.#life?.react("shy", 1.6);
			this.#life?.nod();
		} else {
			this.#life?.react("happy", 1.2);
			this.session.chirp("pop");
		}
		this.#setWhisper(muted ? MOMENTS.muted : MOMENTS.unmuted);
	}

	/** Goodbye: the conversation ends, Wisp waves, and goes back to roaming. */
	end() {
		const hadFocus = this.#el?.presence.contains(document.activeElement);
		this.#setWhisper(null);
		this.session.close();
		this.director.cancel();
		this.#life?.greet();
		if (hadFocus) this.#el?.button.focus();
	}

	/**
	 * Something the visitor said to Wisp rather than asked it. Page actions
	 * ("dark mode", "scroll down", "show me the work") run through the
	 * director exactly as the model's cues do, and cost no AI turn. Going
	 * somewhere drops what Wisp was saying; a new look lets it carry on.
	 */
	#command(command: VoiceCommand) {
		if (typeof command === "object") {
			const { action } = command;
			// The CMS switches that hold the model's cues hold the visitor's own commands too.
			if (commandSwitch(command, allowanceFrom(this.#settings))) {
				this.#life?.perform("shy");
				return this.#setWhisper(refusalFor(action));
			}
			if (action.kind === "play") {
				if (!this.#life?.canHide()) return this.#setWhisper(MOMENTS.nowhereToHide);
				this.#setWhisper(MOMENTS.hideAndSeek);
			}
			if (action.kind !== "theme" && action.kind !== "accent") {
				this.session.interrupt();
				this.director.cancel();
			}
			recordDeeds([action]);
			this.director.run([action]);
			return;
		}
		switch (command) {
			case "mute":
				return this.setMuted(true);
			case "unmute":
				return this.setMuted(false);
			case "captions-on":
				return this.setCaptions(true);
			case "captions-off":
				return this.setCaptions(false);
			case "stop":
				this.director.cancel();
				this.#life?.nod();
				return;
			case "end":
				return this.end();
			case "hide":
				return this.hide();
			case "type":
				this.session.stopListening();
				this.startTyping();
				return;
		}
	}

	/** The consent card's "yes": open the ears (inside this tap, so the browser can ask). */
	consent() {
		writeStored("wisp:met", "1");
		this.#life?.react("happy", 1.2);
		void this.session.consent();
	}

	declineMic() {
		this.session.declineMic();
		this.#input()?.focus({ preventScroll: true });
	}

	/** The visitor's words: Wisp listens for a name they offer, and is delighted to learn it. */
	#heardWords(text: string) {
		const name = this.#soul?.hear(text);
		if (!name) return;
		this.#life?.react("happy", 2);
		this.director.sparkle();
	}

	/** Keep the microphone state honest: denied means typing from the start. */
	#watchMicrophone(): () => void {
		let status: PermissionStatus | undefined;
		let stopped = false;
		void navigator.permissions
			?.query({ name: "microphone" as PermissionName })
			.then((result) => {
				if (stopped) return;
				status = result;
				const read = () => {
					this.#micGranted = result.state === "granted";
					this.session.setMicPermission(result.state);
				};
				read();
				result.onchange = read;
			})
			.catch(() => {});
		return () => {
			stopped = true;
			if (status) status.onchange = null;
		};
	}

	/**
	 * Every visit opens with a silent welcome, composed for this visitor from
	 * what the device knows (`lib/wisp/welcome.ts`): a first visit or a return,
	 * their clock, the page, how they arrived. A moment after the page loads,
	 * Wisp does a flip to catch the eye and, as it lands, says it in a thought
	 * with a small act (a wave, a peek). On a first visit it then explains how
	 * to talk to it: tap, double-tap, hold, or words. Silently: browsers allow
	 * no sound before the visitor's first tap, which then gets Wisp's spoken
	 * introduction (`#spokenHello`). A tap, a scroll or a word ends it.
	 */
	#scheduleIntro() {
		this.#arrived();
		// The words load now: the greeting needs them, and so does the first spoken hello.
		const words = this.#loadWelcome();
		const { intro, introDelay } = this.#settings.proactive;
		if (!intro || readStored("wisp:intro", "session") === "1") return;
		this.#introTimer = window.setTimeout(async () => {
			const welcome = await words;
			// Offline or a new deploy: no welcome this visit. Put away while the words loaded
			// (a page Wisp stays off, say): not greeted, so not marked as greeted either.
			if (!welcome || !this.#life || this.session.getSnapshot().phase !== "closed") return;
			writeStored("wisp:intro", "1", "session");
			writeStored("wisp:met", "1");
			this.#offers.lastAt = performance.now() / 1000;
			const hello = () => {
				if (this.session.getSnapshot().phase !== "closed") return;
				const context = this.#welcomeContext();
				const { greeting, howTo, celebrate } = welcome.composeWelcome(context);
				this.#soul?.usedWelcome("greeting", greeting.keys);
				const thought: Thought = { line: greeting.text, intro: true };
				this.#setThought(thought);
				this.#sayWelcome(greeting.text, thought);
				if (celebrate) this.director.sparkle();
				const [act, next] = greeting.acts;
				if (act) this.#life?.perform(act);
				// Only while the welcome is still up: the visitor hasn't tapped, scrolled on, or started talking.
				const still = () =>
					this.#thought === thought && this.session.getSnapshot().phase === "closed";
				const explain = () => {
					if (!howTo || !still()) return;
					this.#setThought({ line: howTo, intro: true });
					this.#life?.greet();
					// The gestures are explained now; no need for the tip after the first answer.
					if (context.canListen) writeStored("wisp:tips", "1");
				};
				if (!next) {
					if (howTo) this.#introTimer = window.setTimeout(explain, HOW_TO_AFTER_MS);
					return;
				}
				this.#introTimer = window.setTimeout(() => {
					if (!still()) return;
					this.#life?.perform(next);
					if (howTo) this.#introTimer = window.setTimeout(explain, HOW_TO_AFTER_MS - ACT_GAP_MS);
				}, ACT_GAP_MS);
			};
			// Wait for Wisp to reach its perch (its first flight can take up to 3 s),
			// so the flip starts from a standstill: it arrives, then flips.
			const flip = (tries: number) => {
				if (this.session.getSnapshot().phase !== "closed") return;
				const life = this.#life;
				if (!life) return;
				const landsIn = life.debut(tries === 0);
				if (landsIn === null) this.#introTimer = window.setTimeout(() => flip(tries - 1), 150);
				else this.#introTimer = window.setTimeout(hello, landsIn);
			};
			// Up to six seconds: it may still be gathering itself in the headline.
			flip(40);
		}, introDelay * 1000);
	}

	/**
	 * The welcome, aloud too, in Wisp's own voice, where the browser lets a
	 * page make sound before a tap (a site the visitor often uses, say) and
	 * that voice is ready (it may finish loading from the device a moment
	 * later). Elsewhere it stays a silent thought, and the visitor's first tap
	 * gets the spoken hello. Never the browser's voice: robotic, and it can't
	 * start without a tap anyway.
	 */
	#sayWelcome(text: string, thought: Thought) {
		const still = () => this.#thought === thought && this.session.getSnapshot().phase === "closed";
		// Only worth asking the browser about sound when Wisp's own voice is here or coming.
		if (!this.session.voiceReady && !this.session.voiceComing) return;
		void this.session.probeAutoplay().then(async (allowed) => {
			if (!allowed || !still()) return;
			if (!(await this.session.voiceWithin(WELCOME_VOICE_WAIT_MS)) || !still()) return;
			await this.session.announce(text);
		});
	}

	/** The welcome's chunk; null if it can't load (offline, or a new deploy). */
	#loadWelcome(): Promise<typeof Welcome | null> {
		this.#welcomeLoad ??= import("../../lib/wisp/welcome").then(
			(welcome) => (this.#welcome = welcome),
			() => {
				this.#welcomeLoad = undefined;
				return null;
			},
		);
		return this.#welcomeLoad;
	}

	/** How this visit began: a first meeting or not, and the kind of site that sent the visitor. */
	#arrived() {
		return (this.#arrival ??= {
			firstVisit: readStored("wisp:met") !== "1",
			source: arrival(),
		});
	}

	/** What the welcome knows of this visit, all of it read here on the device (`welcome.ts`). */
	#welcomeContext(): WelcomeContext {
		const soul = this.#soul?.arrived;
		const { firstVisit, source } = this.#arrived();
		return {
			firstVisit,
			visits: soul?.visits ?? 1,
			awayMs: this.#soul?.awayMs ?? 0,
			name: soul?.name,
			chats: soul?.chats ?? 0,
			lastProject: soul?.lastProject,
			clock: clockOf(new Date()),
			landing: landing(this.#path),
			source,
			touch: !!window.matchMedia?.("(pointer: coarse)").matches,
			theme: siteLook().theme,
			reducedMotion: !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches,
			fromHome: !!this.#life?.startedHome,
			canListen: this.session.canListen(),
			canLook: this.#canLook(),
			allow: allowanceFrom(this.#settings),
			memory: this.#soul?.welcomeMemory ?? EMPTY_WELCOME_MEMORY,
			ownerLines: this.#settings.proactive.introLines,
		};
	}

	/**
	 * What Wisp says aloud the first time its ears open on a page, inside the
	 * visitor's tap: who it is (to someone new) and one thing to ask, composed
	 * for this visitor (`composeIntro`), with a bow or a wave as it starts.
	 * Before the welcome's chunk arrives, the session's stock hello.
	 */
	#spokenHello(): string | undefined {
		if (!this.#welcome) return undefined;
		const line = this.#welcome.composeIntro(this.#welcomeContext());
		this.#soul?.usedWelcome("spoken", line.keys);
		const [act] = line.acts;
		if (act && !this.#life?.perform(act)) {
			// Busy for a moment (still landing from the tap's hop): once more as it settles.
			window.clearTimeout(this.#introTimer);
			this.#introTimer = window.setTimeout(() => this.#life?.perform(act), ACT_RETRY_MS);
		}
		return line.text;
	}

	/**
	 * Haptics are their own chunk, fetched on touch devices only: as Wisp
	 * appears on a phone, or at the first touch on a laptop's touch screen.
	 */
	#loadHaptics() {
		if (!this.#settings.motion.haptics || this.#haptics !== undefined) return;
		this.#haptics = false;
		import("./haptics").then(
			(haptics) => (this.#haptics = haptics),
			() => {},
		);
	}

	#buzz(kind: Haptic, inTap = false) {
		if (this.#haptics && this.#life?.touch) this.#haptics.buzz(kind, inTap);
	}

	#owns(node: Node): boolean {
		return !!this.#el?.root.contains(node) || !!this.#el?.presence.contains(node);
	}

	// ── Look-to-talk ───────────────────────────────────────────────────────

	/**
	 * Whether resting on Wisp may open its ears: the CMS allows it, the browser
	 * already granted the microphone, and this visitor opted in with a tap on an
	 * earlier visit (the ears opened then). Keyboard focus never counts: a screen
	 * reader resting on Wisp to read its label must not open a microphone.
	 */
	#canLook(): boolean {
		return (
			this.#settings.features.lookToTalk &&
			this.#micGranted &&
			this.session.canListenByLook() &&
			readStored("wisp:voice") === "1"
		);
	}

	#onLookStart = (event: PointerEvent) => {
		if (event.pointerType !== "mouse" || this.session.getSnapshot().phase !== "closed") return;
		if (!this.#canLook() || performance.now() - this.#lookTried < LOOK_RETRY_MS) return;
		window.clearTimeout(this.#lookTimer);
		this.#life?.anticipate(true);
		this.#lookTimer = window.setTimeout(() => {
			this.#life?.anticipate(false);
			this.#lookTried = performance.now();
			this.#setThought(null);
			void this.session.listenByLook().then((listening) => {
				if (listening || this.#tapHinted || this.session.getSnapshot().phase !== "closed") return;
				// The browser wants a tap before sound: say so, once.
				this.#tapHinted = true;
				this.#setThought({ line: MOMENTS.tapToTalk });
			});
		}, LOOK_DWELL_MS);
	};

	#onLookEnd = () => {
		window.clearTimeout(this.#lookTimer);
		this.#life?.anticipate(false);
	};

	// ── Tricks ─────────────────────────────────────────────────────────────

	#loadTricks() {
		if (!this.#settings.proactive.tricks || this.#tricks) return;
		import("./tricks").then(
			(tricks) => {
				if (!this.#life || this.#tricks) return;
				this.#tricks = tricks;
				this.#stopTricks = tricks.startTricks({
					life: () => this.#life,
					closed: () => this.session.getSnapshot().phase === "closed",
					owns: (node) => this.#owns(node),
					think: (thought) => this.#setThought(thought),
					celebrate: () => this.director.run([{ kind: "celebrate" }]),
					sparkle: () => this.director.sparkle(),
				});
			},
			// Offline or a new deploy: no tricks this visit.
			() => {},
		);
	}

	/** Carried over the page: outline what a drop would ask about. */
	#onCarry(point: Point | null) {
		const tricks = this.#tricks;
		if (!tricks) return;
		tricks.markDrop(
			point ? (tricks.dropTarget(point, (node) => this.#owns(node))?.element ?? null) : null,
		);
	}

	/** Set down on something: ask about it (the drop is a touch on Wisp, so it may answer aloud). */
	#onDrop(point: Point): boolean {
		const tricks = this.#tricks;
		if (!tricks) return false;
		tricks.markDrop(null);
		const target = tricks.dropTarget(point, (node) => this.#owns(node));
		if (!target) return false;
		this.#setThought(null);
		writeStored("wisp:met", "1");
		this.director.cancel();
		void this.session.ask(target.question, { voice: true });
		return true;
	}

	#loadOffers() {
		const { offers: offersOn, maxOffers } = this.#settings.proactive;
		if (!offersOn || maxOffers < 1 || this.#offerLines) return;
		import("../../lib/wisp/offers").then(
			(lines) => {
				this.#offerLines = lines;
			},
			// Offline or a new deploy: Wisp simply makes no offers this visit.
			() => {},
		);
	}

	/** A calm moment over a section: maybe a silent one-line offer. */
	#offer(section: string | undefined): boolean {
		const lines = this.#offerLines;
		if (!lines || this.session.getSnapshot().phase !== "closed") return false;
		const { offers: offersOn, maxOffers } = this.#settings.proactive;
		const now = performance.now() / 1000;
		if (!offersOn || this.#offers.shown >= maxOffers || now - this.#offers.lastAt < OFFER_GAP_S) {
			return false;
		}
		const key = lines.offerKeyFor(this.#path, section);
		const seen = new Set((readStored("wisp:offers", "session") ?? "").split("|").filter(Boolean));
		const memo = key === "project" ? `project:${this.#path}` : key;
		if (seen.has(memo)) return false;
		seen.add(memo);
		writeStored("wisp:offers", [...seen].join("|"), "session");
		this.#offers = { shown: this.#offers.shown + 1, lastAt: now };
		const offer = pick(lines.offersFor(key));
		this.#setThought({ line: offer.line, question: offer.question });
		return true;
	}
}
