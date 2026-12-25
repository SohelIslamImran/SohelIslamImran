import type { PortfolioContent } from "../../types/content";
import { meReply } from "../../lib/me/answers";
import { exhibitFor, type Exhibit } from "../../lib/me/exhibits";
import { ME_LINES, greeting } from "../../lib/me/lines";
import {
	BRIDGES,
	filmedOnly,
	greetingTakes,
	hasFilm,
	scriptOf,
	toneOf,
	wordsOf,
	type Pose,
	type ReelContent,
} from "../../lib/me/reel";
import { wordAt, type SpokenWord } from "../../lib/me/speech";
import type { VoiceCommand } from "../../lib/wisp/commands";
import type { WispAction, WispMood } from "../../lib/wisp/protocol";
import { DEFAULT_WISP_CLIENT_SETTINGS, type WispClientSettings } from "../../lib/wisp/settings";
import { applyAccent, applyThemeMode } from "../appearance";
import type { WispPhase, WispSession, WispSnapshot } from "../wisp/session";
import type { SoulStore } from "../wisp/soul-store";
import { loadSettings } from "../../lib/wisp/load-settings";
import reel from "../../content/reel.json";
import { Film } from "./film";

export interface StageSnapshot {
	phase: WispPhase;
	line: string;
	word: number;
	visitorLine: string;
	consent: boolean;
	micOn: boolean;
	canUseMic: boolean;
	muted: boolean;
	exhibit: Exhibit | undefined;
	seen: readonly Exhibit[];
	awake: boolean;
	filmed: boolean;
	writing: boolean;
}

export const QUIET_STAGE: StageSnapshot = {
	phase: "closed",
	line: "",
	word: -1,
	visitorLine: "",
	consent: false,
	micOn: false,
	canUseMic: false,
	muted: false,
	exhibit: undefined,
	seen: [],
	awake: false,
	filmed: false,
	writing: false,
};

const CONSENT_KEY = "wisp:voice";
const MUTED_KEY = "me:muted";
const READING_MS = 1600;
const FILM: ReelContent = reel as unknown as ReelContent;

const LEADS: Record<string, readonly [string, WispMood]> = {
	contact: ["Here's the best way to get in touch with me.", "happy"],
	work: ["These are the ones I'd start with.", "happy"],
	experience: ["This is where I've been so far.", "neutral"],
	background: ["This is where it started.", "thinking"],
	"how-i-work": ["This is what I work with.", "neutral"],
	resume: ["It's one page. Here you go.", "happy"],
};

const read = (key: string) => {
	try {
		return localStorage.getItem(key);
	} catch {
		return null;
	}
};
const write = (key: string, value: string) => {
	try {
		localStorage.setItem(key, value);
	} catch {
		void 0;
	}
};

interface Caption {
	line: string;
	words: SpokenWord[];
}

export class MeStage {
	#root: HTMLElement;
	#frame: HTMLElement;
	#content: PortfolioContent;
	#navigate: (href: string) => void;
	#listeners = new Set<() => void>();
	#snapshot: StageSnapshot = QUIET_STAGE;
	#film: Film | undefined;
	#session: WispSession | undefined;
	#sessionLoad: Promise<WispSession | undefined> | undefined;
	#soul: SoulStore | undefined;
	#name: string | undefined;
	#abort = new AbortController();
	#tick = 0;
	#typing: ReturnType<typeof setTimeout> | undefined;
	#reading = false;
	#played = new Set<string>();
	#bridges = 0;
	#take = 0;
	#busy = false;
	#caption: Caption | undefined;
	#written = "";
	#captionId = 0;
	#pending: Exhibit | undefined;
	#handsFree = false;

	constructor(options: {
		frame: HTMLElement;
		root: HTMLElement;
		content: PortfolioContent;
		navigate: (href: string) => void;
	}) {
		this.#frame = options.frame;
		this.#root = options.root;
		this.#content = options.content;
		this.#navigate = options.navigate;
		this.#snapshot = { ...QUIET_STAGE, muted: read(MUTED_KEY) === "1" };
	}

	subscribe = (listener: () => void) => {
		this.#listeners.add(listener);
		return () => this.#listeners.delete(listener);
	};

	getSnapshot = () => this.#snapshot;

