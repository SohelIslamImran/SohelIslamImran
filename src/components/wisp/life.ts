import { Creature, FACES, type CreatureFace, type PhaseWeights } from "../../lib/wisp/creature";
import {
	flightAt,
	planFlight,
	startFling,
	stepFling,
	type Fling,
	type Flight,
} from "../../lib/wisp/locomotion";
import { Dyn, approach, clamp, smoothstep } from "../../lib/wisp/motion";
import {
	hexToRgb,
	palettesFor,
	type Palette,
	type PaletteKey,
	type Rgb,
} from "../../lib/wisp/palette";
import {
	Attention,
	footprint,
	inside,
	pickPerch,
	type Box,
	type PerchSpot,
} from "../../lib/wisp/perch";
import { CircleTracker } from "../../lib/wisp/play";
import type { WispMood } from "../../lib/wisp/protocol";
import type { WispClientSettings } from "../../lib/wisp/settings";
import type { LifeReaction, SoundDetail } from "../../lib/wisp/sound-gate";
import {
	OBSTACLE_WEIGHTS,
	chooseBubbleSide,
	type BubbleSide,
	type Obstacle,
	type Point,
	type Rect,
} from "../../lib/wisp/spatial";
import { accentOptions } from "../appearance";
import { Habitat } from "./habitat";
import { CLOSED_MOUTH, type MouthShape } from "./mouth";
import { createRenderer, type Renderer } from "./renderer";
import type { WispPhase } from "./session";
import {
	blocked,
	clearPerches,
	findHome,
	coverage,
	floatSpot,
	narrow,
	NARROW_RIDE,
	rideColumn,
	inkOf,
	measureDot,
	respot,
	hidingDots,
	spotsBy,
	stageBounds,
	type Home,
} from "./stage";

export interface LifeElements {
	root: HTMLElement;
	canvas: HTMLCanvasElement;
	button: HTMLElement;
	fallback: HTMLElement;
}

export interface LifeHooks {
	phase: () => WispPhase;
	mood: () => WispMood;
	outputLevel: () => number;
	inputLevel: () => number;
	mouthShape?: () => MouthShape;
	voiceLoad?: () => number | null;
	voicing?: () => boolean;
	voiceReady?: () => boolean;
	voiceComing?: () => boolean;
	onDrawn?: () => void;
	onOfferMoment?: (section: string | undefined) => boolean;
	onReact?: (reaction: LifeReaction, detail?: SoundDetail) => void;
	onLongPress?: () => void;
	onFound?: () => void;
	onHiding?: (hiding: boolean) => void;
	onFace?: (face: Face) => void;
	onCarry?: (point: Point | null) => void;
	onDrop?: (point: Point) => boolean;
}

export type LifeAct =
	| "wave"
	| "hop"
	| "spin"
	| "blep"
	| "yawn"
	| "stretch"
	| "giggle"
	| "nod"
	| "shy"
	| "sparkle"
	| "peek"
	| "bow"
	| "wink"
	| "hum"
	| "sneeze"
	| "shake"
	| "gulp";

export type LifeOptions = Pick<WispClientSettings, "appearance" | "motion">;

export type Face = CreatureFace;

const DEFAULT_LIFE_OPTIONS: LifeOptions = {
	appearance: { color: "accent", size: "medium", light: true, fireflies: true },
	motion: { energy: "lively", roam: true, celebrations: true, playful: true, haptics: true },
};

const SIZE_SCALE = { small: 0.84, medium: 1, large: 1.16 } as const;
const ENERGY_BIAS = { calm: 0.6, lively: 1, bouncy: 1.4 } as const;
const CANVAS_RADII = 5.4;
const REST_FRAME_MS = 125;
const GATHER_ALONE_S = 3.2;

const GATHER_BREATH_S = 1.6;
const PURR_WINDOW_S = 4;
const CLICK_GRACE_S = 0.5;
const WELCOME_AFTER_S = 30;
const DOZE_AFTER_S = 75;
const BUBBLE_HOLD_S = 1;
const BUBBLE_GAP = 26;
const BUBBLE_HOP_OUT_S = 0.12;
const BUBBLE_HOP_IN_S = 0.24;
const TRAIL = [
	{ t: 0.16, r: 2.4, hz: 6.5 },
	{ t: 0.5, r: 3.5, hz: 5 },
	{ t: 0.84, r: 4.8, hz: 3.9 },
] as const;
const TRAIL_LAG_MAX = 14;
const TRAIL_REACH = 72;
const HOME_RECHECK_S = 0.25;
const STAGE_RECHECK_S = 0.25;
const HOME_SETTLE_MAX_S = 3;
const RIDE_SPEED = 1300;
const RIDE_SETTLE_S = 0.32;
const PAGE_SETTLE_S = 0.7;
const IDLE_ACTS = {
	glance: 4,
	visitor: 3,
	flick: 1.5,
	firefly: 2.2,
	stretch: 1.2,
	hum: 1.1,
	hop: 1.4,
	blep: 1,
	wink: 0.7,
	wiggle: 0.8,
	spin: 0.55,
	shake: 0.55,
	gulp: 0.6,
	yawn: 0.45,
	sneeze: 0.22,
	hiccup: 0.22,
	move: 2,
} as const;
type IdleAct = keyof typeof IDLE_ACTS;
const PLAYFUL_IDLE: ReadonlySet<IdleAct> = new Set([
	"hop",
	"blep",
	"wink",
	"wiggle",
	"spin",
	"gulp",
	"sneeze",
	"hiccup",
]);
const INTEREST_SELECTOR =
	'a[href^="mailto:"], [data-wisp-target="contact-email"], [data-wisp-target^="project:"]';
const EXCITING_SELECTOR = 'a[href^="mailto:"], [data-wisp-target="contact-email"]';
const SECTION_SELECTOR = "main section[id], main [data-wisp-section]";
const TEXT_TAGS = new Set(["H1", "H2", "H3", "H4", "P", "LI", "BLOCKQUOTE"]);

function lineBoxes(el: Element, range: Range): Rect[] {
	const lines: Rect[] = [];
	const rects: DOMRect[] = [];
	const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
	for (let node = walker.nextNode(); node; node = walker.nextNode()) {
		if (!node.textContent?.trim()) continue;
		range.selectNodeContents(node);
		rects.push(...range.getClientRects());
	}
	for (const r of rects) {
		if (r.width < 1 || r.height < 1) continue;
		const line = lines.find((l) => Math.abs(l.y - r.top) < r.height * 0.5);
		if (!line) {
			lines.push({ x: r.left, y: r.top, w: r.width, h: r.height });
			continue;
		}
		const right = Math.max(line.x + line.w, r.right);
		const bottom = Math.max(line.y + line.h, r.bottom);
		line.x = Math.min(line.x, r.left);
		line.y = Math.min(line.y, r.top);
		line.w = right - line.x;
		line.h = bottom - line.y;
		if (lines.length > 40) return [];
	}
	return lines;
}

const CRAMPED_SIZE = 0.5;
const PAGE_CHANGE_S = 0.55;
const STILL_AFTER_S = 2.5;
const STILL_DT = 1e-6;
const OBSTACLE_SELECTOR =
	"h1,h2,h3,h4,p,li,blockquote,pre,figure,img,video,canvas,table,button,a,input,textarea,select,label,[role=button],nav,header";
const PHASE_GLOW: Readonly<Record<WispPhase, PhaseWeights>> = {
	closed: [0, 0, 0, 0],
	idle: [0, 0, 0, 0],
	waking: [0.6, 0, 0, 0],
	listening: [1, 0, 0, 0],
	hearing: [0.7, 1, 0, 0],
	thinking: [0, 0, 1, 0],
	speaking: [0, 0, 0, 1],
};
const FACE_PALETTE: Partial<Record<Face, PaletteKey>> = {
	neutral: "rest",
	bored: "sleepy",
	excited: "happy",
};

type LifeState = "asleep" | "waking" | "awake" | "homing" | "tucked";

interface View {
	w: number;
	h: number;
	sx: number;
	sy: number;
	seen: { x: number; y: number; w: number; h: number };
}

interface Perched {
	kind: "rest";
	x: number;
	y: number;
	spot: PerchSpot["kind"];
	element?: Element;
	checkedAt: number;
}

type Move =
	| Perched
	| {
			kind: "fly";
			flight: Flight;
			t: number;
			launched: boolean;
			spot: PerchSpot["kind"];
			element?: Element;
			then?: () => void;
			grow?: boolean;
	  }
	| { kind: "drag"; grab: Point }
	| { kind: "fling"; fling: Fling }
	| {
			kind: "ride";
			anchor: Point;
			x: Dyn;
			y: Dyn;
			since: number;
			scrollX: number;
			scrollY: number;
			settle: number;
			quiet: number;
	  }
	| {
			kind: "float";
			anchor: Point;
			since: number;
			scrollY: number;
	  }
	| {
			kind: "orbit";
			center: Point;
			rx: number;
			ry: number;
			a0: number;
			dir: number;
			start: number;
			duration: number;
			focus: Rect;
			resolve: () => void;
	  }
	| { kind: "carry"; load: Element; from: Point; layer: string | null };

const random = Math.random;

