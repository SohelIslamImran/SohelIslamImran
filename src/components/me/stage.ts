import type { PortfolioContent } from "../../types/content";
import { meAnswer } from "../../lib/me/answers";
import { exhibitFor, type Exhibit } from "../../lib/me/exhibits";
import { arrange, type Arrangement } from "../../lib/me/framing";
import { ME_LINES, greeting } from "../../lib/me/lines";
import { HEAD_SOURCE, readHead } from "../../lib/me/head";
import { Manner, type Doing } from "../../lib/me/manner";
import { speechWords, wordAt, type SpokenWord } from "../../lib/me/speech";
import type { VoiceCommand } from "../../lib/wisp/commands";
import type { WispAction, WispMood } from "../../lib/wisp/protocol";
import { DEFAULT_WISP_CLIENT_SETTINGS, type WispClientSettings } from "../../lib/wisp/settings";
import { DEFAULT_CHARS_PER_SECOND, estimateSeconds } from "../../lib/wisp/speech-plan";
import { applyAccent, applyThemeMode } from "../appearance";
import type * as Mouth from "../wisp/mouth";
import type { WispPhase, WispSession } from "../wisp/session";
import type { SoulStore } from "../wisp/soul-store";
import { loadSettings } from "../../lib/wisp/load-settings";
import { Bust } from "./bust";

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
	drawn: boolean;
	ready: boolean;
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
	drawn: true,
	ready: false,
};

const CONSENT_KEY = "wisp:voice";
const MUTED_KEY = "me:muted";
const WAKE_MS = 700;
const READING_MS = 1600;

const MALE_VOICES = [
	/microsoft (andrew|brian|guy|christopher|eric).*online/i,
	/google uk english male/i,
	/\b(evan|nathan|tom|aaron|reed|rishi|daniel|alex|fred)\b/i,
	/\b(david|mark|guy)\b/i,
	/\bmale\b/i,
];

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

const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

function doingFor(phase: WispPhase, reading: boolean): Doing {
	if (phase === "speaking") return "speaking";
	if (phase === "thinking") return "thinking";
	if (phase === "listening" || phase === "hearing" || phase === "waking") return "listening";
	return reading ? "reading" : "resting";
}

export class MeStage {
	#canvas: HTMLCanvasElement;
	#root: HTMLElement;
	#content: PortfolioContent;
	#navigate: (href: string) => void;
	#listeners = new Set<() => void>();
	#snapshot: StageSnapshot = QUIET_STAGE;
	#bust: Bust | undefined;
	#manner = new Manner(Math.floor(Math.random() * 1e6) + 1);
	#session: WispSession | undefined;
	#sessionLoad: Promise<WispSession | undefined> | undefined;
	#mouth: typeof Mouth | undefined;
	#soul: SoulStore | undefined;
	#name: string | undefined;
	#abort = new AbortController();
	#frame = 0;
	#last = 0;
	#size = { width: 1, height: 1 };
	#plan: Arrangement = arrange(1, 1, false);
	#view = { x: 0, y: 0, scale: 1 };
	#placed = false;
	#pointer = { x: 0, y: 0, at: -1e9 };
	#typedAt = -1e9;
	#caret = 0;
	#words: SpokenWord[] = [];
	#captionId = 0;
	#lineAt = 0;
	#mood: WispMood = "neutral";
	#calm: MediaQueryList;

