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

const OFFER_GAP_S = 45;
const OFFERS_LOAD_MS = 6000;
const TRICKS_LOAD_MS = 5000;
const IDLE_CLOSE_MS = 22_000;
const DIRECTOR_LOAD_MS = 800;
const LOOK_DWELL_MS = 1000;
const LOOK_RETRY_MS = 15_000;
const DOUBLE_TAP_MS = 280;
const HOW_TO_AFTER_MS = 5500;
const ACT_GAP_MS = 1200;
const ACT_RETRY_MS = 700;
const LINGER_MS = 350;
const WELCOME_VOICE_WAIT_MS = 4000;
const WHISPER_MS = 2600;
const TIP_MS = 7000;

const TARGET_NAME = /^[a-z0-9:-]{1,80}$/i;

export interface Thought {
	line: string;
	question?: string;
	intro?: boolean;
}

export interface Whisper {
	id: number;
	text: string;
}

export interface CompanionElements extends LifeElements {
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
		void 0;
	}
}

const pick = <T>(items: readonly T[]) => items[Math.floor(Math.random() * items.length)]!;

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
	#hideAfterReply = false;
	#closeAfterReply = false;
	#hiding = false;
	#hidingListeners = new Set<() => void>();
	#idleKey = "";
	#idleTimer = 0;
	#lingerTimer = 0;
	#pageTimer = 0;
	#thought: Thought | null = null;
	#thoughtListeners = new Set<() => void>();
	#thoughtTimer = 0;
	#thoughtScrolls = 0;
	#tricks: typeof Tricks | null = null;
	#introTimer = 0;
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

	#awaken: boolean;
	#soul: SoulStore | undefined;
	#arrival: { firstVisit: boolean; source: ArrivalSource } | undefined;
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
			navigate: async (href) => {
				const typing = this.#input()?.contains(document.activeElement);
				await this.#navigate(href);
				if (typing) this.#input()?.focus({ preventScroll: true });
			},
			onHide: () => {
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
			consented: () => readStored("wisp:voice") === "1",
		});
	}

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

	setPath(path: string) {
		const moved = this.#path !== path;
		this.#path = path;
		if (moved) this.#life?.pageChanged();
		if (this.#thought && !this.#thought.intro) this.#setThought(null);
		window.clearTimeout(this.#pageTimer);
		this.#pageTimer = window.setTimeout(() => {
			this.#life?.observeSections();
			this.session.updateContext();
		}, 350);
	}

	conversationChanged() {
		this.#life?.refreshStage();
	}

	subscribeThought = (listener: () => void) => {
		this.#thoughtListeners.add(listener);
		return () => this.#thoughtListeners.delete(listener);
	};

	getThought = () => this.#thought;

	dismissThought() {
		this.#setThought(null);
	}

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
				voiceLoad: () => this.session.energy,
				voiceReady: () => this.session.voiceReady,
				voiceComing: () => this.session.voiceComing,
				voicing: () => this.session.getSnapshot().voicing,
				onDrawn: () => {
					onDrawn?.();
					this.session.warmUp();
				},
				onReact: (reaction, detail) => {
					this.session.react(reaction, detail);
					this.#buzz(reaction);
				},
				onFace: (face) => this.session.express(face),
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
		writeStored("wisp:muted", null);
		if (readStored("wisp:muted", "session") === "1") this.session.setMuted(true);
		elements.root.dataset.ready = "true";
		if (import.meta.env.DEV) {
			const dev = window as unknown as {
				__wispSession?: WispSession;
				__wispActions?: (actions: WispAction[]) => void;
			};
			dev.__wispSession = this.session;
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

	tap() {
		if (this.#life?.consumeClickSuppression()) return;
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
			if (this.session.getSnapshot().typing && !window.matchMedia?.("(pointer: coarse)").matches) {
				this.#input()?.focus({ preventScroll: true });
			}
		});
	}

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
		if (hadSound) this.session.chirp("pop");
	}

	ask(text: string) {
		this.director.cancel();
		void this.session.ask(text);
	}

	prepare({ linger = false }: { linger?: boolean } = {}) {
		this.session.prepare();
		window.clearTimeout(this.#lingerTimer);
		if (!linger) {
			this.session.prepareVoice("intent");
			return;
		}
		this.#lingerTimer = window.setTimeout(() => this.session.prepareVoice("intent"), LINGER_MS);
	}

	passBy() {
		window.clearTimeout(this.#lingerTimer);
	}

	hide() {
		this.#setWhisper(null);
		this.session.close();
		this.director.cancel();
		this.#onHide();
	}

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
			if (phase === "listening" && this.#phase !== "hearing") {
				writeStored("wisp:voice", "1");
				this.#buzz("listen");
			}
			if (this.#phase === "closed") this.#soul?.chatted();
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
		if (this.#hideAfterReply && !this.session.replying) {
			this.#hideAfterReply = false;
			this.hide();
		}
		if (this.#closeAfterReply && !this.session.replying) {
			this.#closeAfterReply = false;
			this.session.close();
		}
		const idleKey = phase === "idle" && !typing ? `idle:${captionId}` : "";
		if (idleKey !== this.#idleKey) {
			this.#idleKey = idleKey;
			window.clearTimeout(this.#idleTimer);
			if (idleKey) this.#idleTimer = window.setTimeout(() => this.session.close(), IDLE_CLOSE_MS);
		}
	};

	#onKey = (event: KeyboardEvent) => {
		if (event.key !== "Escape" || event.defaultPrevented) return;
		if (this.session.getSnapshot().phase === "closed") return;
		this.session.interrupt();
		const active = document.activeElement;
		const hadFocus = this.#el?.root.contains(active) || this.#el?.presence.contains(active);
		this.session.close();
		this.director.cancel();
		if (hadFocus) this.#el?.button.focus();
	};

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

	#onVisibility = () => {
		if (!document.hidden) {
			this.session.unpause();
			return;
		}
		this.session.pause();
	};

	#foundVoice() {
		const { phase, voiceOn } = this.session.getSnapshot();
		if (!voiceOn) return;
		this.#life?.react("proud", 2);
		if (this.#settings.proactive.intro && phase === "closed" && !this.#thought)
			this.#setThought({ line: MOMENTS.foundVoice });
	}

	#captions: boolean | null | undefined;
	#captionListeners = new Set<() => void>();

	subscribeCaptions = (listener: () => void) => {
		this.#captionListeners.add(listener);
		return () => this.#captionListeners.delete(listener);
	};

	getCaptions = (): boolean => {
		if (this.#captions === undefined) {
			const stored = readStored("wisp:captions");
			this.#captions = stored === null ? null : stored === "1";
		}
		return (
			this.#captions ?? (this.session.getSnapshot().typing && this.#settings.features.captions)
		);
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

	subscribeHiding = (listener: () => void) => {
		this.#hidingListeners.add(listener);
		return () => this.#hidingListeners.delete(listener);
	};

	getHiding = () => this.#hiding;

	#onHiding(hiding: boolean) {
		this.#hiding = hiding;
		for (const listener of this.#hidingListeners) listener();
		this.#closeAfterReply = false;
		if (!hiding || this.session.getSnapshot().phase === "closed") return;
		if (this.session.replying) this.#closeAfterReply = true;
		else this.session.close();
	}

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

	end() {
		const hadFocus = this.#el?.presence.contains(document.activeElement);
		this.#setWhisper(null);
		this.session.close();
		this.director.cancel();
		this.#life?.greet();
		if (hadFocus) this.#el?.button.focus();
	}

	#command(command: VoiceCommand) {
		if (typeof command === "object") {
			const { action } = command;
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
			case "split":
			case "sing":
				if (commandSwitch(command, allowanceFrom(this.#settings)))
					return this.#setWhisper(MOMENTS.noPlay);
				if (command === "split") this.#life?.perform("sneeze");
				else this.#life?.sing();
				return;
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

	consent() {
		writeStored("wisp:met", "1");
		this.#life?.react("happy", 1.2);
		void this.session.consent();
	}

	declineMic() {
		this.session.declineMic();
		this.#input()?.focus({ preventScroll: true });
	}

	#heardWords(text: string) {
		const name = this.#soul?.hear(text);
		if (!name) return;
		this.#life?.react("happy", 2);
		this.director.sparkle();
	}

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

	#scheduleIntro() {
		this.#arrived();
		const words = this.#loadWelcome();
		const { intro, introDelay } = this.#settings.proactive;
		if (!intro || readStored("wisp:intro", "session") === "1") return;
		this.#introTimer = window.setTimeout(async () => {
			const welcome = await words;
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
				const still = () =>
					this.#thought === thought && this.session.getSnapshot().phase === "closed";
				const explain = () => {
					if (!howTo || !still()) return;
					this.#setThought({ line: howTo, intro: true });
					this.#life?.greet();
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
			const flip = (tries: number) => {
				if (this.session.getSnapshot().phase !== "closed") return;
				const life = this.#life;
				if (!life) return;
				const landsIn = life.debut(tries === 0);
				if (landsIn === null) this.#introTimer = window.setTimeout(() => flip(tries - 1), 150);
				else this.#introTimer = window.setTimeout(hello, landsIn);
			};
			flip(40);
		}, introDelay * 1000);
	}

	#sayWelcome(text: string, thought: Thought) {
		const still = () => this.#thought === thought && this.session.getSnapshot().phase === "closed";
		if (!this.session.getSnapshot().voiceOn) return;
		if (!this.session.voiceReady && !this.session.voiceComing) return;
		void this.session.probeAutoplay().then(async (allowed) => {
			if (!allowed || !still()) return;
			if (!(await this.session.voiceWithin(WELCOME_VOICE_WAIT_MS)) || !still()) return;
			await this.session.announce(text);
		});
	}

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

	#arrived() {
		return (this.#arrival ??= {
			firstVisit: readStored("wisp:met") !== "1",
			source: arrival(),
		});
	}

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

	#spokenHello(): string | undefined {
		if (!this.#welcome) return undefined;
		const line = this.#welcome.composeIntro(this.#welcomeContext());
		this.#soul?.usedWelcome("spoken", line.keys);
		const [act] = line.acts;
		if (act && !this.#life?.perform(act)) {
			window.clearTimeout(this.#introTimer);
			this.#introTimer = window.setTimeout(() => this.#life?.perform(act), ACT_RETRY_MS);
		}
		return line.text;
	}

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
				this.#tapHinted = true;
				this.#setThought({ line: MOMENTS.tapToTalk });
			});
		}, LOOK_DWELL_MS);
	};

	#onLookEnd = () => {
		window.clearTimeout(this.#lookTimer);
		this.#life?.anticipate(false);
	};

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
			() => {},
		);
	}

	#onCarry(point: Point | null) {
		const tricks = this.#tricks;
		if (!tricks) return;
		tricks.markDrop(
			point ? (tricks.dropTarget(point, (node) => this.#owns(node))?.element ?? null) : null,
		);
	}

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
			() => {},
		);
	}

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