export class WispLife {
	#el: LifeElements;
	#hooks: LifeHooks;
	#options: LifeOptions;
	#creature: Creature;
	#renderer: Renderer | undefined;
	#habitat: Habitat | undefined;
	#attention = new Attention();
	#state: LifeState = "awake";
	#tuck: {
		dot: Home;
		hide: boolean;
		until: number;
		hintAt: number;
		hints: number;
		checkedAt: number;
	} | null = null;
	#hiding = false;
	#glyphPending = false;
	#shown = false;
	#drawnNoted = false;
	#settleBy = 0;
	#homeSeen: { x: number; y: number; at: number } | undefined;
	#width = 0;
	#move: Move = { kind: "rest", x: 0, y: 0, spot: "float", checkedAt: 0 };
	#home: Home | null = null;
	#homeAllowed = false;
	#startedHome = false;
	#gatherFrom = 0;
	#gathered = false;
	#gatherGlinted = false;
	#homeHidden = false;
	#cramped = false;
	#recheckAt = 0;
	#restingSince = 0;
	#carried: { load: Element; run: string } | undefined;
	#carrying: Element | undefined;
	#carryCheckedAt = 0;
	#recent: Point[] = [];
	#radius = 24;
	#canvasSize = 168;
	#dpr = 1;
	#reduced = false;
	#lowPower = false;
	#disposed = false;
	#begun = false;
	#raf = 0;
	#restTimer = 0;
	#last = 0;
	#cleanup: (() => void)[] = [];
	#timers = new Set<number>();
	#drawn: Point | undefined;
	#scrollSeen: number | undefined;
	#fixed = false;

	#dark = 0;
	#theme = 1;
	#accent: Rgb = hexToRgb("#4c9aff");
	#accentShown: Rgb = [...this.#accent];
	#palettes: Record<PaletteKey, Palette> = palettesFor(this.#accent);
	#glowA: Rgb = [0.5, 0.6, 1];
	#glowB: Rgb = [0.6, 0.5, 1];
	#ink: Rgb = [0.1, 0.1, 0.12];
	#colorsRead = false;

	#pointer: (Point & { at: number }) | null = null;
	#pointerV: Point = { x: 0, y: 0 };
	#pointerType = "";
	#hovering = false;
	#press: { start: Point; at: number; id: number } | undefined;
	#longPress = 0;
	#suppressClick = false;
	#suppressUntil = 0;
	#lastActivity = 0;
	#mountedAt = 0;
	#hiddenAt = 0;
	#lastWelcome = Number.NEGATIVE_INFINITY;
	#strokes = { count: 0, dir: 0, since: 0 };
	#lastPet = Number.NEGATIVE_INFINITY;
	#circle: CircleTracker;
	#interest: { el: Element; at: number; fired: boolean } | undefined;
	#lastInterest = Number.NEGATIVE_INFINITY;
	#anticipating = false;

	#face: Face = "neutral";
	#faceNext: Face = "neutral";
	#faceNextAt = 0;
	#transient: { face: Face; until: number } | undefined;
	#drowsy = 0;
	#nextIdleAt = 0;
	#lastIdle: IdleAct | undefined;
	#watching: { index: number; until: number } | undefined;
	#glanceUntil = 0;
	#lastSectionGlance = Number.NEGATIVE_INFINITY;
	#lastOfferCheck = 0;
	#phaseWas: WispPhase = "closed";
	#mouthWas = 0;
	#dozing = false;
	#talkSpot = false;
	#section: string | undefined;
	#observer: IntersectionObserver | undefined;
	#themeObserver: MutationObserver | undefined;
	#wakeTimer = 0;
	#follow = { x: new Dyn(4.5, 0.8, 1), y: new Dyn(4.5, 0.8, 1) };
	#hover = { x: new Dyn(1.4, 0.75, 0.4), y: new Dyn(1.4, 0.75, 0.4) };

	#bubble: HTMLElement | undefined;
	#bubbleObserver: ResizeObserver | undefined;
	#bubbleSize = { w: 0, h: 0 };
	#bubbleSide: BubbleSide | "" = "";
	#bubbleSlide = 0;
	#bubbleSideAt = 0;
	#bubbleFrom: Point | undefined;
	#bubbleArea = 0;
	#bubbleLook: Record<string, string> = {};
	#bubbleObstacles: { at: number; list: Obstacle[]; scrolled?: boolean; from?: Point } | undefined;
	#stage: { at: number; box: Box } | undefined;
	#bubbleAt: { x: number; y: number } | undefined;
	#bubbleGlide: { x: Dyn; y: Dyn; side: BubbleSide; at: number } | undefined;
	#bubbleHop: { at: number; moved: boolean } | undefined;
	#shownSide: BubbleSide | "" = "";
	#bubbleOpacity = 1;
	#bubbleSeen = { k: 1, at: 0 };
	#trailAt = 0;
	#trail:
		| {
				el: HTMLElement;
				beads: HTMLElement[];
				springs: { x: Dyn; y: Dyn }[];
				pulse: number[];
				shown: string[];
				on: boolean;
				fixed: boolean;
				placed: boolean;
		  }
		| undefined;
	#hitShown = 0;

	constructor(
		elements: LifeElements,
		hooks: LifeHooks,
		options: LifeOptions = DEFAULT_LIFE_OPTIONS,
		awaken = false,
	) {
		this.#homeAllowed = awaken;
		this.#el = elements;
		this.#hooks = hooks;
		this.#options = options;
		this.#lowPower =
			(navigator.hardwareConcurrency ?? 8) <= 4 ||
			!!(navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData;
		this.#creature = new Creature(24);
		this.#circle = new CircleTracker(144);
		this.#renderer = createRenderer(elements.canvas);
		elements.root.dataset.renderer = this.#renderer ? "webgl" : "css";
		const restored = () => {
			this.#renderer?.dispose();
			this.#renderer = createRenderer(elements.canvas);
			this.#renderer?.resize(this.#canvasSize, this.#dpr);
			elements.root.dataset.renderer = this.#renderer ? "webgl" : "css";
		};
		const lost = () => {
			elements.root.dataset.renderer = "css";
		};
		elements.canvas.addEventListener("webglcontextrestored", restored);
		elements.canvas.addEventListener("webglcontextlost", lost);
		this.#cleanup.push(() => {
			elements.canvas.removeEventListener("webglcontextrestored", restored);
			elements.canvas.removeEventListener("webglcontextlost", lost);
		});
		this.#bindInputs();
		this.#readTheme();
		this.#habitat = new Habitat({
			light: options.appearance.light,
			fireflies: options.appearance.fireflies,
		});
		this.#habitat.reduced = this.#reduced;
		this.#resize();
		const now = this.#now();
		this.#mountedAt = now;
		this.#lastActivity = now;
		this.#last = now;
		this.#nextIdleAt = now + 8;
		this.#begin(awaken);
		this.#raf = requestAnimationFrame(this.#frame);
		if (import.meta.env.DEV) {
			const fake: { phase?: WispPhase; level?: number } = {};
			const real = this.#hooks;
			this.#hooks = {
				...real,
				phase: () => fake.phase ?? real.phase(),
				inputLevel: () => fake.level ?? real.inputLevel(),
			};
			const debug = {
				state: () => ({
					state: this.#state,
					move: this.#move.kind,
					spot: "spot" in this.#move ? this.#move.spot : null,
					hiding: this.#hiding,
					pose: this.#creature.pose,
					echo: this.#creature.echo.opacity,
					dreaming: this.#creature.echo.dreaming,
					face: this.#face,
					budget: this.#attention.budget,
					reading: this.#attention.reading(this.#now()),
					position: this.position,
					feet: { x: this.#creature.x, y: this.#creature.y },
					home: this.#home,
					section: this.#section,
					gather: this.#creature.gather,
					flies: this.#creature.swarm.views(1).map((fly) => Number(fly.light.toFixed(2))),
				}),
				wake: () => this.#wakeUp(),
				goHome: () => this.#goHome(),
				pose: (name: Parameters<Creature["setPose"]>[0], seconds = 2) =>
					this.#creature.setPose(name, seconds),
				relocate: () => this.#relocate({}),
				celebrate: () => this.celebrate(),
				perform: (act: LifeAct) => this.perform(act),
				act: (phase?: WispPhase, level?: number) => {
					fake.phase = phase;
					fake.level = level;
				},
			};
			(window as unknown as { __wisp?: typeof debug }).__wisp = debug;
		}
	}

	get startedHome() {
		return this.#startedHome;
	}

	get size() {
		return this.#canvasSize;
	}

	get position(): Point {
		const c = this.#creature;
		return {
			x: c.x - window.scrollX,
			y: c.y - this.#radius * c.size.value - window.scrollY,
		};
	}

	get section() {
		return this.#section;
	}

	get touch() {
		return this.#pointerType === "touch" || this.#pointerType === "pen";
	}

	perform(act: LifeAct): boolean {
		if (
			this.#state !== "awake" ||
			(this.#move.kind !== "rest" && this.#move.kind !== "float") ||
			this.#hiding
		)
			return false;
		this.#rouse();
		const c = this.#creature;
		const side = this.#side();
		switch (act) {
			case "wave":
				this.#feel("happy", 1.6);
				this.#react("wave");
				c.act("wiggle", side);
				return true;
			case "hop":
				this.#feel("happy", 1.2);
				this.#react("hop", 0.6);
				if (!this.#reduced) this.#hopInPlace(36);
				return true;
			case "spin":
				this.twirl();
				return true;
			case "blep":
				this.#feel("happy", 1.6);
				c.act("blep", side);
				this.#react("blep");
				return true;
			case "yawn":
				this.#feel("sleepy", 2.4);
				c.act("yawn", side);
				this.#react("yawn");
				return true;
			case "stretch":
				c.act("stretch");
				return true;
			case "giggle":
				this.react("laugh", 1.6);
				c.act("giggle");
				this.#react("pet");
				return true;
			case "nod":
				this.nod();
				return true;
			case "shy":
				this.#feel("shy", 1.8);
				c.act("shy", side);
				return true;
			case "sparkle":
				c.act("sparkle");
				if (this.#options.motion.celebrations) this.#habitat?.sparkle(6);
				return true;
			case "peek":
				c.lookAt(null);
				this.#feel("curious", 1.6);
				this.#react("peek");
				return true;
			case "bow":
				this.#feel("proud", 1.6);
				c.act("bow");
				return true;
			case "wink":
				c.lookAt(null);
				this.#feel("happy", 0.9);
				c.act("wink", side);
				return true;
			case "hum":
				c.act("hum");
				this.#react("hum");
				return true;
			case "sneeze":
				c.act("sneeze", side);
				return true;
			case "shake":
				c.act("shake");
				this.#react("shake");
				return true;
			case "gulp":
				return this.#chaseFirefly(true);
		}
	}

	twirl() {
		this.#rouse();
		this.#feel("laugh", 2);
		this.glint();
		this.#react("trick");
		if (this.#reduced) return;
		const c = this.#creature;
		this.#hopInPlace(54, () => {
			c.act("spin", this.#side());
			c.setPose("happy", 0.8);
		});
	}

	#side(): number {
		const pointer = this.#pointer;
		if (pointer && this.#now() - pointer.at < 4) return pointer.x < this.position.x ? -1 : 1;
		return random() < 0.5 ? -1 : 1;
	}

	#react(reaction: LifeReaction, strength?: number, tune?: readonly number[]) {
		const width = document.documentElement.clientWidth || 1;
		const pan = clamp((this.position.x / width) * 2 - 1, -1, 1);
		this.#hooks.onReact?.(
			reaction,
			strength === undefined ? { pan, tune } : { pan, strength: clamp(strength, 0, 1) },
		);
	}

	#voiceCues() {
		for (const cue of this.#creature.drainCues()) this.#react(cue);
	}

	#later(fn: () => void, ms: number): number {
		const id = window.setTimeout(() => {
			this.#timers.delete(id);
			if (!this.#disposed) fn();
		}, ms);
		this.#timers.add(id);
		return id;
	}

	#chaseFirefly(eat: boolean): boolean {
		const c = this.#creature;
		if (!this.#options.appearance.fireflies) return false;
		if (eat) {
			if (!c.act("gulp")) return false;
			this.#feel("curious", 0.8);
			return true;
		}
		const lit = c.swarm
			.views(this.#radius)
			.map((fly, index) => ({ ...fly, index }))
			.filter((fly) => fly.light > 0.3);
		const fly = lit[Math.floor(random() * lit.length)];
		if (!fly) return false;
		this.#watching = { index: fly.index, until: this.#now() + 1.8 + random() * 1.2 };
		this.#feel("curious", 1.2);
		return true;
	}

	debut(force = false): number | null {
		if (this.#reduced) {
			if (this.#state !== "awake") this.#wakeUp();
			this.greet();
			return 0;
		}
		if (this.#state === "asleep") {
			if (!force && this.#gathering(this.#now())) return null;
			return this.#wakeUp();
		}
		const free = this.#state === "awake" && this.#move.kind === "rest";
		if (!free) {
			if (!force) return null;
			this.greet();
			return 0;
		}
		this.#rouse();
		this.#hopInPlace(64, () => {
			this.#creature.setPose("happy", 0.9);
			this.#feel("happy", 1.6);
		});
		return 800;
	}

	anticipate(on: boolean) {
		this.#anticipating = on;
		if (on) this.#feel("curious", 1.2);
	}

	wonder(rect: Rect) {
		this.attend(rect);
		this.#feel("curious", 2.4);
	}

	setBubble(element: HTMLElement | null) {
		this.#bubbleObserver?.disconnect();
		this.#bubbleObserver = undefined;
		this.#bubble = element ?? undefined;
		this.#bubbleAt = undefined;
		this.#bubbleGlide = undefined;
		this.#bubbleHop = undefined;
		this.#shownSide = "";
		this.#bubbleOpacity = 1;
		const trail = element?.querySelector<HTMLElement>("[data-wisp-trail]");
		this.#trail = trail
			? {
					el: trail,
					beads: [...trail.children] as HTMLElement[],
					springs: TRAIL.map(({ hz }) => ({
						x: new Dyn(hz, 0.7, 0),
						y: new Dyn(hz, 0.7, 0),
					})),
					pulse: TRAIL.map(() => 0),
					shown: TRAIL.map(() => ""),
					on: false,
					fixed: false,
					placed: false,
				}
			: undefined;
		element?.toggleAttribute("data-ride", this.#fixed);
		this.#bubbleSize = { w: element?.offsetWidth ?? 0, h: element?.offsetHeight ?? 0 };
		if (element && typeof ResizeObserver !== "undefined") {
			this.#bubbleObserver = new ResizeObserver(([entry]) => {
				const box = entry?.borderBoxSize?.[0];
				const empty = !this.#bubbleSize.w || !this.#bubbleSize.h;
				this.#bubbleSize = box
					? { w: box.inlineSize, h: box.blockSize }
					: { w: element.offsetWidth, h: element.offsetHeight };
				if (!this.#bubbleSize.w || !this.#bubbleSize.h) {
					this.#bubbleGlide = undefined;
					return;
				}
				if (empty) {
					this.#bubbleSideAt = 0;
					this.#bubbleFrom = undefined;
				}
				if (this.#hiding) return;
				this.#placeBubble();
			});
			this.#bubbleObserver.observe(element);
		}
		this.#bubbleSide = "";
		this.#bubbleSlide = 0;
		this.#bubbleSideAt = 0;
		this.#bubbleFrom = undefined;
		this.#bubbleLook = {};
		this.#bubbleObstacles = undefined;
	}

	consumeClickSuppression(): boolean {
		const value = this.#suppressClick && this.#now() <= this.#suppressUntil;
		this.#suppressClick = false;
		return value;
	}

	#suppressNextClick(pressed: boolean) {
		this.#suppressClick = true;
		this.#suppressUntil = pressed ? Infinity : this.#now() + CLICK_GRACE_S;
		if (!pressed) return;
		const up = () => {
			window.removeEventListener("pointerup", up, true);
			window.removeEventListener("pointercancel", up, true);
			this.#suppressUntil = this.#now() + CLICK_GRACE_S;
		};
		window.addEventListener("pointerup", up, true);
		window.addEventListener("pointercancel", up, true);
	}

	seek(): boolean {
		if (this.#state !== "tucked" || !this.#tuck?.hide) return false;
		this.#untuck(true);
		return true;
	}

	stopHiding() {
		if (!this.#hiding) return;
		if (this.#state === "tucked") this.#untuck(false);
		else this.#setHiding(false);
	}

	#setHiding(hiding: boolean) {
		if (this.#hiding === hiding) return;
		this.#hiding = hiding;
		this.#hooks.onHiding?.(hiding);
	}

	#leaveDot() {
		if (this.#state === "tucked") this.#untuck(false);
	}

	react(mood: WispMood, seconds = 1.4) {
		this.#feel(mood, seconds);
		if (mood === "happy" || mood === "laugh" || mood === "proud") this.glint();
		if (this.#reduced) return;
		if (mood === "surprised") this.#creature.startle(0.6);
		else this.#creature.squash.kick(mood === "laugh" ? -4 : -2);
	}

	glint() {
		this.#creature.glint();
	}

	sing() {
		this.#rouse();
		this.#creature.echo.sing(this.#now());
		this.#feel("excited", 1.8);
	}

	greet() {
		this.#leaveDot();
		this.#rouse();
		this.react("happy", 2.2);
		this.#react("greet");
		if (this.#reduced) return;
		this.#hopInPlace(40);
	}

	nod() {
		if (this.#reduced) return;
		const c = this.#creature;
		c.squash.kick(2.2);
		c.tilt.kick(random() < 0.5 ? 1.2 : -1.2);
	}

	gesture(text: string, mood: WispMood) {
		this.#rouse();
		if (this.#reduced) return;
		const line = text.trim();
		const c = this.#creature;
		if (line.endsWith("?")) {
			c.setPose("ask", 1.4);
			c.tilt.kick(random() < 0.5 ? 2 : -2);
		} else if (line.endsWith("!")) {
			c.setPose("bang", 0.9);
			c.squash.kick(-3);
		} else if (mood === "happy" || mood === "proud" || mood === "laugh") {
			c.setPose("happy", 0.9);
			c.squash.kick(-1.5);
		}
	}

	yieldTo(resumed: boolean) {
		if (resumed) {
			this.#feel("shy", 1);
			if (!this.#reduced) this.#creature.tilt.kick(1);
			return;
		}
		this.#feel("surprised", 0.9);
		if (!this.#reduced) this.#creature.startle(0.4);
	}

	setDrowsiness(level: number) {
		this.#drowsy = clamp(level, 0, 0.6);
	}

	celebrate() {
		this.#leaveDot();
		this.#rouse();
		this.react("laugh", 2);
		this.#react("celebrate");
		if (this.#options.motion.celebrations) {
			this.#habitat?.flash(0.7);
			this.#habitat?.sparkle(14);
		}
		if (this.#reduced) return;
		this.#hopInPlace(80, () => this.#creature.setPose("happy", 1));
	}

	showcase(rect: Rect): Promise<void> {
		this.#leaveDot();
		this.#rouse();
		this.attend(rect);
		if (this.#reduced) return Promise.resolve();
		this.#settle();
		const vw = document.documentElement.clientWidth;
		const vh = window.innerHeight;
		const left = clamp(rect.x, 0, vw);
		const right = clamp(rect.x + rect.w, 0, vw);
		const top = clamp(rect.y, 0, vh);
		const bottom = clamp(rect.y + rect.h, 0, vh);
		const focus = { x: left, y: top, w: Math.max(1, right - left), h: Math.max(1, bottom - top) };
		const R = this.#radius;
		const center = {
			x: (left + right) / 2 + window.scrollX,
			y: (top + bottom) / 2 + window.scrollY,
		};
		const rx = clamp((right - left) / 2 + R * 1.6, 70, vw / 2 - R * 1.5);
		const ry = clamp((bottom - top) / 2 + R * 2, 60, vh / 2 - R * 2);
		const c = this.#creature;
		const a0 = Math.atan2((c.y - center.y) / ry, (c.x - center.x) / rx);
		this.#follow.x.snap(c.x);
		this.#follow.y.snap(c.y);
		return new Promise((resolve) => {
			this.#move = {
				kind: "orbit",
				center,
				rx,
				ry,
				a0,
				dir: random() < 0.5 ? 1 : -1,
				start: this.#now(),
				duration: clamp(1.4 + (rx + ry) / 900, 1.5, 2.3),
				focus,
				resolve,
			};
			this.#creature.perched = 0;
			this.#feel("happy", 2.4);
		});
	}

	attend(rect: Rect) {
		if (this.#reduced) return;
		const c = this.#creature;
		c.lookAt({
			x: rect.x + rect.w / 2 + window.scrollX,
			y: rect.y + rect.h / 2 + window.scrollY,
		});
		this.#glanceUntil = this.#now() + 2.5;
		this.glint();
	}

	perchBy(element: Element): Promise<void> {
		this.#leaveDot();
		this.#rouse();
		const r = element.getBoundingClientRect();
		const spot =
			spotsBy(element, this.#radius, this.#el.root)[0] ??
			this.#bestPerch({ near: { x: r.left + r.width / 2, y: r.top } }) ??
			this.#floatPoint();
		return new Promise((resolve) => {
			const to = { x: spot.x + window.scrollX, y: spot.y + window.scrollY };
			this.#flyTo(to, spot.kind, spot.element, resolve);
		});
	}

	becomeDot(dot: Home, seconds: number, hide = false): Promise<void> {
		this.#rouse();
		this.#leaveDot();
		if (!hide && this.#talksLow()) {
			this.#relocate({ talk: true });
			return Promise.resolve();
		}
		const c = this.#creature;
		const to = { x: dot.x + window.scrollX, y: dot.y + window.scrollY };
		return new Promise((resolve) => {
			const tuck = () => {
				resolve();
				const there = this.#move.kind === "rest" && this.#move.spot === "dot";
				const spot = there ? measureDot(dot) : null;
				if (!spot || (hide && !this.#hiding)) {
					if (hide) this.#setHiding(false);
					if (there) this.#relocate({});
					return;
				}
				this.#state = "tucked";
				this.#ink = inkOf(spot.element);
				c.wake.target = 0;
				c.glow.target = 0.1;
				c.perched = 0;
				const now = this.#now();
				this.#tuck = {
					dot: spot,
					hide,
					until: now + seconds,
					hintAt: now + (hide ? 7 : seconds),
					hints: 0,
					checkedAt: now,
				};
				this.#stayOn(spot);
			};
			if (this.#reduced) {
				this.#land(to, "dot", dot.element);
				tuck();
				return;
			}
			this.#flyTo(to, "dot", dot.element, tuck, 60);
		});
	}

	canHide(): boolean {
		return hidingDots(this.#radius, this.position).length > 0;
	}

	async hide(): Promise<boolean> {
		this.#leaveDot();
		const dots = hidingDots(this.#radius, this.position);
		const dot = dots[Math.floor(random() * dots.length)];
		if (!dot) return false;
		this.#react("trick");
		this.#setHiding(true);
		await this.becomeDot(dot, 45, true);
		return this.#state === "tucked";
	}

	#untuck(found: boolean) {
		if (this.#state !== "tucked") return;
		this.#tuck = null;
		this.#state = "awake";
		this.#setHiding(false);
		const c = this.#creature;
		this.#readInk();
		c.wake.target = 1;
		c.glow.target = 0.4;
		this.#lastActivity = this.#now();
		if (found) {
			this.#feel("laugh", 2.2);
			this.#react("caught");
			this.#hooks.onFound?.();
			if (this.#options.motion.celebrations) {
				this.#habitat?.flash(0.6);
				this.#habitat?.sparkle(12);
			}
		} else this.#feel("happy", 1.6);
		const here = this.position;
		this.#relocate({ near: { x: here.x, y: here.y } });
		if (this.#move.kind === "fly") this.#move.grow = true;
		else c.size.target = 1;
	}

	#stepTuck(now: number) {
		const tuck = this.#tuck;
		if (!tuck || this.#state !== "tucked") return;
		if (now > tuck.until) {
			this.#untuck(false);
			return;
		}
		if (now - tuck.checkedAt > 0.5) {
			tuck.checkedAt = now;
			const dot = measureDot(tuck.dot);
			if (!dot) {
				this.#untuck(false);
				return;
			}
			tuck.dot = dot;
			this.#stayOn(dot);
		}
		if (now < tuck.hintAt) return;
		tuck.hints++;
		tuck.hintAt = now + 7;
		const c = this.#creature;
		const strength = Math.min(tuck.hints, 4);
		this.#habitat?.flash(0.7 + 0.1 * strength);
		if (!this.#reduced) {
			c.wake.kick(1.4 + 0.4 * strength);
			c.size.kick(c.size.target * (20 + 2 * strength));
			this.#habitat?.sparkle(2);
		}
		if (tuck.hints % 2 === 0) this.#react("peek");
	}

	#stayOn(dot: Home) {
		const move = this.#move;
		if (move.kind !== "rest" || move.spot !== "dot") return;
		move.x = dot.x + window.scrollX;
		move.y = dot.y + window.scrollY;
		this.#creature.size.target = dot.radius / this.#radius;
	}

	refreshStage() {
		const talking = this.#hooks.phase() !== "closed";
		if (this.#state === "tucked" && talking && !this.#tuck?.hide) this.#untuck(false);
		if (talking) {
			this.#rouse();
			if (this.#state === "asleep" || this.#state === "homing") this.#wakeUp();
			const starting = !this.#talkSpot;
			this.#talkSpot = true;
			const move = this.#move;
			if (!this.#inView(0.1) || (starting && this.#talksLow() && this.#state === "awake"))
				this.#relocate({ talk: true });
			else if (move.kind === "float") move.anchor = this.#floatPoint();
			else if (move.kind === "rest" && move.spot === "float") this.#relocate({ talk: true });
		} else if (this.#talkSpot) {
			this.#talkSpot = false;
			this.#nextIdleAt = this.#now() + 6;
		}
	}

	pageChanged() {
		if (this.#state === "tucked" && !this.#tuck?.hide) this.#untuck(false);
		if (this.#state !== "awake" || this.#reduced || this.#hiding) return;
		const move = this.#move;
		if (move.kind === "drag" || move.kind === "fling" || move.kind === "orbit") return;
		const seen = this.#drawn;
		if (!seen || seen.y < 0 || seen.y > window.innerHeight + this.#radius * 2) return;
		this.#ride(PAGE_SETTLE_S, seen);
	}

	observeSections() {
		if (this.#state === "tucked") this.#untuck(false);
		if (this.#observer) {
			this.#observer.disconnect();
			this.#section = undefined;
			for (const el of document.querySelectorAll(SECTION_SELECTOR)) this.#observer.observe(el);
		}
		this.#home = findHome();
		this.#readInk();
		const move = this.#move;
		if (move.kind === "rest" && move.element && !move.element.isConnected) this.#relocate({});
		if (this.#state === "asleep" && !this.#home) this.#wakeUp();
	}

	dispose() {
		this.#disposed = true;
		this.#press = undefined;
		clearTimeout(this.#longPress);
		clearTimeout(this.#wakeTimer);
		for (const id of this.#timers) clearTimeout(id);
		this.#timers.clear();
		if (this.#move.kind === "orbit") this.#move.resolve();
		if (this.#move.kind === "fly") this.#move.then?.();
		this.#putDown();
		cancelAnimationFrame(this.#raf);
		clearTimeout(this.#restTimer);
		this.#observer?.disconnect();
		this.#themeObserver?.disconnect();
		this.#bubbleObserver?.disconnect();
		for (const fn of this.#cleanup) fn();
		this.#renderer?.dispose();
		this.#habitat?.dispose();
		this.#showHomeGlyph(true);
	}

	#begin(awaken: boolean) {
		this.#begun = true;
		const c = this.#creature;
		const home = (this.#home = findHome());
		this.#readInk();
		if (awaken && home) {
			this.#startedHome = true;
			this.#state = "asleep";
			this.#placeAtHome(home);
			c.size.value = c.size.target = home.radius / this.#radius;
			c.wake.value = c.wake.target = 0;
			c.glow.value = c.glow.target = 0.1;
			this.#glyphPending = true;
			this.#settleBy = this.#now() + HOME_SETTLE_MAX_S;
			this.#el.root.dataset.start = "home";
			this.#wakeTimer = this.#later(() => {
				if (this.#state === "asleep") this.#wakeUp();
			}, 2500);
			return;
		}
		const spot = this.#bestPerch({}) ?? this.#floatPoint();
		c.x = spot.x + window.scrollX;
		c.y = spot.y + window.scrollY;
		if (spot.kind === "float") {
			this.#hover.x.snap(c.x);
			this.#hover.y.snap(c.y);
			this.#move = this.#floatMove();
			c.perched = 0;
		} else this.#land({ x: c.x, y: c.y }, spot.kind, spot.element);
		c.wake.value = this.#reduced ? 1 : 0;
		c.wake.target = 1;
		c.size.value = this.#reduced ? 1 : 0.3;
		c.size.target = 1;
		this.#state = "awake";
	}

	#placeAtHome(home: Home) {
		const c = this.#creature;
		c.x = home.x + window.scrollX;
		c.y = home.y + window.scrollY;
		this.#move = {
			kind: "rest",
			x: c.x,
			y: c.y,
			spot: "home",
			element: home.element,
			checkedAt: this.#now(),
		};
		c.perched = 0;
	}

	#wakeUp(): number {
		clearTimeout(this.#wakeTimer);
		if (this.#state === "tucked") {
			this.#untuck(false);
			return 0;
		}
		if (this.#state === "awake" || this.#state === "waking") return 0;
		const c = this.#creature;
		this.#state = "waking";
		this.#react("wake");
		const home = this.#home;
		const atHome = this.#move.kind === "rest" && this.#move.spot === "home";
		if (this.#reduced) {
			c.wake.value = c.wake.target = 1;
			c.size.value = c.size.target = 1;
			c.glow.target = 0.35;
			const spot = this.#bestPerch({}) ?? this.#floatPoint();
			this.#land(
				{ x: spot.x + window.scrollX, y: spot.y + window.scrollY },
				spot.kind,
				spot.element,
			);
			this.#state = "awake";
			return 0;
		}
		if (!atHome || !home || !this.#homeInView(home)) {
			c.wake.target = 1;
			c.size.target = 1;
			c.glow.target = 0.35;
			const spot = this.#bestPerch({}) ?? this.#floatPoint();
			const to = { x: spot.x + window.scrollX, y: spot.y + window.scrollY };
			if (!this.#inView(0)) {
				c.x = to.x;
				c.y = window.scrollY - this.#radius;
			}
			return this.#flyTo(to, spot.kind, spot.element, () => this.#awoke());
		}
		c.wake.target = 0.45;
		c.size.target = (home.radius / this.#radius) * 1.3;
		c.glow.target = 0.3;
		const hopOut = 650;
		this.#wakeTimer = this.#later(() => {
			c.wake.target = 1;
			c.glow.target = 0.4;
			c.squash.kick(-4);
			const from = { x: c.x - window.scrollX, y: c.y - window.scrollY };
			const spot =
				this.#bestPerch({ near: { x: from.x + 120, y: from.y + 60 } }) ?? this.#floatPoint();
			this.#flyTo(
				{ x: spot.x + window.scrollX, y: spot.y + window.scrollY },
				spot.kind,
				spot.element,
				() => this.#awoke(),
				70,
			);
			if (this.#move.kind === "fly") this.#move.grow = true;
			else c.size.target = 1;
		}, hopOut);
		const flight = planFlight({ x: 0, y: 0 }, { x: 260, y: 120 });
		return hopOut + (flight.windup + flight.duration) * 1000 + 120;
	}

	#awoke() {
		if (this.#state !== "waking") return;
		this.#state = "awake";
		this.#lastActivity = this.#now();
		this.#creature.lookAt(null);
		this.#feel("happy", 1.2);
		this.glint();
	}

	#goHome(then?: () => void) {
		const c = this.#creature;
		this.#state = "homing";
		c.setPose("sleepy", 0.8);
		this.#feel("happy", 0.8);
		const home = this.#homeAllowed ? (this.#home = findHome() ?? this.#home) : null;
		const curl = (atHome: boolean) => {
			if (this.#state !== "homing") return;
			c.wake.target = 0;
			c.thinking = false;
			c.lit.target = 0;
			c.glow.target = 0.1;
			c.size.target = atHome && home ? home.radius / this.#radius : 0.22;
			this.#state = "asleep";
			if (atHome) this.#showHomeGlyph(false);
			this.#later(
				() => {
					if (this.#state === "asleep") then?.();
				},
				atHome ? 650 : 450,
			);
		};
		if (!home || !this.#homeInView(home) || this.#reduced) {
			if (home && this.#reduced) this.#placeAtHome(home);
			curl(!!home && this.#reduced);
			return;
		}
		this.#flyTo(
			{ x: home.x + window.scrollX, y: home.y + window.scrollY },
			"home",
			home.element,
			() => curl(true),
			60,
		);
	}

	#roomFor(move: Move): number {
		if (move.kind === "float" && this.#cramped) return CRAMPED_SIZE;
		const passing = move.kind === "ride" || (move.kind === "fly" && move.launched);
		return passing && narrow() ? NARROW_RIDE : 1;
	}

	#homeInView(home: Home) {
		const b = stageBounds();
		return home.y > b.top + this.#radius && home.y < b.bottom && home.x > 0 && home.x < b.right;
	}

	#showHomeGlyph(show: boolean) {
		const root = document.documentElement;
		if (show) {
			if (this.#homeHidden) root.removeAttribute("data-wisp-out");
			this.#homeHidden = false;
			return;
		}
		if (!this.#home?.marked || this.#homeHidden) return;
		root.setAttribute("data-wisp-out", "");
		this.#homeHidden = true;
	}

	#bestPerch(options: { near?: Point; prefer?: "any" | "low"; talk?: boolean }): PerchSpot | null {
		if (this.#talksLow()) return null;
		const c = this.#creature;
		const spots = clearPerches(this.#radius, this.#el.root);
		const vh = window.innerHeight;
		const pool = options.talk ? spots.filter((s) => s.y > vh * 0.2 && s.y < vh * 0.85) : spots;
		return pickPerch(pool.length ? pool : spots, {
			from: { x: c.x - window.scrollX, y: c.y - window.scrollY },
			pointer: this.#pointer,
			recent: this.#recent.map((p) => ({ x: p.x - window.scrollX, y: p.y - window.scrollY })),
			viewportHeight: vh,
			random,
			...(options.near && { near: options.near }),
			...(options.prefer && { prefer: options.prefer }),
		});
	}

	#talksLow(): boolean {
		return narrow() && this.#hooks.phase() !== "closed";
	}

	#floatPoint(): PerchSpot {
		if (this.#talksLow()) {
			const b = stageBounds();
			this.#cramped = false;
			return { x: b.right - this.#radius * 1.85, y: b.bottom - this.#radius * 1.2, kind: "float" };
		}
		let { x, y, covers } = floatSpot(this.#radius, this.#el.root);
		this.#cramped = covers > 0;
		if (covers > 0 && this.#hooks.phase() === "closed")
			({ x, y, covers } = floatSpot(this.#radius * CRAMPED_SIZE, this.#el.root));
		if (covers > 0) {
			const from = { x: this.#creature.x - window.scrollX, y: this.#creature.y - window.scrollY };
			const nearest = clearPerches(this.#radius, this.#el.root, true)
				.filter((spot) => spot.kind === "line")
				.sort(
					(a, b) => Math.hypot(a.x - from.x, a.y - from.y) - Math.hypot(b.x - from.x, b.y - from.y),
				)[0];
			if (nearest) {
				this.#cramped = false;
				return nearest;
			}
		}
		return { x, y, kind: "float" };
	}

	#floatMove(): Move {
		return {
			kind: "float",
			anchor: this.#floatPoint(),
			since: this.#now(),
			scrollY: window.scrollY,
		};
	}

	#relocate(options: { near?: Point; prefer?: "any" | "low"; talk?: boolean }) {
		const roams = this.#options.motion.roam || options.talk || options.near;
		const spot = roams ? this.#bestPerch(options) : null;
		if (spot) {
			this.#flyTo(
				{ x: spot.x + window.scrollX, y: spot.y + window.scrollY },
				spot.kind,
				spot.element,
			);
			return;
		}
		this.#settle();
		if (this.#reduced) {
			const f = this.#floatPoint();
			this.#land({ x: f.x + window.scrollX, y: f.y + window.scrollY }, "float");
			return;
		}
		const c = this.#creature;
		this.#hover.x.snap(c.x);
		this.#hover.y.snap(c.y);
		this.#move = this.#floatMove();
		c.perched = 0;
	}

	#ride(settle: number, at = this.#drawn) {
		const c = this.#creature;
		const now = this.#now();
		const move = this.#move;
		if (move.kind === "ride") {
			move.settle = Math.max(move.settle, settle);
			move.quiet = now;
			return;
		}
		if (!at) return;
		this.#settle();
		const dx = at.x + window.scrollX - c.x;
		const dy = at.y + window.scrollY - c.y;
		if (dx || dy) {
			c.swarm.shift(dx, dy);
			c.x += dx;
			c.y += dy;
		}
		const R = this.#radius;
		const b = stageBounds();
		const x = rideColumn(R);
		const height = b.bottom - b.top;
		const anchor = {
			x,
			y: clamp(
				at.y,
				b.top + Math.max(R * 2.6, height * 0.3),
				b.bottom - Math.max(R, height * 0.18),
			),
		};
		this.#move = {
			kind: "ride",
			anchor,
			x: new Dyn(1.5, 0.72, 0.4, at.x),
			y: new Dyn(1.5, 0.72, 0.4, at.y),
			since: now,
			scrollX: window.scrollX,
			scrollY: window.scrollY,
			settle,
			quiet: now,
		};
		c.perched = 0;
		if (!this.#reduced) {
			c.squash.kick(4);
			c.splash(-Math.PI / 2, 0.4);
		}
		const far = Math.hypot(anchor.x - at.x, anchor.y - at.y);
		if (far > R * 3) this.#react("catchup", far / 900);
	}

	#endRide() {
		const here = this.position;
		this.#relocate({ near: { x: here.x, y: here.y }, talk: this.#hooks.phase() !== "closed" });
	}

	#shouldRide(now: number): boolean {
		if (this.#reduced || this.#hiding || !this.#attention.scrolling(now)) return false;
		const move = this.#move;
		if (move.kind === "float" && this.#talksLow()) return false;
		const passing = narrow() && move.kind === "float";
		if (!passing && Math.abs(this.#attention.scrollVelocity) < RIDE_SPEED) return false;
		if (move.kind === "rest")
			return move.spot !== "home" && move.spot !== "dot" && this.#inView(0.2);
		if (move.kind === "fly") {
			const landing = move.flight.to.y - window.scrollY;
			const vh = window.innerHeight;
			const lost = landing < -vh * 0.2 || landing > vh * 1.2;
			return !move.grow && (this.#inView(0.2) || lost);
		}
		return move.kind === "float";
	}

	#settle() {
		const move = this.#move;
		if (move.kind === "orbit") move.resolve();
		else if (move.kind === "fly") move.then?.();
	}

	#flyTo(
		to: Point,
		spot: PerchSpot["kind"],
		element?: Element,
		then?: () => void,
		apex?: number,
	): number {
		const c = this.#creature;
		this.#settle();
		if (this.#reduced) {
			this.#land(to, spot, element);
			then?.();
			return 0;
		}
		const flight = planFlight({ x: c.x, y: c.y }, to, apex);
		this.#move = { kind: "fly", flight, t: -flight.windup, launched: false, spot, element, then };
		c.lookAt({ x: to.x, y: to.y - this.#radius });
		this.#glanceUntil = this.#now() + flight.duration + flight.windup;
		return (flight.windup + flight.duration) * 1000;
	}

	#land(at: Point, spot: PerchSpot["kind"], element?: Element, impact = 0) {
		const c = this.#creature;
		const wasMoving = this.#move.kind !== "rest";
		c.x = at.x;
		c.y = at.y;
		c.vx = c.vy = 0;
		this.#move = { kind: "rest", x: at.x, y: at.y, spot, element, checkedAt: this.#now() };
		c.perched = spot === "float" ? 0 : 1;
		c.tilt.target = 0;
		if (!this.#reduced && wasMoving) {
			const hit = clamp(0.35 + impact / 900, 0.35, 1.25);
			c.squash.kick(-4.5 * Math.min(hit, 1.1) - 1);
			c.splash(-Math.PI / 2, hit);
		}
		if (spot !== "home") {
			this.#recent.unshift({ ...at });
			this.#recent.length = Math.min(this.#recent.length, 4);
		}
	}

	#hopInPlace(apex: number, onTop?: () => void) {
		const c = this.#creature;
		const move = this.#move;
		if (move.kind !== "rest") return;
		const here = { x: c.x, y: c.y };
		const flight = { ...planFlight(here, here, apex), duration: 0.32 + apex / 400 };
		const element = move.element;
		const spot = move.spot;
		this.#move = { kind: "fly", flight, t: -flight.windup, launched: false, spot, element };
		if (onTop) this.#later(onTop, (flight.windup + flight.duration * 0.4) * 1000);
	}

	#stepMove(now: number, dt: number) {
		const c = this.#creature;
		const m = this.#move;
		if (this.#carrying && m.kind !== "carry") this.#putDown();
		const px = c.x;
		const py = c.y;
		switch (m.kind) {
			case "fly": {
				m.t += dt;
				if (m.t < 0) {
					c.squash.target = 0.84;
					return;
				}
				if (!m.launched) {
					m.launched = true;
					c.squash.target = 1;
					c.squash.kick(5);
					c.splash(-Math.PI / 2, 0.45);
					c.perched = 0;
					if (m.grow) c.size.target = 1;
					if (m.flight.kind === "glide") {
						const far = Math.hypot(
							m.flight.to.x - m.flight.from.x,
							m.flight.to.y - m.flight.from.y,
						);
						this.#react("fly", far / 1800);
					}
				}
				const u = clamp(m.t / m.flight.duration, 0, 1);
				const p = flightAt(m.flight, u);
				c.x = p.x;
				c.y = p.y;
				c.vx = (c.x - px) / dt;
				c.vy = (c.y - py) / dt;
				c.tilt.target = clamp(c.vx / 2200, -0.35, 0.35);
				c.squash.target = 1 + clamp(Math.abs(c.vy) / 2400, 0, 0.14);
				if (u >= 1) {
					c.squash.target = 1;
					const then = m.then;
					const glide = m.flight.kind === "glide";
					const impact = glide ? 450 : Math.abs(c.vy);
					this.#land(m.flight.to, m.spot, m.element, impact);
					if (glide) this.#react("splash", impact / 1500);
					else if (m.flight.apex > 60) this.#react("land", impact / 2000);
					then?.();
				}
				return;
			}
			case "drag": {
				const p = this.#pointer;
				if (!p) return;
				c.x = this.#follow.x.step(dt, p.x + window.scrollX + m.grab.x);
				c.y = this.#follow.y.step(dt, p.y + window.scrollY + m.grab.y);
				c.vx = (c.x - px) / dt;
				c.vy = (c.y - py) / dt;
				c.tilt.target = clamp(-c.vx / 1600, -0.5, 0.5);
				c.squash.target = 1 + clamp(Math.hypot(c.vx, c.vy) / 3000, 0, 0.2);
				return;
			}
			case "fling": {
				const b = this.#bounds();
				const R = this.#radius;
				const { bounced, done } = stepFling(m.fling, dt, {
					left: window.scrollX + b.left + R,
					right: window.scrollX + b.right - R,
					top: window.scrollY + b.top + R * 2.4,
					bottom: window.scrollY + b.bottom,
				});
				c.x = m.fling.x;
				c.y = m.fling.y;
				c.vx = m.fling.vx;
				c.vy = m.fling.vy;
				c.tilt.target = clamp(c.vx / 1800, -0.6, 0.6);
				if (bounced) {
					const speed = Math.hypot(c.vx, c.vy);
					c.squash.kick(-7);
					c.wide.kick(8);
					c.splash(Math.atan2(c.vy, -c.vx), clamp(speed / 1400, 0.3, 1.2));
					this.#react("land", speed / 2000);
				}
				if (done) {
					this.#feel("laugh", 1.4);
					this.#relocate({ near: { x: c.x - window.scrollX, y: c.y - window.scrollY } });
				}
				return;
			}
			case "ride": {
				const sx = window.scrollX;
				const sy = window.scrollY;
				if (sx !== m.scrollX || sy !== m.scrollY) {
					c.swarm.shift(sx - m.scrollX, sy - m.scrollY);
					m.scrollX = sx;
					m.scrollY = sy;
				}
				const R = this.#radius;
				const v = this.#attention.scrollVelocity;
				const b = this.#bounds();
				const drag = clamp(-v * 0.03, -R * 2, R * 2);
				const bob = Math.sin(c.time * 2.1) * 3;
				const wasX = m.x.y;
				const wasY = m.y.y;
				const x = m.x.step(dt, m.anchor.x);
				const y = m.y.step(dt, clamp(m.anchor.y + drag + bob, b.top + R * 2.6, b.bottom - R));
				c.x = x + sx;
				c.y = y + sy;
				c.vx = (x - wasX) / dt;
				c.vy = (y - wasY) / dt;
				c.tilt.target = clamp(-v / 6000 + c.vx / 2500, -0.3, 0.3);
				c.squash.target = 1 + clamp(Math.abs(v) / 24000, 0, 0.08);
				if (this.#attention.scrolling(now)) m.quiet = now;
				else if (now - m.quiet > m.settle && now - m.since > m.settle) this.#endRide();
				return;
			}
			case "float": {
				const bob = this.#reduced ? 0 : Math.sin(c.time * 2.3) * 4;
				c.x = this.#hover.x.step(dt, window.scrollX + m.anchor.x);
				c.y = this.#hover.y.step(dt, window.scrollY + m.anchor.y + bob);
				c.vx = (c.x - px) / dt;
				c.vy = (c.y - py) / dt;
				c.tilt.target = clamp(c.vx / 2500, -0.25, 0.25);
				return;
			}
			case "carry": {
				const box = m.load.querySelector("[data-wisp-load]")?.getBoundingClientRect();
				if (!box) return;
				const reach = this.#radius * c.size.value;
				c.x = this.#follow.x.step(dt, box.x - box.width * 2.2 + window.scrollX);
				c.y = this.#follow.y.step(dt, box.y + box.height / 2 + reach + window.scrollY);
				c.vx = (c.x - px) / dt;
				c.vy = (c.y - py) / dt;
				c.tilt.target = clamp(c.vx / 2500, -0.3, 0.3);
				c.size.target = clamp((box.width * 1.4) / this.#radius, 0.3, 0.7);
				const layer = m.load.getAttribute("data-wisp-layer");
				if (layer !== m.layer) {
					m.layer = layer;
					c.squash.kick(3);
				}
				return;
			}
			case "orbit": {
				const t = (now - m.start) / m.duration;
				if (t >= 1) {
					const resolve = m.resolve;
					const near = {
						x: m.focus.x + m.focus.w / 2,
						y: m.focus.y + m.focus.h / 2,
					};
					this.#relocate({ near });
					resolve();
					return;
				}
				const a = m.a0 + m.dir * Math.PI * 2 * t;
				const ease = Math.min(1, t * 4);
				const tx = m.center.x + Math.cos(a) * m.rx;
				const ty = m.center.y + Math.sin(a) * m.ry;
				c.x = this.#follow.x.step(dt, px + (tx - px) * ease);
				c.y = this.#follow.y.step(dt, py + (ty - py) * ease);
				c.vx = (c.x - px) / dt;
				c.vy = (c.y - py) / dt;
				c.tilt.target = clamp(c.vx / 2000, -0.4, 0.4);
				c.lookAt(m.center);
				return;
			}
			case "rest": {
				c.vx = c.vy = 0;
				if (m.spot === "home") {
					const sleepy = this.#state === "asleep" || this.#state === "waking";
					const sx = window.scrollX;
					const sy = window.scrollY;
					const seen = this.#homeSeen;
					const stale =
						this.#glyphPending ||
						!seen ||
						seen.x !== sx ||
						seen.y !== sy ||
						now - seen.at > HOME_RECHECK_S;
					if (sleepy && stale) this.#homeSeen = { x: sx, y: sy, at: now };
					const home = sleepy ? (stale ? findHome() : this.#home) : null;
					if (home) {
						this.#home = home;
						c.x = home.x + sx;
						c.y = home.y + sy;
						if (this.#state === "asleep") {
							c.size.target = home.radius / this.#radius;
						}
					}
					return;
				}
				if (m.spot !== "dot" && now - m.checkedAt > 0.5 && m.element) {
					m.checkedAt = now;
					if (!m.element.isConnected) {
						this.#relocate({});
						return;
					}
					const spot = respot(m.element, m.spot, this.#radius, m.x - window.scrollX);
					if (spot) {
						m.x = spot.x + window.scrollX;
						m.y = spot.y + window.scrollY;
					}
				}
				c.x += (m.x - c.x) * (1 - Math.exp(-dt * 12));
				c.y += (m.y - c.y) * (1 - Math.exp(-dt * 12));
				return;
			}
		}
	}

	#inView(margin: number): boolean {
		const p = this.position;
		const vh = window.innerHeight;
		const vw = document.documentElement.clientWidth;
		const m = vh * margin;
		return p.y > -m && p.y < vh + m && p.x > 0 && p.x < vw;
	}

	#think(now: number, phase: WispPhase) {
		const c = this.#creature;
		const talking = phase !== "closed";
		const move = this.#move;
		if (this.#state === "waking" && move.kind === "fly" && this.#carries(now, talking)) {
			this.#awoke();
			return;
		}
		if (this.#state !== "awake") return;
		if (this.#carries(now, talking)) return;
		const pointer = this.#pointer;
		const here = this.position;

		const pull = this.#pointerPull(now, here);
		if (move.kind !== "drag" && move.kind !== "orbit" && phase !== "thinking") {
			const watching = this.#watching && now < this.#watching.until ? this.#watching : undefined;
			const fly = watching && c.swarm.views(this.#radius)[watching.index];
			if (fly && !talking && fly.light > 0.1) c.lookAt({ x: fly.x, y: fly.y });
			else if (now > this.#glanceUntil) c.lookAt(null);
			c.attend(
				pointer && { x: pointer.x + window.scrollX, y: pointer.y + window.scrollY },
				pull * (talking ? 0.6 : 1),
			);
		} else c.attend(null, 0);
		if (phase === "thinking" && now > this.#glanceUntil) {
			c.look = [this.#creature.dropSide * 0.55, 0.55];
		}

		const scrolling = this.#attention.scrolling(now);
		if (this.#shouldRide(now)) {
			this.#ride(RIDE_SETTLE_S);
			return;
		}
		const bounds = this.#bounds();
		if (move.kind === "rest" && move.spot !== "home") {
			const y = move.y - window.scrollY;
			const gone = y < bounds.top + this.#radius * 2 || y > bounds.bottom + 10;
			if (gone && (scrolling || talking || this.#options.motion.roam)) {
				this.#relocate({
					prefer: this.#attention.scrollVelocity > 0 ? "low" : "any",
					talk: talking,
				});
				return;
			}
		}
		if (move.kind === "rest" && move.spot === "home") {
			this.#relocate({});
			return;
		}
		if (this.#talksLow() && move.kind === "rest" && move.spot !== "dot" && move.spot !== "float") {
			this.#relocate({ talk: true });
			return;
		}
		if (this.#recheckAt && now > this.#recheckAt && !talking) {
			this.#recheckAt = 0;
			const settled = move.kind === "rest" ? move.spot !== "dot" : move.kind === "float";
			const box = footprint(
				here.x,
				here.y + this.#radius * c.size.value,
				this.#radius * c.size.value,
			);
			if (settled && coverage(box, this.#el.root, 1) > 0) {
				this.#relocate({});
				return;
			}
		}
		if (move.kind === "float" && !scrolling && now - move.since > 0.6) {
			const spot = this.#bestPerch({ near: { x: here.x, y: here.y }, talk: talking });
			if (spot && Math.hypot(spot.x - here.x, spot.y - here.y) < 700) {
				this.#flyTo(
					{ x: spot.x + window.scrollX, y: spot.y + window.scrollY },
					spot.kind,
					spot.element,
				);
				return;
			}
			move.since = now;
			if (Math.abs(window.scrollY - move.scrollY) > 40) {
				move.scrollY = window.scrollY;
				const box = footprint(move.anchor.x, move.anchor.y, this.#radius);
				if (this.#cramped || blocked(box, this.#el.root)) move.anchor = this.#floatPoint();
			}
		}
		if (move.kind !== "rest" && move.kind !== "float") return;

		if (pointer && !this.#reduced) {
			const dist = Math.hypot(pointer.x - here.x, pointer.y - here.y);
			const speed = Math.hypot(this.#pointerV.x, this.#pointerV.y);
			const lean =
				pull * smoothstep(this.#radius * 6, this.#radius * 1.5, dist) * smoothstep(900, 120, speed);
			c.tilt.target += lean * clamp((pointer.x - here.x) / (this.#radius * 4), -1, 1) * 0.22;
		}

		if (talking) return;
		this.#checkInterest(now);
		const idle = now - this.#lastActivity;
		const dozing = idle > DOZE_AFTER_S * (1 - this.#drowsy * 0.6);
		if (dozing && !this.#dozing) {
			this.#react("doze");
			if (!this.#reduced) c.echo.dream(now);
		}
		this.#dozing = dozing;
		if (this.#dozing || c.echo.active) return;
		const reading = this.#attention.reading(now);
		if (reading) {
			this.#nextIdleAt = Math.max(this.#nextIdleAt, now + 2);
			return;
		}
		if (now - this.#lastOfferCheck > 6 && idle > 2.2 && now - this.#mountedAt > 9) {
			this.#lastOfferCheck = now;
			if (this.#hooks.onOfferMoment?.(this.#section)) {
				this.#feel("curious", 4);
				this.glint();
				this.#nextIdleAt = now + 10;
				return;
			}
		}
		if (now < this.#nextIdleAt || this.#reduced || !this.#attention.spend()) return;
		const bias = ENERGY_BIAS[this.#options.motion.energy];
		this.#nextIdleAt = now + (6 + random() * 6) / bias;
		this.#idleAct(now);
	}

	#carries(now: number, talking: boolean): boolean {
		const move = this.#move;
		if (move.kind === "carry") {
			const { load } = move;
			if (!talking && load.hasAttribute("data-wisp-carry") && this.#loadInView(load)) return true;
			this.#relocate({ near: move.from, talk: talking });
			if (!talking) this.#feel("happy", 2);
			return true;
		}
		const landing =
			move.kind === "fly" && move.launched && (!move.then || this.#state === "waking");
		if (move.kind !== "rest" && move.kind !== "float" && !landing) return false;
		if (talking || this.#reduced || now - this.#carryCheckedAt < 0.2) return false;
		this.#carryCheckedAt = now;
		const load = document.querySelector("[data-wisp-carry]");
		const run = load?.getAttribute("data-wisp-carry") ?? "";
		if (!load || !this.#loadInView(load)) return false;
		if (this.#carried?.load === load && this.#carried.run === run) return false;
		const c = this.#creature;
		this.#carried = { load, run };
		this.#carrying = load;
		this.#follow.x.snap(c.x);
		this.#follow.y.snap(c.y);
		this.#move = { kind: "carry", load, from: this.position, layer: null };
		load.setAttribute("data-wisp-carrying", "");
		c.perched = 0;
		c.splash(-Math.PI / 2, 0.45);
		return true;
	}

	#loadInView(load: Element): boolean {
		const box = load.querySelector("[data-wisp-load]")?.getBoundingClientRect();
		return Boolean(box?.width && box.top > 0 && box.bottom < window.innerHeight);
	}

	#putDown() {
		this.#carrying?.removeAttribute("data-wisp-carrying");
		this.#carrying = undefined;
	}

	#idleAct(now: number) {
		const c = this.#creature;
		const { playful, roam } = this.#options.motion;
		const company = this.#options.appearance.fireflies;
		const late = this.#drowsy > 0.2 || now - this.#lastActivity > 30;
		const choices = (Object.entries(IDLE_ACTS) as [IdleAct, number][]).map(
			([name, weight]): [IdleAct, number] => {
				if (name === this.#lastIdle) return [name, 0];
				if (!playful && PLAYFUL_IDLE.has(name)) return [name, 0];
				if (!company && (name === "firefly" || name === "gulp")) return [name, 0];
				if (!roam && name === "move") return [name, 0];
				return [name, name === "yawn" && late ? weight + 2.5 : weight];
			},
		);
		let pick = random() * choices.reduce((sum, [, weight]) => sum + weight, 0);
		const act = choices.find(([, weight]) => (pick -= weight) <= 0)?.[0] ?? "glance";
		this.#lastIdle = act;
		const side = this.#side();
		switch (act) {
			case "glance": {
				const els = [...document.querySelectorAll("main h2, main h3, main [data-perch]")].filter(
					(el) => {
						const r = el.getBoundingClientRect();
						return r.bottom > 0 && r.top < window.innerHeight;
					},
				);
				const el = els[Math.floor(random() * els.length)];
				if (!el) return;
				const r = el.getBoundingClientRect();
				c.lookAt({ x: r.left + r.width / 2 + window.scrollX, y: r.top + window.scrollY });
				this.#glanceUntil = now + 1.4;
				return;
			}
			case "visitor":
				c.lookAt(null);
				this.#feel("happy", 1);
				return;
			case "flick":
				c.setPose(random() < 0.5 ? "happy" : "ask", 0.8);
				return;
			case "firefly":
				this.#chaseFirefly(false);
				return;
			case "gulp":
				this.#chaseFirefly(true);
				return;
			case "stretch":
				c.act("stretch");
				return;
			case "hum":
				c.act("hum");
				this.#react("hum");
				return;
			case "hop":
				this.#hopInPlace(22);
				return;
			case "blep":
				c.act("blep", side);
				this.#react("blep");
				return;
			case "wink":
				c.lookAt(null);
				c.act("wink", side);
				return;
			case "wiggle":
				c.act("wiggle", side);
				return;
			case "spin":
				c.act("spin", side);
				this.#react("spin");
				return;
			case "shake":
				c.act("shake");
				this.#react("shake");
				return;
			case "yawn":
				this.#feel("sleepy", 2.4);
				c.act("yawn", side);
				this.#react("yawn");
				return;
			case "sneeze":
				c.act("sneeze", side);
				return;
			case "hiccup": {
				const count = 2 + Math.floor(random() * 2);
				for (let i = 0; i < count; i++) {
					this.#later(
						() => {
							if (this.#state === "awake" && !this.#creature.acting) this.#creature.act("hiccup");
						},
						i * (650 + random() * 450),
					);
				}
				return;
			}
			case "move":
				this.#relocate({});
				return;
		}
	}

	#checkInterest(now: number) {
		const interest = this.#interest;
		if (!interest || interest.fired || now - interest.at < 0.6) return;
		if (now - this.#lastInterest < 15 || !interest.el.isConnected) return;
		interest.fired = true;
		this.#lastInterest = now;
		const r = interest.el.getBoundingClientRect();
		if (r.bottom < 0 || r.top > window.innerHeight) return;
		const exciting = interest.el.matches(EXCITING_SELECTOR);
		this.#feel(exciting ? "excited" : "curious", exciting ? 1.8 : 2.2);
		this.glint();
		this.#react(exciting ? "excited" : "linger");
		if (this.#reduced) return;
		this.#creature.lookAt({
			x: r.left + r.width / 2 + window.scrollX,
			y: r.top + Math.min(r.height / 2, 120) + window.scrollY,
		});
		this.#glanceUntil = now + 1.8;
		if (exciting) this.#hopInPlace(30);
	}

	#rouse() {
		const now = this.#now();
		const away = now - this.#lastActivity;
		this.#lastActivity = now;
		if (this.#dozing) {
			this.#dozing = false;
			if (this.#creature.echo.dreaming) this.#creature.echo.stop();
			this.#creature.blink(true);
			this.#react("wake");
		} else if (away > WELCOME_AFTER_S) this.#welcome();
	}

	#welcome() {
		const now = this.#now();
		if (now - this.#lastWelcome < 30 || this.#hooks.phase() !== "closed") return;
		if (this.#state !== "awake" || this.#move.kind !== "rest") return;
		this.#lastWelcome = now;
		this.#feel("happy", 2);
		this.glint();
		this.#react("welcome");
		if (!this.#reduced) this.#hopInPlace(36);
	}

	#feel(face: Face, seconds: number) {
		const now = this.#now();
		if (this.#reduced && !this.#engaged(now)) return;
		this.#transient = { face, until: now + seconds };
	}

	#engaged(now: number): boolean {
		if (this.#press || this.#hooks.phase() !== "closed") return true;
		return Boolean(this.#pointer && now - this.#pointer.at < 3);
	}

	#bindInputs() {
		const on = <K extends keyof WindowEventMap>(
			type: K,
			fn: (event: WindowEventMap[K]) => void,
			target: Window | Document = window,
		) => {
			target.addEventListener(type, fn as EventListener, { passive: true });
			this.#cleanup.push(() => target.removeEventListener(type, fn as EventListener));
		};
		on("pointermove", (e) => this.#onPointerMove(e));
		on("scroll", () => this.#onScroll());
		on("keydown", () => this.#onActivity());
		on("resize", () => this.#resize());
		on("pointerdown", (e) => this.#onPagePress(e));
		on("pointerover", (e) => this.#onInterest(e.target), document);
		on("focusin", (e) => this.#onInterest(e.target), document);
		document.addEventListener("visibilitychange", this.#onVisibility);
		this.#cleanup.push(() => document.removeEventListener("visibilitychange", this.#onVisibility));

		const button = this.#el.button;
		const down = (e: PointerEvent) => this.#onPress(e);
		const up = () => this.#onRelease();
		const enter = (e: Event) => {
			const was = this.#hovering;
			this.#hovering = true;
			this.#rouse();
			if (this.#state === "asleep" || this.#state === "tucked") return;
			if (
				!was &&
				e instanceof PointerEvent &&
				e.pointerType === "mouse" &&
				this.#move.kind !== "drag"
			) {
				if (!this.#reduced) this.#creature.squash.kick(-1.4);
				this.glint();
				this.#react("hover");
			}
		};
		const leave = () => {
			this.#hovering = false;
			this.#strokes.count = 0;
		};
		button.addEventListener("pointerdown", down);
		button.addEventListener("pointerup", up);
		button.addEventListener("pointercancel", up);
		button.addEventListener("pointerenter", enter);
		button.addEventListener("pointerleave", leave);
		button.addEventListener("focus", enter);
		button.addEventListener("blur", leave);
		this.#cleanup.push(() => {
			button.removeEventListener("pointerdown", down);
			button.removeEventListener("pointerup", up);
			button.removeEventListener("pointercancel", up);
			button.removeEventListener("pointerenter", enter);
			button.removeEventListener("pointerleave", leave);
			button.removeEventListener("focus", enter);
			button.removeEventListener("blur", leave);
		});

		const fitLayer = () => {
			const height = Math.max(document.body.offsetHeight, window.innerHeight);
			this.#el.root.style.height = `${height}px`;
		};
		fitLayer();
		if (typeof ResizeObserver !== "undefined") {
			const pageSize = new ResizeObserver(fitLayer);
			pageSize.observe(document.body);
			this.#cleanup.push(() => pageSize.disconnect());
		}

		const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
		const onMotion = () => {
			this.#reduced = motion.matches;
			if (this.#habitat) this.#habitat.reduced = this.#reduced;
		};
		this.#reduced = motion.matches;
		motion.addEventListener("change", onMotion);
		this.#cleanup.push(() => motion.removeEventListener("change", onMotion));

		this.#themeObserver = new MutationObserver(() => this.#readTheme());
		this.#themeObserver.observe(document.documentElement, {
			attributes: true,
			attributeFilter: ["data-theme-resolved", "data-accent", "class", "style"],
		});

		this.#observer = new IntersectionObserver(
			(entries) => {
				for (const entry of entries) {
					if (!entry.isIntersecting) continue;
					const id = (entry.target as HTMLElement).dataset.wispSection || entry.target.id;
					if (id !== this.#section) {
						this.#section = id;
						this.#glanceAtSection(entry.target);
					}
				}
			},
			{ rootMargin: "-45% 0px -45% 0px" },
		);
		for (const el of document.querySelectorAll(SECTION_SELECTOR)) this.#observer.observe(el);
	}

	#onVisibility = () => {
		if (document.hidden) {
			cancelAnimationFrame(this.#raf);
			clearTimeout(this.#restTimer);
			this.#restTimer = 0;
			this.#raf = 0;
			this.#hiddenAt = this.#now();
			this.#creature.echo.stop();
			this.#creature.echo.forgetVoice();
		} else if (!this.#raf && !this.#disposed) {
			this.#last = this.#now();
			this.#raf = requestAnimationFrame(this.#frame);
			if (this.#hiddenAt && this.#now() - this.#hiddenAt > WELCOME_AFTER_S) this.#welcome();
		}
	};

	#onActivity() {
		this.#rouse();
		this.#attention.feedPointer(this.#now());
	}

	#onScroll() {
		const now = this.#now();
		this.#creature.echo.clearStroke();
		this.#attention.feedScroll(window.scrollY, now);
		this.#rouse();
		if (this.#bubbleObstacles) this.#bubbleObstacles.scrolled = true;
		if (this.#state === "asleep" && now - this.#mountedAt > 1.2 && this.#move.kind === "rest") {
			if (this.#move.spot === "home" && this.#home) this.#wakeUp();
		}
	}

	#onPagePress(e: PointerEvent) {
		this.#pointerType = e.pointerType;
		this.#onActivity();
		const target = e.target as Node | null;
		if (!target || this.#owns(target)) return;
		this.#recheckAt = this.#now() + PAGE_CHANGE_S;
		if (this.#reduced || this.#hooks.phase() !== "closed" || this.#state !== "awake") return;
		this.#creature.lookAt({ x: e.clientX + window.scrollX, y: e.clientY + window.scrollY });
		this.#glanceUntil = this.#now() + 1.1;
	}

	#owns(node: Node): boolean {
		return this.#el.root.contains(node) || !!this.#bubble?.contains(node);
	}

	#onInterest(target: EventTarget | null) {
		const el = target instanceof Element ? target.closest(INTEREST_SELECTOR) : null;
		if (!el || this.#owns(el)) {
			this.#interest = undefined;
			return;
		}
		if (this.#interest?.el !== el) this.#interest = { el, at: this.#now(), fired: false };
	}

	#glanceAtSection(section: Element) {
		const now = this.#now();
		if (this.#reduced || this.#hooks.phase() !== "closed" || this.#state !== "awake") return;
		if (now - this.#lastSectionGlance < 6 || now - this.#mountedAt < 3) return;
		const heading = section.querySelector("h1, h2, h3");
		if (!heading) return;
		const r = heading.getBoundingClientRect();
		if (r.bottom < 0 || r.top > window.innerHeight || !r.width) return;
		this.#lastSectionGlance = now;
		this.#creature.lookAt({
			x: r.left + Math.min(r.width / 2, 160) + window.scrollX,
			y: r.top + r.height / 2 + window.scrollY,
		});
		this.#glanceUntil = now + 1.5;
	}

	#pointerPull(now: number, here: Point): number {
		const pointer = this.#pointer;
		if (!pointer || this.#pointerType !== "mouse") return 0;
		const R = this.#radius;
		const dist = Math.hypot(pointer.x - here.x, pointer.y - here.y);
		const still = Math.max(0, now - pointer.at - 1.2);
		return smoothstep(R * 18, R * 3, dist) * Math.exp(-still / 1.6);
	}

	#onPointerMove(e: PointerEvent) {
		const now = this.#now();
		const point = { x: e.clientX, y: e.clientY };
		if (this.#pointer) {
			const dt = Math.max(0.008, now - this.#pointer.at);
			const vx = (point.x - this.#pointer.x) / dt;
			const vy = (point.y - this.#pointer.y) / dt;
			this.#pointerV = {
				x: this.#pointerV.x + (vx - this.#pointerV.x) * 0.4,
				y: this.#pointerV.y + (vy - this.#pointerV.y) * 0.4,
			};
			if (this.#hovering && e.pointerType === "mouse")
				this.#trackStroke(point.x - this.#pointer.x, now);
		}
		this.#pointer = { ...point, at: now };
		this.#pointerType = e.pointerType;
		this.#onActivity();
		const press = this.#press;
		if (press && e.pointerId === press.id && this.#move.kind !== "drag") {
			const moved = Math.hypot(point.x - press.start.x, point.y - press.start.y);
			if (moved > 8 && !this.#reduced && this.#state === "awake") this.#startDrag(e);
		}
		if (this.#move.kind === "drag") {
			if (this.#canCopy()) this.#creature.echo.trace(point, now);
			this.#hooks.onCarry?.(point);
			return;
		}
		if (e.pointerType !== "mouse" || e.buttons !== 0 || this.#state !== "awake") return;
		const body = this.position;
		const dx = body.x - point.x;
		const dy = body.y - point.y;
		const distance = Math.hypot(dx, dy);
		if (
			this.#canCopy() &&
			distance < this.#radius * 6 &&
			distance > this.#radius * 1.1 &&
			e.target instanceof Element &&
			!e.target.closest("input, textarea, [contenteditable]")
		) {
			this.#creature.echo.trace(point, now);
		}
		const approachSpeed = (this.#pointerV.x * dx + this.#pointerV.y * dy) / Math.max(1, distance);
		if (distance < this.#radius * 4 && approachSpeed > 2400 && !this.#hovering && !this.#reduced) {
			this.react("surprised", 0.7);
			this.#react("startle");
			this.#creature.tilt.kick(Math.sign(dx) * 4);
		}
		if (
			this.#circle.feed(-dx, -dy, now) &&
			!this.#reduced &&
			this.#hooks.phase() === "closed" &&
			this.#move.kind === "rest"
		) {
			this.#feel("laugh", 1.6);
			this.#creature.setPose("ask", 1.2);
			this.#creature.tilt.kick(9);
			this.#react("dizzy");
		}
	}

	#canCopy() {
		return (
			!this.#reduced &&
			this.#options.motion.playful &&
			this.#state === "awake" &&
			this.#hooks.phase() === "closed" &&
			!this.#hiding
		);
	}

	#trackStroke(dx: number, now: number) {
		if (Math.abs(dx) < 2) return;
		const dir = Math.sign(dx);
		const strokes = this.#strokes;
		if (now - strokes.since > 1.4) {
			strokes.count = 0;
			strokes.since = now;
		}
		if (strokes.dir && dir !== strokes.dir) strokes.count++;
		strokes.dir = dir;
		if (strokes.count < 4) return;
		strokes.count = 0;
		strokes.since = now;
		const purring = now - this.#lastPet < PURR_WINDOW_S;
		this.#lastPet = now;
		this.#attention.engage(now);
		if (purring) {
			this.react("happy", 2.4);
			this.#react("purr");
			const at = this.position;
			this.#habitat?.ring(at.x, at.y, 0.55);
			this.#habitat?.flash(0.45);
		} else {
			this.react("laugh", 1.8);
			this.#react("pet");
		}
	}

	#onPress(e: PointerEvent) {
		if (e.button !== 0) return;
		if (this.#state === "tucked") {
			this.#suppressNextClick(true);
			this.#untuck(true);
			return;
		}
		const now = this.#now();
		this.#press = { start: { x: e.clientX, y: e.clientY }, at: now, id: e.pointerId };
		this.#pointer = { x: e.clientX, y: e.clientY, at: now };
		this.#attention.engage(now);
		if (!this.#reduced) this.#creature.squash.kick(-3);
		this.#rouse();
		clearTimeout(this.#longPress);
		this.#longPress = window.setTimeout(() => {
			if (!this.#press || this.#move.kind === "drag") return;
			this.#press = undefined;
			this.#suppressNextClick(true);
			this.#goodbye();
		}, 700);
		const done = () => {
			window.removeEventListener("pointerup", done);
			window.removeEventListener("pointercancel", done);
			if (this.#press) this.#onRelease();
		};
		window.addEventListener("pointerup", done);
		window.addEventListener("pointercancel", done);
	}

	#startDrag(e: PointerEvent) {
		clearTimeout(this.#longPress);
		const c = this.#creature;
		c.echo.clearStroke();
		const press = this.#press!;
		if (this.#move.kind === "orbit") this.#move.resolve();
		if (this.#move.kind === "fly") this.#move.then?.();
		this.#move = {
			kind: "drag",
			grab: {
				x: c.x - (press.start.x + window.scrollX),
				y: c.y - (press.start.y + window.scrollY),
			},
		};
		this.#follow.x.snap(c.x);
		this.#follow.y.snap(c.y);
		c.perched = 0;
		c.wide.kick(10);
		c.lookAt(null);
		this.#feel("surprised", 0.5);
		this.#react("grab");
		try {
			this.#el.button.setPointerCapture(e.pointerId);
		} catch {
			void 0;
		}
	}

	#onRelease() {
		if (this.#disposed) return;
		this.#press = undefined;
		clearTimeout(this.#longPress);
		if (this.#move.kind !== "drag") return;
		this.#suppressNextClick(false);
		this.#hooks.onCarry?.(null);
		const c = this.#creature;
		const vx = c.vx;
		const vy = c.vy;
		if (Math.hypot(vx, vy) > 380) {
			c.echo.clearStroke();
			this.#move = { kind: "fling", fling: startFling(c.x, c.y, vx, vy) };
			this.#feel("laugh", 1.2);
			this.#react("throw");
			return;
		}
		const at = { x: c.x - window.scrollX, y: c.y - window.scrollY };
		const pointer = this.#pointer;
		if (!c.echo.loop && pointer && this.#hooks.onDrop?.(pointer)) {
			c.echo.clearStroke();
			this.#feel("curious", 2.2);
			this.glint();
			this.#react("sniff");
		}
		const box = footprint(at.x, at.y, this.#radius);
		if (inside(box, stageBounds()) && !blocked(box, this.#el.root)) {
			this.#land({ x: c.x, y: c.y }, "float");
			c.perched = 0;
			return;
		}
		this.#relocate({ near: at });
	}

	#goodbye() {
		const talking = this.#hooks.phase() !== "closed";
		if (talking || this.#state !== "awake") {
			this.nod();
			this.#hooks.onLongPress?.();
			return;
		}
		this.#goHome(() => this.#hooks.onLongPress?.());
	}

	#readTheme() {
		const root = document.documentElement;
		const dark = root.dataset.themeResolved === "dark" ? 1 : 0;
		if (this.#colorsRead && dark !== this.#dark && this.#hooks.phase() === "closed") {
			this.#feel(dark ? "surprised" : "happy", 1.4);
			this.glint();
			this.#react("theme");
			if (dark) {
				this.#habitat?.flash(1.2);
				const at = this.position;
				this.#later(() => this.#habitat?.ring(at.x, at.y, 1.2), 450);
			} else this.#creature.blink(true);
		}
		this.#dark = dark;
		const chosen = this.#options.appearance.color;
		const id = chosen === "accent" ? root.dataset.accent : chosen;
		const option =
			accentOptions.find((entry) => entry.id === id) ??
			accentOptions.find((entry) => entry.id === "cobalt");
		if (option) {
			this.#accent = hexToRgb(dark ? option.darkColor : option.color);
			this.#palettes = palettesFor(this.#accent);
		}
		if (!this.#colorsRead) {
			this.#accentShown = [...this.#accent];
			this.#theme = dark ? 0 : 1;
			this.#glowA = [...this.#palettes.rest.a];
			this.#glowB = [...this.#palettes.rest.b];
			this.#colorsRead = true;
		}
		this.#readInk();
	}

	#readInk() {
		const home = this.#home;
		if (!home) return;
		const read = () => {
			if (!this.#disposed && home.element.isConnected) this.#ink = inkOf(home.element);
		};
		read();
		window.setTimeout(read, 400);
	}

	#resize() {
		const widened = window.innerWidth !== this.#width;
		this.#width = window.innerWidth;
		const small = window.innerWidth < 640;
		this.#radius = Math.round((small ? 21 : 24) * SIZE_SCALE[this.#options.appearance.size]);
		this.#creature.radius = this.#radius;
		this.#canvasSize = Math.round(this.#radius * CANVAS_RADII);
		this.#circle = new CircleTracker(this.#radius * 6);
		this.#dpr = Math.min(window.devicePixelRatio || 1, this.#lowPower ? 1.5 : 2);
		const { canvas } = this.#el;
		canvas.style.width = `${this.#canvasSize}px`;
		canvas.style.height = `${this.#canvasSize}px`;
		this.#renderer?.resize(this.#canvasSize, this.#dpr);
		this.#bubbleObstacles = undefined;
		this.#homeSeen = undefined;
		this.#stage = undefined;
		if (this.#state === "asleep" || this.#state === "waking") {
			this.#home = findHome();
			return;
		}
		if (!widened) return;
		if (this.#state === "tucked") {
			this.#untuck(false);
			return;
		}
		const move = this.#move;
		if (this.#begun && move.kind === "rest" && move.spot !== "home") {
			this.#relocate({});
		}
	}

	#now() {
		return performance.now() / 1000;
	}

	#frame = (ms: number) => {
		if (this.#disposed) return;
		const now = ms / 1000;
		const dt = clamp(now - this.#last, 1 / 240, 0.05);
		this.#last = now;
		const phase = this.#hooks.phase();
		if (phase !== "closed" && (this.#state === "asleep" || this.#state === "homing")) {
			this.#wakeUp();
		}
		this.#attention.step(dt, now);
		const settle = Math.exp(-dt * 8);
		if (this.#pointer && now - this.#pointer.at > 0.05) {
			this.#pointerV.x *= settle;
			this.#pointerV.y *= settle;
		}
		if (phase !== this.#phaseWas) this.#enterPhase(phase, this.#phaseWas);
		this.#noticeJump();
		this.#stepTuck(now);
		this.#creature.tilt.target = 0;
		this.#think(now, phase);
		this.#stepMove(now, dt);
		this.#express(now, dt, phase);
		this.#stepGather(now);
		this.#stepEcho(now, phase);
		const resting = this.#resting(now, phase);
		if (!resting) this.#restingSince = now;
		const pace = resting && now - this.#restingSince > STILL_AFTER_S ? STILL_DT : dt;
		this.#creature.step(pace, random, this.#reduced);
		this.#voiceCues();
		this.#draw(now, pace, phase);
		if (resting) {
			this.#restTimer = window.setTimeout(() => {
				this.#restTimer = 0;
				if (!this.#disposed && !document.hidden) this.#raf = requestAnimationFrame(this.#frame);
			}, REST_FRAME_MS);
		} else {
			this.#raf = requestAnimationFrame(this.#frame);
		}
	};

	#resting(now: number, phase: WispPhase): boolean {
		if (!this.#reduced || phase !== "closed" || this.#press) return false;
		if (this.#pointer && now - this.#pointer.at < 1) return false;
		if (this.#attention.scrolling(now)) return false;
		return this.#move.kind === "rest" || this.#move.kind === "float";
	}

	#stepEcho(now: number, phase: WispPhase) {
		const c = this.#creature;
		const echo = c.echo;
		if (this.#state !== "awake" || this.#hiding || !this.#options.motion.playful) {
			echo.clearStroke();
			if (echo.active) echo.stop();
			return;
		}
		if (phase === "hearing") echo.hear(c.level, now);
		const still = this.#move.kind === "rest" || this.#move.kind === "float";
		if (this.#canCopy() && still && !this.#press && echo.imitate(now)) {
			this.#feel("excited", 1.7);
			this.#nextIdleAt = now + 5;
			c.blink();
		}
		const tune = echo.step(now, phase === "closed" && still && !this.#reduced);
		if (tune) this.#react("hum", undefined, tune);
	}

	#gathering(now: number): boolean {
		if (this.#reduced || !this.#startedHome || this.#gathered) return false;
		if (!this.#shown) return !this.#drawnNoted;
		return now - this.#gatherFrom < GATHER_BREATH_S;
	}

	#noteDrawn() {
		if (this.#drawnNoted) return;
		this.#drawnNoted = true;
		this.#hooks.onDrawn?.();
	}

	#stepGather(now: number) {
		const c = this.#creature;
		if (this.#gathered) return;
		if (this.#state !== "asleep" && this.#state !== "waking") {
			this.#gathered = true;
			c.gather = 0;
			return;
		}
		if (this.#reduced || !this.#startedHome || !this.#shown) return;
		this.#gatherFrom ||= now;
		const ready = this.#hooks.voiceReady?.() ?? false;
		const load = this.#hooks.voiceLoad?.() ?? null;
		const t = clamp((now - this.#gatherFrom) / GATHER_ALONE_S, 0, 1);
		const alone = 0.5 * t * (2 - t);
		const goal = ready ? 1 : load === null ? alone : Math.max(alone, 0.3 + 0.65 * load);
		c.gather = Math.max(c.gather, goal);
		if (this.#state !== "asleep") return;
		const breath =
			0.5 - 0.5 * Math.cos((now - this.#gatherFrom) * ((Math.PI * 2) / GATHER_BREATH_S));
		c.glow.target = 0.1 + c.gather * (0.16 + 0.1 * breath);
		if (ready && !this.#gatherGlinted && c.gather > 0.95) {
			this.#gatherGlinted = true;
			this.glint();
			c.squash.kick(1.2);
		}
	}

	#noticeJump() {
		const y = window.scrollY;
		const was = this.#scrollSeen;
		this.#scrollSeen = y;
		if (was === undefined || Math.abs(y - was) < window.innerHeight * 0.6) return;
		if (this.#state !== "awake" || this.#reduced || this.#hiding) return;
		const move = this.#move;
		const free =
			(move.kind === "rest" && move.spot !== "home" && move.spot !== "dot") ||
			move.kind === "float" ||
			(move.kind === "fly" && !move.grow) ||
			move.kind === "ride";
		const seen = this.#drawn;
		if (!free || !seen || seen.y < 0 || seen.y > window.innerHeight + this.#radius * 2) return;
		this.#ride(PAGE_SETTLE_S, seen);
	}

	#enterPhase(phase: WispPhase, from: WispPhase) {
		this.#phaseWas = phase;
		if (phase === "hearing" || phase === "closed" || phase === "speaking") {
			this.#creature.echo.forgetVoice();
			this.#creature.echo.stop();
		}
		if (phase !== "closed") this.#creature.echo.clearStroke();
		this.#attention.engage(this.#now());
		if (this.#reduced) return;
		const c = this.#creature;
		switch (phase) {
			case "waking":
				c.setPose("ask", 1.2);
				c.squash.kick(2);
				return;
			case "listening":
				if (from === "hearing" || from === "speaking") return;
				c.tilt.kick(random() < 0.5 ? 1.4 : -1.4);
				c.squash.kick(-2);
				return;
			case "hearing":
				c.squash.kick(1.2);
				return;
			case "thinking":
				c.squash.kick(-1.6);
				return;
			case "speaking":
				c.squash.kick(-2.4);
				return;
			default:
				return;
		}
	}

	#express(now: number, dt: number, phase: WispPhase) {
		const c = this.#creature;
		const talking = phase !== "closed";
		let face: Face =
			this.#transient && now < this.#transient.until ? this.#transient.face : this.#hooks.mood();
		if (!talking && face === "neutral" && this.#hovering) face = "happy";
		if (!talking && face === "neutral" && this.#dozing) face = "sleepy";
		if (!talking && face === "neutral" && now - this.#lastActivity > 40) face = "bored";
		if (face === this.#face) this.#faceNext = face;
		else if (face !== this.#faceNext) {
			this.#faceNext = face;
			this.#faceNextAt = now;
		} else if (now - this.#faceNextAt > 0.25) {
			this.#face = face;
			this.#hooks.onFace?.(face);
		}
		const traits = FACES[this.#face];
		const asleep = this.#state === "asleep" || this.#state === "homing" || this.#state === "tucked";
		const out = this.#hooks.outputLevel();
		const input = this.#hooks.inputLevel();
		const micOn = this.#el.root.dataset.mic === "on";
		const listening = phase === "listening" || phase === "hearing";

		const speaking = phase === "speaking" || !!this.#hooks.voicing?.();
		c.smile.target = traits.smile * (1 - Math.min(1, c.mouth[0] * 1.5));
		c.wide.target = traits.wide + (this.#anticipating ? 0.25 : 0) + (listening ? 0.1 : 0);
		c.blush.target = traits.blush + (this.#hovering ? 0.35 : 0) + (listening ? 0.12 : 0);
		c.joy.target = traits.joy * (speaking ? 0.5 : 1);
		c.brow.target = traits.brow + (phase === "thinking" ? 0.2 : 0);
		c.star.target = traits.star + (this.#anticipating ? 0.3 : 0);
		c.cat.target = speaking ? 0 : traits.cat;
		c.oh.target = speaking ? 0 : traits.oh;
		c.company = this.#options.appearance.fireflies && !this.#reduced ? 1 : 0;
		c.phaseTarget = PHASE_GLOW[phase];
		const sleep = asleep ? 1 : this.#dozing ? 0.6 : 0;
		c.sleep = approach(c.sleep, sleep, sleep > c.sleep ? 0.8 : 3, dt);
		if (!asleep && this.#state !== "waking") {
			c.glow.target =
				traits.glow + (speaking ? out * 0.9 : 0) + (phase === "hearing" ? input * 0.5 : 0);
			c.lid = traits.lid;
			const move = this.#move;
			const leaving = move.kind === "fly" && move.grow && !move.launched;
			if (!leaving && move.kind !== "carry")
				c.size.target = listening ? 1.08 : phase === "closed" ? this.#roomFor(move) : 1;
		}
		c.bpm = traits.bpm + (phase === "hearing" ? 10 : 0) - this.#drowsy * 10;
		const pose =
			phase === "waking"
				? "ask"
				: listening
					? "listen"
					: phase === "thinking"
						? "think"
						: traits.pose;
		c.setRestingPose(pose);
		c.thinking = phase === "thinking";
		c.lit.target = micOn && !asleep ? 1 : 0;
		c.level = listening ? approach(c.level, input, input > c.level ? 25 : 6, dt) : 0;
		const here = this.position;
		c.dropSide = here.x > document.documentElement.clientWidth - this.#radius * 4 ? -1 : 1;
		const shape = speaking ? (this.#hooks.mouthShape?.() ?? CLOSED_MOUTH) : CLOSED_MOUTH;
		const open = this.#reduced ? shape.open * 0.6 : shape.open;
		c.mouthTarget = [
			open,
			clamp(shape.width + shape.hiss * 0.15, 0, 1),
			clamp((0.5 - shape.width) * 2, 0, 1) * (1 - shape.hiss),
		];
		c.hissTarget = shape.hiss;
		c.voice = approach(c.voice, speaking ? out : 0, speaking && out > c.voice ? 30 : 8, dt);
		const load = this.#hooks.voiceLoad?.() ?? null;
		const loading = this.#hooks.voiceComing?.() ?? false;
		const ready = this.#hooks.voiceReady?.() ?? false;
		const loadTarget = load === null ? (ready ? 1 : loading ? 0.12 : 0.04) : clamp(load, 0.04, 1);
		c.load = approach(c.load, loadTarget, loadTarget > c.load ? 3.4 : 5, dt);
		if (!this.#reduced && open - this.#mouthWas > 0.22 && open > 0.35) {
			c.squash.kick(0.9 + 0.6 * open);
			c.splash(-Math.PI / 2, 0.1 + 0.18 * open);
		}
		this.#mouthWas = open;
		if (listening && !this.#reduced) {
			c.tilt.target += (0.06 + 0.08 * c.level) * Math.sin(c.time * 0.9);
		}

		const tint = FACE_PALETTE[this.#face] ?? (this.#face as PaletteKey);
		let key: PaletteKey = tint;
		if (asleep) key = "sleepy";
		else if (phase === "waking") key = "curious";
		else if (phase === "listening" || phase === "hearing" || phase === "thinking") key = phase;
		else if (speaking) key = tint === "rest" ? "speaking" : tint;
		const palette = this.#palettes[key] ?? this.#palettes.rest;
		const k = 1 - Math.exp(-dt * 3);
		for (let i = 0; i < 3; i++) {
			this.#accentShown[i]! += (this.#accent[i]! - this.#accentShown[i]!) * k;
			this.#glowA[i]! += (palette.a[i]! - this.#glowA[i]!) * k;
			this.#glowB[i]! += (palette.b[i]! - this.#glowB[i]!) * k;
		}
		this.#theme += ((this.#dark ? 0 : 1) - this.#theme) * (1 - Math.exp(-dt / 0.25));
	}

	#draw(now: number, dt: number, phase: WispPhase) {
		const c = this.#creature;
		const { canvas, button, fallback, root } = this.#el;
		const placing = !!this.#bubble && !this.#hiding;
		const view = this.#readView(placing && this.#bubbleSize.w > 0 && this.#bubbleSize.h > 0);
		if (placing) this.#freshObstacles(now);
		const S = this.#canvasSize;
		const half = S / 2;
		const R = this.#radius * c.size.value;
		const ox = c.x;
		const oy = c.y - R;
		const fixed = this.#move.kind === "ride";
		if (fixed !== this.#fixed) {
			this.#fixed = fixed;
			root.toggleAttribute("data-ride", fixed);
			this.#bubble?.toggleAttribute("data-ride", fixed);
		}
		const fx = fixed ? view.sx : 0;
		const fy = fixed ? view.sy : 0;
		this.#drawn = { x: c.x - view.sx, y: c.y - view.sy };
		canvas.style.transform = `translate3d(${(ox - half - fx).toFixed(2)}px, ${(oy - half - fy).toFixed(2)}px, 0)`;
		const hit = Math.round(Math.max(44, R * 2 + 10));
		const cy = c.y - R;
		if (hit !== this.#hitShown) {
			this.#hitShown = hit;
			button.style.width = button.style.height = `${hit}px`;
		}
		const through = this.#state === "tucked" && !this.#tuck?.hide;
		if (through !== (button.style.pointerEvents === "none")) {
			button.style.pointerEvents = through ? "none" : "";
		}
		button.style.transform = `translate3d(${(c.x - hit / 2 - fx).toFixed(1)}px, ${(cy - hit / 2 - fy).toFixed(1)}px, 0)`;
		if (root.dataset.phase !== phase) root.dataset.phase = phase;
		if (root.dataset.state !== this.#state) root.dataset.state = this.#state;
		if (placing) this.#placeBubble(view);

		const pos = { x: c.x - view.sx, y: cy - view.sy };
		const speed = Math.hypot(c.vx, c.vy) || 1;
		if (this.#shown)
			this.#habitat?.frame({
				now,
				dt,
				x: pos.x,
				y: pos.y,
				vx: c.vx,
				vy: c.vy,
				radius: R,
				trail: { x: pos.x - (c.vx / speed) * R, y: pos.y - (c.vy / speed) * R },
				energy: clamp(c.glow.value, 0, 1),
				level: this.#hooks.outputLevel(),
				voice: c.level,
				sleep: this.#state === "asleep" || this.#state === "tucked" ? 1 : this.#dozing ? 0.6 : 0,
				beat: c.beat,
				napping: this.#dozing && this.#state === "awake",
				dark: this.#dark > 0.5,
				colorA: this.#glowA,
				colorB: this.#glowB,
				accent: this.#accentShown,
				pointer: this.#pointer && now - this.#pointer.at < 2 ? this.#pointer : null,
			});

		if (pos.y < -S || pos.y > view.h + S) {
			this.#noteDrawn();
			return;
		}
		if (this.#glyphPending && this.#homeSettling(now)) return;
		const uniforms = c.render(ox, oy, half, {
			theme: this.#theme,
			accent: this.#accentShown,
			ink: this.#ink,
			glowA: this.#glowA,
			glowB: this.#glowB,
		});
		if (this.#renderer?.failed) {
			this.#renderer.dispose();
			this.#renderer = undefined;
			root.dataset.renderer = "css";
		}
		if (this.#renderer && !this.#renderer.lost) {
			if (this.#renderer.render(uniforms)) this.#tookPlace();
			return;
		}
		if (!this.#shown && (!this.#glyphPending || uniforms.wake > 0.05)) this.#shown = true;
		this.#noteDrawn();
		const size = R * 2;
		fallback.style.width = fallback.style.height = `${size.toFixed(1)}px`;
		fallback.style.setProperty("--wisp-bud-a", uniforms.buds[0].toFixed(2));
		fallback.style.setProperty("--wisp-bud-b", uniforms.buds[1].toFixed(2));
		fallback.style.setProperty("--wisp-drawing", uniforms.trace[1].toFixed(2));
		if (uniforms.echo && uniforms.trace[1] > 0) {
			const points = [];
			const end = Math.floor((uniforms.echo.length / 2 - 1) * uniforms.trace[0]);
			for (let i = 0; i <= end; i++) {
				points.push(`${uniforms.echo[2 * i]! * 50},${-90 - uniforms.echo[2 * i + 1]! * 50}`);
			}
			fallback.querySelector("polyline")?.setAttribute("points", points.join(" "));
		}
		fallback.style.transform = `translate3d(${(c.x - R - fx).toFixed(1)}px, ${(cy - R - fy).toFixed(1)}px, 0) rotate(${c.tilt.value.toFixed(3)}rad)`;
		root.style.setProperty(
			"--wisp-a",
			`rgb(${this.#glowA.map((v) => Math.round(v * 255)).join(" ")})`,
		);
		root.style.setProperty("--wisp-open", (1 - Math.max(uniforms.blink, uniforms.lid)).toFixed(2));
		root.style.setProperty("--wisp-wake", uniforms.wake.toFixed(2));
		root.style.setProperty("--wisp-mouth", uniforms.mouth[0].toFixed(2));
		if (uniforms.wake > 0.05) {
			this.#glyphPending = false;
			this.#showHomeGlyph(false);
		} else this.#showHomeGlyph(true);
	}

	#tookPlace() {
		if (!this.#shown) {
			this.#shown = true;
			this.#noteDrawn();
		}
		if (!this.#glyphPending) return;
		this.#glyphPending = false;
		this.#showHomeGlyph(false);
	}

	#homeSettling(now: number): boolean {
		const glyph = this.#home?.marked ? this.#home.element : null;
		if (!glyph || now > this.#settleBy) return false;
		for (let el: Element | null = glyph; el && el !== document.body; el = el.parentElement) {
			for (const animation of el.getAnimations()) {
				if (animation.playState !== "running") continue;
				const end = animation.effect?.getComputedTiming().endTime;
				if (typeof end === "number" && Number.isFinite(end)) return true;
			}
		}
		return false;
	}

	#bounds(): Box {
		const now = this.#now();
		const stage = this.#stage;
		if (stage && now - stage.at < STAGE_RECHECK_S) return stage.box;
		const box = stageBounds();
		this.#stage = { at: now, box };
		return box;
	}

	#readView(visible = true): View {
		const w = document.documentElement.clientWidth;
		const h = window.innerHeight;
		const visual = visible ? window.visualViewport : null;
		let seen = { x: 0, y: 0, w, h };
		if (visual && visual.width > 0 && visual.height > 0) {
			const x = Math.min(Math.max(visual.offsetLeft, 0), w);
			const y = Math.min(Math.max(visual.offsetTop, 0), h);
			seen = { x, y, w: Math.min(visual.width, w - x), h: Math.min(visual.height, h - y) };
		}
		return { w, h, sx: window.scrollX, sy: window.scrollY, seen };
	}

	#freshObstacles(now: number): {
		at: number;
		list: Obstacle[];
		scrolled?: boolean;
		from?: Point;
	} {
		let obstacles = this.#bubbleObstacles;
		const here = this.position;
		const moved = obstacles?.from
			? Math.hypot(here.x - obstacles.from.x, here.y - obstacles.from.y)
			: 0;
		if (
			!obstacles ||
			now - obstacles.at > (obstacles.scrolled ? 0.12 : 0.6) ||
			(moved > 60 + this.#radius && now - obstacles.at > 0.12)
		) {
			obstacles = this.#bubbleObstacles = {
				at: now,
				list: this.#obstacles(),
				from: { x: here.x, y: here.y },
			};
		}
		return obstacles;
	}

	#moveBubble(bubble: HTMLElement, x: number, y: number) {
		const tx = Math.round(x * 10);
		const ty = Math.round(y * 10);
		const at = this.#bubbleAt;
		if (at && at.x === tx && at.y === ty) return;
		this.#bubbleAt = { x: tx, y: ty };
		bubble.style.transform = `translate3d(${tx / 10}px, ${ty / 10}px, 0)`;
	}

	#obstacles(): Obstacle[] {
		const vw = window.innerWidth;
		const vh = window.innerHeight;
		const out: Obstacle[] = [];
		const own = [this.#el.root, this.#bubble].filter(Boolean) as HTMLElement[];
		const here = this.position;
		const near = 120 + Math.max(this.#bubbleSize.w, this.#bubbleSize.h) + this.#radius * 2;
		const range = document.createRange();
		for (const el of document.querySelectorAll<HTMLElement>(OBSTACLE_SELECTOR)) {
			if (own.some((o) => o.contains(el))) continue;
			const r = el.getBoundingClientRect();
			if (r.width < 4 || r.height < 4 || r.bottom < 0 || r.top > vh || r.right < 0 || r.left > vw) {
				continue;
			}
			if (
				r.right < here.x - near ||
				r.left > here.x + near ||
				r.bottom < here.y - near ||
				r.top > here.y + near
			) {
				continue;
			}
			if (r.width * r.height > vw * vh * 0.7) continue;
			const tag = el.tagName;
			const weight =
				tag === "NAV" || tag === "HEADER"
					? OBSTACLE_WEIGHTS.chrome
					: tag === "H1"
						? OBSTACLE_WEIGHTS.headline
						: /^(A|BUTTON|INPUT|TEXTAREA|SELECT|LABEL)$/.test(tag) ||
							  el.getAttribute("role") === "button"
							? OBSTACLE_WEIGHTS.control
							: /^(IMG|VIDEO|CANVAS|FIGURE|TABLE)$/.test(tag)
								? OBSTACLE_WEIGHTS.media
								: /^H[23]$/.test(tag)
									? OBSTACLE_WEIGHTS.title
									: OBSTACLE_WEIGHTS.text;
			const lines = TEXT_TAGS.has(tag) && r.height > 36 ? lineBoxes(el, range) : null;
			if (lines?.length) for (const line of lines) out.push({ ...line, weight });
			else out.push({ x: r.left, y: r.top, w: r.width, h: r.height, weight });
			if (out.length > 320) break;
		}
		for (const el of document.querySelectorAll("[data-wisp-clear]")) {
			const r = el.getBoundingClientRect();
			if (r.width && r.bottom > 0 && r.top < vh)
				out.push({
					x: r.left,
					y: r.top,
					w: r.width,
					h: r.height,
					weight: OBSTACLE_WEIGHTS.headline,
				});
		}
		const dock = document.querySelector("[data-slot=nav-dock]")?.getBoundingClientRect();
		if (dock) out.push({ x: dock.left, y: dock.top, w: dock.width, h: dock.height, weight: 3 });
		return out;
	}

	#glideBubble(target: Point, side: BubbleSide, now: number): Point {
		const glide = this.#bubbleGlide;
		if (!glide || this.#reduced) {
			this.#bubbleGlide = {
				x: new Dyn(3.4, 0.92, 0, target.x),
				y: new Dyn(3.4, 0.92, 0, target.y),
				side,
				at: now,
			};
			this.#bubbleHop = undefined;
			this.#bubbleOpacity = 1;
			this.#shownSide = side;
			return target;
		}
		const dt = clamp(now - glide.at, 0, 0.05);
		glide.at = now;
		if (side !== glide.side) {
			const hop = this.#bubbleHop;
			if (!hop || hop.moved) {
				const shown = this.#bubbleOpacity;
				this.#bubbleHop = { at: now - (1 - shown) * BUBBLE_HOP_OUT_S, moved: false };
			}
		}
		glide.side = side;
		const hop = this.#bubbleHop;
		if (hop) {
			const t = now - hop.at;
			if (t < BUBBLE_HOP_OUT_S) {
				this.#bubbleOpacity = 1 - t / BUBBLE_HOP_OUT_S;
				return { x: glide.x.y, y: glide.y.y };
			}
			if (!hop.moved) {
				hop.moved = true;
				glide.x.snap(target.x);
				glide.y.snap(target.y);
				this.#shownSide = side;
				if (this.#trail) this.#trail.placed = false;
			}
			const k = clamp((t - BUBBLE_HOP_OUT_S) / BUBBLE_HOP_IN_S, 0, 1);
			this.#bubbleOpacity = k * k * (3 - 2 * k);
			if (k >= 1) this.#bubbleHop = undefined;
			return { x: glide.x.step(dt, target.x), y: glide.y.step(dt, target.y) };
		}
		this.#bubbleOpacity = 1;
		this.#shownSide = side;
		return { x: glide.x.step(dt, target.x), y: glide.y.step(dt, target.y) };
	}

	#fadeBubble(bubble: HTMLElement, opacity: number) {
		const value = opacity >= 0.995 ? "" : opacity.toFixed(2);
		if (bubble.style.opacity !== value) bubble.style.opacity = value;
	}

	#showTrail(on: boolean) {
		const trail = this.#trail;
		if (!trail || trail.on === on) return;
		trail.on = on;
		trail.placed = false;
		trail.el.toggleAttribute("data-on", on);
	}

	#placeTrail(wisp: Point, layer: Point, w: number, h: number, now: number, words = true) {
		const trail = this.#trail;
		if (!trail) return;
		const side = this.#shownSide || this.#bubbleSide || "right";
		const end =
			side === "left" || side === "right"
				? { x: side === "right" ? 0 : w, y: clamp(wisp.y, h * 0.3, h * 0.7) }
				: {
						x: clamp(wisp.x, Math.min(26, w / 2), Math.max(w - 26, w / 2)),
						y: side === "bottom" ? 0 : h,
					};
		const dx = end.x - wisp.x;
		const dy = end.y - wisp.y;
		const length = Math.hypot(dx, dy) || 1;
		const from = this.#radius * this.#creature.size.value * 1.1 + 3;
		const span = length - from - 3;
		const hidden =
			!words ||
			this.#hiding ||
			this.#state === "tucked" ||
			this.#state === "asleep" ||
			this.#bubbleSeen.k < 0.5;
		this.#showTrail(span > 12 && !hidden);
		if (!trail.on) return;
		const ux = dx / length;
		const uy = dy / length;
		const size = Math.min(1, span / 36);
		if (trail.fixed !== this.#fixed) {
			trail.fixed = this.#fixed;
			trail.placed = false;
		}
		const step = clamp(now - this.#trailAt, 0, 0.05);
		this.#trailAt = now;
		TRAIL.forEach((bead, i) => {
			const along = from + bead.t * Math.min(span, TRAIL_REACH);
			let x = wisp.x + ux * along;
			let y = wisp.y + uy * along;
			if (!this.#reduced) y += Math.sin(now * 2.2 + i * 1.9) * 0.8;
			const spring = trail.springs[i]!;
			if (!trail.placed || this.#reduced) {
				spring.x.snap(layer.x + x);
				spring.y.snap(layer.y + y);
			} else {
				const lagX = clamp(
					spring.x.step(step, layer.x + x) - layer.x - x,
					-TRAIL_LAG_MAX,
					TRAIL_LAG_MAX,
				);
				const lagY = clamp(
					spring.y.step(step, layer.y + y) - layer.y - y,
					-TRAIL_LAG_MAX,
					TRAIL_LAG_MAX,
				);
				x += lagX;
				y += lagY;
			}
			const voice = this.#reduced ? 0 : clamp(this.#creature.voice, 0, 1);
			trail.pulse[i]! += (voice - trail.pulse[i]!) * (1 - Math.exp(-step * (16 - i * 4.5)));
			const r = bead.r * (0.6 + 0.4 * size) * (1 + 0.3 * trail.pulse[i]!);
			const transform = `translate3d(${(x - 5).toFixed(1)}px, ${(y - 5).toFixed(1)}px, 0) scale(${(r / 5).toFixed(3)})`;
			if (trail.shown[i] !== transform) {
				trail.shown[i] = transform;
				trail.beads[i]!.style.transform = transform;
			}
		});
		trail.placed = true;
	}

	#placeBubble(view: View = this.#readView()) {
		const bubble = this.#bubble;
		if (!bubble) return;
		const { w, h } = this.#bubbleSize;
		const c = this.#creature;
		if (!w || !h) {
			const x = c.x - (this.#fixed ? view.sx : 0);
			const y = c.y - this.#radius * c.size.value - (this.#fixed ? view.sy : 0);
			this.#moveBubble(bubble, x, y);
			this.#bubbleGlide = undefined;
			this.#bubbleHop = undefined;
			this.#fadeBubble(bubble, 1);
			this.#showTrail(false);
			return;
		}
		const now = this.#now();
		const obstacles = this.#freshObstacles(now);
		const pos = { x: c.x - view.sx, y: c.y - this.#radius * c.size.value - view.sy };
		const from = this.#bubbleFrom;
		const stayed = !!from && Math.hypot(pos.x - from.x, pos.y - from.y) < this.#radius * 3;
		const grew = w * h > this.#bubbleArea * 1.5;
		const using = bubble.contains(document.activeElement);
		const hold = using || (stayed && !grew) || now - this.#bubbleSideAt < BUBBLE_HOLD_S;
		const seen = view.seen;
		const shifted = seen.x !== 0 || seen.y !== 0;
		const low = this.#talksLow() && this.#move.kind === "float";
		const placed = chooseBubbleSide({
			viewport: { w: seen.w, h: low ? this.#bounds().bottom - seen.y : seen.h },
			anchor: { x: pos.x - seen.x, y: pos.y - seen.y },
			body: this.#radius * this.#creature.size.value * 1.3,
			gap: BUBBLE_GAP,
			size: { w, h },
			obstacles: low
				? []
				: shifted
					? obstacles.list.map((o) => ({ ...o, x: o.x - seen.x, y: o.y - seen.y }))
					: obstacles.list,
			...(this.#bubbleSide && !low && { current: this.#bubbleSide, slide: this.#bubbleSlide }),
			hold,
		});
		const { side, slide } = placed;
		const rect = { ...placed.rect, x: placed.rect.x + seen.x, y: placed.rect.y + seen.y };
		if (side !== this.#bubbleSide || slide !== this.#bubbleSlide || !from) {
			this.#bubbleSideAt = now;
			this.#bubbleFrom = pos;
		}
		if (!hold) this.#bubbleArea = w * h;
		this.#bubbleSide = side;
		this.#bubbleSlide = slide;
		const offset = this.#glideBubble({ x: rect.x - pos.x, y: rect.y - pos.y }, side, now);
		const R = this.#radius * 2;
		const away =
			pos.x < seen.x - R ||
			pos.x > seen.x + seen.w + R ||
			pos.y < seen.y - R ||
			pos.y > seen.y + seen.h + R;
		const seenFade = this.#bubbleSeen;
		const fadeDt = clamp(now - seenFade.at, 0, 0.05);
		seenFade.at = now;
		seenFade.k += ((away ? 0 : 1) - seenFade.k) * (1 - Math.exp(-fadeDt * 14));
		if (this.#reduced) seenFade.k = away ? 0 : 1;

		const m = 6;
		const left = seen.x + m;
		const top = seen.y + m;
		const at = {
			x: clamp(pos.x + offset.x, left, Math.max(left, seen.x + seen.w - w - m)),
			y: clamp(pos.y + offset.y, top, Math.max(top, seen.y + seen.h - h - m)),
		};
		const x = at.x + (this.#fixed ? 0 : view.sx);
		const y = at.y + (this.#fixed ? 0 : view.sy);
		this.#moveBubble(bubble, x, y);
		this.#fadeBubble(bubble, this.#bubbleOpacity * (using ? 1 : seenFade.k));
		const shown = this.#shownSide || side;
		if (bubble.dataset.side !== shown) bubble.dataset.side = shown;
		const words = !!bubble.querySelector(
			":scope > .wisp-bubble:not(.wisp-presence__controls):not([data-leaving])",
		);
		this.#placeTrail({ x: pos.x - at.x, y: pos.y - at.y }, { x, y }, w, h, now, words);
		const look = {
			"--wisp-anchor-x": `${Math.round(pos.x - at.x)}px`,
			"--wisp-anchor-y": `${Math.round(pos.y - at.y)}px`,
			"--wisp-a": `rgb(${this.#glowA.map((v) => Math.round(v * 255)).join(" ")})`,
			"--wisp-b": `rgb(${this.#glowB.map((v) => Math.round(v * 255)).join(" ")})`,
		};
		for (const [name, value] of Object.entries(look)) {
			if (this.#bubbleLook[name] === value) continue;
			this.#bubbleLook[name] = value;
			bubble.style.setProperty(name, value);
		}
	}
}