	constructor(options: {
		canvas: HTMLCanvasElement;
		root: HTMLElement;
		content: PortfolioContent;
		navigate: (href: string) => void;
	}) {
		this.#canvas = options.canvas;
		this.#root = options.root;
		this.#content = options.content;
		this.#navigate = options.navigate;
		this.#calm = window.matchMedia("(prefers-reduced-motion: reduce)");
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
		const listen = { signal, passive: true } as const;
		window.addEventListener("resize", () => this.#resize(), listen);
		window.addEventListener(
			"pointermove",
			(event) => {
				this.#pointer = { x: event.clientX, y: event.clientY, at: performance.now() };
			},
			listen,
		);
		document.addEventListener(
			"visibilitychange",
			() => {
				if (document.hidden) {
					cancelAnimationFrame(this.#frame);
					this.#session?.pause();
				} else {
					this.#session?.unpause();
					this.#run();
				}
			},
			listen,
		);
		const foot = this.#root.querySelector("[data-me-foot]");
		const grown = new ResizeObserver(() => this.#arrange());
		if (foot) grown.observe(foot);
		signal.addEventListener("abort", () => {
			grown.disconnect();
		});
		this.#canvas.addEventListener("webglcontextlost", () => this.#undraw(), listen);

		this.#resize();
		const talking = this.#loadSession();
		try {
			await this.#appear();
		} catch {
			this.#undraw();
		}
		if (signal.aborted) return;
		await talking;
		if (!signal.aborted) this.#greet();
	}

	#undraw() {
		if (this.#abort.signal.aborted) return;
		cancelAnimationFrame(this.#frame);
		this.#bust = undefined;
		this.#set({ drawn: false, awake: true });
	}

	async #appear() {
		const reply = await fetch(HEAD_SOURCE, { signal: this.#abort.signal });
		if (!reply.ok) throw new Error("The head did not load");
		const head = readHead(await reply.arrayBuffer());
		if (this.#abort.signal.aborted) return;
		this.#bust = new Bust(this.#canvas, head);
		this.#root.dataset.here = "";
		this.#run();
		await pause(this.#calm.matches ? 0 : WAKE_MS);
		this.#set({ awake: true });
	}

	#resize() {
		const box = this.#root.getBoundingClientRect();
		this.#size = { width: Math.max(1, box.width), height: Math.max(1, box.height) };
		this.#arrange();
		this.#placed = false;
	}

	#arrange() {
		const { width, height } = this.#size;
		const foot = this.#root.querySelector<HTMLElement>("[data-me-foot]")?.offsetHeight;
		this.#plan = arrange(width, height, !!this.#snapshot.exhibit);
		const { centre, card, portrait } = this.#plan;
		const { style, dataset } = this.#root;
		if (foot) style.setProperty("--me-foot-height", `${foot}px`);
		style.setProperty("--me-shade", `${portrait.y + portrait.scale * 0.1}px`);
		style.setProperty("--me-shade-depth", `${portrait.scale * 0.115}px`);
		style.setProperty("--me-centre", `${centre}px`);
		style.setProperty("--me-card-x", `${card.x}px`);
		style.setProperty("--me-card-y", `${card.y}px`);
		style.setProperty("--me-card-width", `${card.width}px`);
		dataset.narrow = String(this.#plan.narrow);
	}

	show(exhibit: Exhibit | undefined) {
		if (
			exhibit?.id === this.#snapshot.exhibit?.id &&
			exhibit?.word === this.#snapshot.exhibit?.word
		)
			return;
		const seen = this.#snapshot.seen.filter((item) => item.id !== exhibit?.id);
		this.#set({ exhibit, seen: exhibit ? [...seen, exhibit].slice(-6) : this.#snapshot.seen });
		this.#arrange();
	}

	#run() {
		cancelAnimationFrame(this.#frame);
		this.#last = performance.now();
		const tick = (now: number) => {
			if (!this.#bust || this.#abort.signal.aborted) return;
			this.#frame = requestAnimationFrame(tick);
			const elapsed = Math.min(0.1, Math.max(0, (now - this.#last) / 1000));
			this.#last = now;
			this.#draw(elapsed, now);
		};
		this.#frame = requestAnimationFrame(tick);
	}

	#lips(now: number): { open: number; width: number } {
		const session = this.#session;
		const { phase, engine } = session?.getSnapshot() ?? { phase: "closed", engine: null };
		if (phase !== "speaking" || !session || !this.#mouth) return { open: 0, width: 0.5 };
		if (engine && engine !== "captions") {
			const { open, width, hiss } = session.mouthShape;
			return { open: open * (1 - hiss * 0.4), width };
		}
		const seconds = (now - this.#lineAt) / 1000;
		const word = this.#words[wordAt(this.#words, seconds)];
		return word
			? this.#mouth.wordMouth(word.text, seconds - word.at, word.seconds)
			: { open: 0, width: 0.5 };
	}

	#followWords(now: number) {
		const { phase } = this.#snapshot;
		if (!this.#words.length) return;
		const last = this.#words.length - 1;
		const word = phase === "speaking" ? wordAt(this.#words, (now - this.#lineAt) / 1000) : last;
		if (word !== this.#snapshot.word) this.#set({ word });
	}

	#draw(elapsed: number, now: number) {
		const { width, height } = this.#size;
		const { portrait, card } = this.#plan;
		const calm = this.#calm.matches;
		const follow = calm || !this.#placed ? 1 : 1 - Math.exp(-elapsed * 4.2);
		this.#placed = true;
		for (const key of ["x", "y", "scale"] as const)
			this.#view[key] += (portrait[key] - this.#view[key]) * follow;
		this.#followWords(now);

		const session = this.#session;
		const phase = this.#snapshot.phase;
		const reading = now - this.#typedAt < READING_MS;
		const near = now - this.#pointer.at < 5000;
		const faceX = this.#view.x;
		const faceY = this.#view.y - 0.024 * this.#view.scale;
		const toward = (x: number, y: number, reach: number) => ({
			x: Math.max(-1, Math.min(1, ((x - faceX) / width) * reach)),
			y: Math.max(-1, Math.min(1, ((y - faceY) / height) * reach)),
		});
		const mouth = this.#lips(now);
		const bearing = this.#manner.step(elapsed, {
			doing: this.#snapshot.awake ? doingFor(phase, reading) : "away",
			mood: this.#mood,
			visitor: near ? toward(this.#pointer.x, this.#pointer.y, 0.55) : { x: 0, y: 0 },
			reading: { x: (this.#caret - 0.5) * 0.5, y: 0.95 },
			showing: this.#snapshot.exhibit ? toward(card.x, card.y + 90, 1.9) : undefined,
			mouth,
			hearing: session?.inputLevel ?? 0,
			calm,
		});
		this.#bust?.draw(
			{ width, height, ratio: Math.min(2, window.devicePixelRatio || 1), ...this.#view },
			bearing,
		);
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
			import("../wisp/mouth"),
			import("../wisp/soul-store"),
			import("../wisp/visit"),
			this.#settings(),
		]).then(
			([{ WispSession }, mouth, { SoulStore }, visit, settings]) => {
				if (this.#abort.signal.aborted) return undefined;
				this.#mouth = mouth;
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
					hello: () => ME_LINES.first,
					consented: () => read(CONSENT_KEY) === "1",
					persona: {
						lines: ME_LINES,
						speaker: "marius",
						deviceVoice: { preferred: MALE_VOICES, pitch: 0.95 },
						answer: (question, history) => meAnswer(this.#content, question, history),
					},
				});
				session.configure(settings);
				session.setMuted(this.#snapshot.muted);
				session.subscribe(() => this.#follow());
				this.#session = session;
				this.#set({ ready: true });
				this.#follow();
				if (!this.#snapshot.muted) session.warmUp();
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
		const session = this.#session;
		if (!session) return;
		const now = session.getSnapshot();
		this.#mood = now.mood;
		if (now.captionId !== this.#captionId) {
			this.#captionId = now.captionId;
			this.#lineAt = performance.now();
			const voiced = now.engine && now.engine !== "captions";
			this.#words = this.#mouth
				? speechWords(
						now.caption,
						this.#mouth.wordSeconds,
						voiced ? estimateSeconds(now.caption, DEFAULT_CHARS_PER_SECOND) : undefined,
					)
				: [];
			if (/\?\s*$/.test(now.caption)) this.#mood = "curious";
			this.#set({ word: this.#snapshot.drawn ? -1 : this.#words.length });
		}
		this.#set({
			phase: now.phase,
			line: now.caption || this.#snapshot.line,
			visitorLine: now.visitorLine || (now.phase === "listening" ? "" : this.#snapshot.visitorLine),
			consent: now.consent,
			micOn: now.micOn,
			canUseMic: now.canUseMic,
			muted: now.muted,
		});
	}

	#greet() {
		const { soul } = this.#soul ?? {};
		const session = this.#session;
		if (!session || !soul || session.getSnapshot().phase !== "closed") return;
		const first = this.#content.identity.name.split(" ")[0] || "Sohel";
		this.#manner.nod(0.8);
		void session.tell(greeting(first, soul, new Date().getHours()), "happy");
	}

	#act(actions: readonly WispAction[]) {
		for (const action of actions) {
			if (action.kind === "theme") void applyThemeMode(action.mode);
			else if (action.kind === "accent") void applyAccent(action.accent);
			else {
				const exhibit = exhibitFor(action, this.#content, this.#name);
				if (exhibit) this.show(exhibit);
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
				session.interrupt();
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
				session.stopListening();
				this.show(undefined);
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

	async ask(text: string) {
		const session = this.#session ?? (await this.#loadSession());
		if (!session) {
			const [first] = meAnswer(this.#content, text);
			this.#set({ line: first?.text ?? "", word: Infinity, visitorLine: text });
			this.#act(first?.actions ?? []);
			return;
		}
		this.#soul?.chatted();
		await session.ask(text, { voice: !this.#snapshot.muted });
	}

	async mic() {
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
		this.#session?.interrupt();
	}

	setMuted(muted: boolean) {
		write(MUTED_KEY, muted ? "1" : "0");
		this.#set({ muted });
		this.#session?.setMuted(muted);
		if (!muted) this.#session?.warmUp();
	}

	typing(length: number) {
		this.#typedAt = performance.now();
		this.#caret = Math.min(1, length / 46);
	}

	prepare() {
		this.#session?.prepare();
	}

	dispose() {
		this.#abort.abort();
		cancelAnimationFrame(this.#frame);
		this.#session?.dispose();
		this.#session = undefined;
		this.#bust?.dispose();
		this.#bust = undefined;
		this.#listeners.clear();
	}
}