	#set(patch: Partial<StageSnapshot>) {
		this.#snapshot = { ...this.#snapshot, ...patch };
		for (const listener of this.#listeners) listener();
	}

	async start() {
		const { signal } = this.#abort;
		document.addEventListener(
			"visibilitychange",
			() => {
				if (document.hidden) {
					this.#film?.pause();
					this.#session?.pause();
				} else {
					this.#session?.unpause();
					this.#film?.resume();
				}
			},
			{ signal },
		);
		const foot = this.#root.querySelector<HTMLElement>("[data-me-foot]");
		const grown = new ResizeObserver(() => {
			if (foot) this.#root.style.setProperty("--me-foot-height", `${foot.offsetHeight}px`);
		});
		if (foot) grown.observe(foot);
		signal.addEventListener("abort", () => {
			grown.disconnect();
		});
		const talking = this.#loadSession();
		if (hasFilm(FILM)) await this.#openFilm();
		if (signal.aborted) return;
		this.#set({ awake: true });
		await talking;
		if (!signal.aborted) this.#greet();
	}

	async #openFilm() {
		const film = new Film(this.#frame, FILM, {
			muted: this.#snapshot.muted,
			onBlocked: () => this.#set({ muted: true }),
		});
		this.#film = film;
		try {
			await film.open();
		} catch {
			film.dispose();
			this.#film = undefined;
			return;
		}
		if (this.#abort.signal.aborted) return film.dispose();
		const tone = toneOf(FILM.room);
		if (tone) {
			this.#root.dataset.tone = tone;
			this.#root.style.setProperty("--me-room", FILM.room);
			this.#root.style.setProperty("--me-glow", FILM.room);
		}
		this.#set({ filmed: true });
		const step = () => {
			if (this.#abort.signal.aborted) return;
			this.#tick = requestAnimationFrame(step);
			film.tick();
			this.#followWords(film);
		};
		this.#tick = requestAnimationFrame(step);
	}

	#followWords(film: Film) {
		if (!this.#caption) return;
		const word = wordAt(this.#caption.words, film.time);
		if (word !== this.#snapshot.word) this.#set({ word });
	}

	async #play(takes: readonly string[]): Promise<void> {
		const film = this.#film;
		if (!film) return;
		const ticket = ++this.#take;
		this.#busy = true;
		const { micOn } = this.#session?.getSnapshot() ?? {};
		if (micOn) {
			this.#handsFree = true;
			this.#session?.stopListening(true);
		}
		film.warm(takes);
		for (const take of takes) {
			this.#played.add(take);
			const playing = await film.play(take);
			if (ticket !== this.#take) return;
			if (!playing) continue;
			const words = wordsOf(FILM.clips[take]!);
			this.#caption = { words, line: words.map(({ text }) => text).join(" ") };
			this.#set({ word: -1 });
			this.#compose();
			await playing.over;
			if (ticket !== this.#take) return;
		}
		film.rest();
		this.#endTake();
	}

	#endTake() {
		this.#busy = false;
		const last = this.#caption;
		this.#caption = undefined;
		if (last && !this.#written) this.#set({ line: last.line, word: Infinity });
		this.#compose();
		this.#settle();
	}

	#settle() {
		const { phase, micOn } = this.#session?.getSnapshot() ?? { phase: "closed", micOn: false };
		if (this.#busy || phase === "thinking" || phase === "speaking") return;
		const pending = this.#pending;
		this.#pending = undefined;
		if (pending) this.show(pending);
		if (!this.#handsFree || micOn) return;
		this.#handsFree = false;
		void this.#session?.talk();
	}

	#hush() {
		this.#pending = undefined;
		this.#handsFree = false;
		if (!this.#busy) return;
		this.#take++;
		this.#busy = false;
		this.#caption = undefined;
		this.#film?.rest();
		this.#compose();
	}

	#filmed(question: string): string | undefined {
		this.#written = "";
		this.#pending = undefined;
		this.show(undefined);
		if (!this.#film) return undefined;
		const { lines, takes } = meReply(this.#content, question);
		const ready = filmedOnly(FILM, takes, this.#played);
		if (ready) {
			this.#act(lines.flatMap(({ actions }) => actions));
			void this.#play(ready);
			return scriptOf(FILM, ready);
		}
		const bridges = BRIDGES.filter((take) => FILM.clips[take]);
		const bridge = bridges[this.#bridges++ % bridges.length];
		if (bridge) void this.#play([bridge]);
		return undefined;
	}

	#pose(phase: WispPhase): Pose {
		if (phase === "thinking") return "thinking";
		if (phase === "listening" || phase === "hearing" || phase === "waking") return "listening";
		return this.#reading ? "reading" : "waiting";
	}

	show(exhibit: Exhibit | undefined) {
		if (
			exhibit?.id === this.#snapshot.exhibit?.id &&
			exhibit?.word === this.#snapshot.exhibit?.word
		)
			return;
		const seen = this.#snapshot.seen.filter((item) => item.id !== exhibit?.id);
		this.#set({ exhibit, seen: exhibit ? [...seen, exhibit].slice(-6) : this.#snapshot.seen });
	}

	async #settings(): Promise<WispClientSettings> {
		const loaded = await loadSettings();
		const base = loaded.enabled ? loaded : { ...DEFAULT_WISP_CLIENT_SETTINGS, resting: true };
		return {
			...base,
			features: {
				...base.features,
				captions: true,
				voiceInput: loaded.enabled && base.features.voiceInput,
			},
			voice: { ...base.voice, character: "natural", pitch: 1 },
			sounds: { ...base.sounds, enabled: false },
		};
	}

	#loadSession(): Promise<WispSession | undefined> {
		this.#sessionLoad ??= Promise.all([
			import("../wisp/session"),
			import("../wisp/soul-store"),
			import("../wisp/visit"),
			this.#settings(),
		]).then(
			([{ WispSession }, { SoulStore }, visit, settings]) => {
				if (this.#abort.signal.aborted) return undefined;
				const soul = new SoulStore();
				this.#soul = soul;
				this.#name = soul.soul.name;
				const session = new WispSession({
					context: () => ({
						path: "/me",
						as: "sohel",
						visitor: soul.note(),
						...visit.siteLook(),
						actionsDone: visit.recentDeeds(),
					}),
					onActions: (actions) => this.#act(actions),
					onCommand: (command) => this.#command(command),
					onVisitorWords: (text) => {
						this.#name = soul.hear(text) ?? soul.soul.name;
					},
					hello: () => "",
					consented: () => read(CONSENT_KEY) === "1",
					persona: {
						lines: ME_LINES,
						answer: (question, history) => meReply(this.#content, question, history).lines,
						filmed: (question) => this.#filmed(question),
					},
				});
				session.configure(settings);
				session.setMuted(true);
				session.subscribe(() => this.#follow());
				this.#session = session;
				this.#follow();
				return session;
			},
			() => {
				this.#sessionLoad = undefined;
				return undefined;
			},
		);
		return this.#sessionLoad;
	}

	#follow() {
		const now = this.#session?.getSnapshot();
		if (!now) return;
		if (now.captionId !== this.#captionId) {
			this.#captionId = now.captionId;
			if (now.caption)
				this.#written =
					now.phase === "speaking" && this.#written
						? `${this.#written} ${now.caption}`
						: now.caption;
		}
		this.#compose(now);
		if (now.phase === "idle" || now.phase === "listening") this.#settle();
	}

	#compose(now: WispSnapshot | undefined = this.#session?.getSnapshot()) {
		const caption = this.#caption;
		const cueing = this.#busy && !!(now?.visitorLine || this.#snapshot.visitorLine);
		const phase = caption ? "speaking" : cueing ? "thinking" : (now?.phase ?? "closed");
		if (now) this.#film?.pose(this.#pose(now.phase));
		this.#set({
			phase,
			line: caption?.line ?? (this.#written || this.#snapshot.line),
			writing: !caption && !!this.#written,
			visitorLine: now?.visitorLine || (phase === "listening" ? "" : this.#snapshot.visitorLine),
			consent: now?.consent ?? false,
			micOn: now?.micOn ?? false,
			canUseMic: now?.canUseMic ?? false,
		});
	}

	#greet() {
		const { soul } = this.#soul ?? {};
		const session = this.#session;
		if (!session || !soul || session.getSnapshot().phase !== "closed") return;
		const hour = new Date().getHours();
		const takes = greetingTakes(hour, soul.chats > 0).filter((take) => FILM.clips[take]);
		if (this.#film && takes.length) {
			void this.#play(takes);
			return;
		}
		const first = this.#content.identity.name.split(" ")[0] || "Sohel";
		void session.tell(greeting(first, soul, hour), "happy");
	}

	#act(actions: readonly WispAction[]) {
		for (const action of actions) {
			if (action.kind === "theme") void applyThemeMode(action.mode);
			else if (action.kind === "accent") void applyAccent(action.accent);
			else {
				const exhibit = exhibitFor(action, this.#content, this.#name);
				if (exhibit) this.#pending = exhibit;
			}
		}
	}

	#command(command: VoiceCommand) {
		const session = this.#session;
		if (!session) return;
		const { moments } = ME_LINES;
		const say = (text: string, mood: WispMood = "neutral", actions: WispAction[] = []) =>
			void session.tell(text, mood, actions);
		if (typeof command === "object") return this.#perform(command.action, say);
		switch (command) {
			case "stop":
				this.stop();
				return;
			case "mute":
			case "unmute":
				this.setMuted(command === "mute");
				return say(command === "mute" ? moments.muted : moments.unmuted);
			case "captions-on":
				return say(moments.captionsOn);
			case "captions-off":
				return say(moments.captionsOff);
			case "type":
				session.stopListening();
				return session.showTyping();
			case "hide":
			case "end":
				session.stopListening(true);
				this.show(undefined);
				if (this.#film && FILM.clips.goodbye) return void this.#play(["goodbye"]);
				return say(moments.goodbye, "happy");
			default:
				return say(moments.noPlay, "laugh");
		}
	}

	#perform(
		action: WispAction,
		say: (text: string, mood?: WispMood, actions?: WispAction[]) => void,
	) {
		if (action.kind === "theme")
			return say(action.mode === "dark" ? "Lights down." : "Lights up.", "happy", [action]);
		if (action.kind === "accent") return say("Done.", "happy", [action]);
		const exhibit = exhibitFor(action, this.#content, this.#name);
		if (exhibit) {
			const [text, mood] = LEADS[exhibit.id] ?? [`This is ${exhibit.title}.`, "happy"];
			return say(text, mood, [action]);
		}
		if (action.kind === "navigate") return this.#navigate(action.href);
		say(
			action.kind === "scroll" ? "There's just me on this page." : ME_LINES.moments.noPlay,
			"laugh",
		);
	}

	#wake() {
		this.#set({ muted: read(MUTED_KEY) === "1" });
		this.#film?.allowSound();
	}

	async ask(text: string) {
		this.#wake();
		this.#hush();
		this.#written = "";
		const session = this.#session ?? (await this.#loadSession());
		if (!session) {
			this.#set({ visitorLine: text });
			if (this.#filmed(text) !== undefined) return;
			const { lines } = meReply(this.#content, text);
			this.#written = lines.map((line) => line.text).join(" ");
			this.#act(lines.flatMap(({ actions }) => actions));
			this.#compose();
			this.#settle();
			return;
		}
		this.#soul?.chatted();
		await session.ask(text);
	}

	async mic() {
		this.#wake();
		this.#hush();
		const session = this.#session ?? (await this.#loadSession());
		if (!session) return;
		const { consent, micOn, phase } = session.getSnapshot();
		if (consent) {
			write(CONSENT_KEY, "1");
			return session.consent();
		}
		if (micOn) {
			if (phase === "speaking" && session.interrupt()) return;
			return session.stopListening();
		}
		session.interrupt();
		return session.talk();
	}

	stop() {
		this.#hush();
		this.#session?.interrupt();
	}

	setMuted(muted: boolean) {
		write(MUTED_KEY, muted ? "1" : "0");
		this.#set({ muted });
		this.#film?.setMuted(muted);
		if (!muted) this.#film?.allowSound();
	}

	typing() {
		clearTimeout(this.#typing);
		this.#reading = true;
		this.#compose();
		this.#typing = setTimeout(() => {
			this.#reading = false;
			this.#compose();
		}, READING_MS);
	}

	prepare() {
		this.#session?.prepare();
	}

	dispose() {
		this.#abort.abort();
		cancelAnimationFrame(this.#tick);
		clearTimeout(this.#typing);
		this.#session?.dispose();
		this.#session = undefined;
		this.#film?.dispose();
		this.#film = undefined;
		this.#listeners.clear();
	}
}
