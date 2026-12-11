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
import type { LifeReaction } from "../../lib/wisp/sound-gate";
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
	floatSpot,
	inkOf,
	measureDot,
	respot,
	hidingDots,
	spotsBy,
	stageBounds,
	type Home,
} from "./stage";

/**
 * Wisp's life: the full stop at the end of the headline, alive.
 *
 * Wisp starts the visit asleep as the headline's full stop (`stage.ts` finds
 * it and measures the glyph, so the dot it draws is that full stop). It wakes
 * the way the page loads, as an awakening: a gloss sweeps across the ink dot,
 * it swells into glass, opens its eyes, and hops out of the line onto the
 * page. From then on it lives on the page's typography in document space: it
 * perches where full stops go (the end of a heading, the edge of a card),
 * rides the page as it scrolls, and hops ahead when the visitor scrolls on;
 * with nowhere to sit it hovers in the margin, or on a phone peeks in from
 * the window's edge. When the page races past (a fast scroll) or changes
 * under it (a new page), it lets go and rides the window instead: it stays
 * with the visitor, leaning into the stream and drifting to the margin, and
 * hops onto a perch near where it is once the page is still again.
 *
 * It is only ever that drop of glass with a face, and its body says what it
 * is doing, truthfully (`lib/wisp/creature.ts`): while the microphone is
 * open, light gathers inside its rim and swells with the visitor's voice;
 * listening, it tilts its head to them; two drops bud beside it while a reply
 * is coming (`…`); speaking, its mouth follows the real audio; startled it
 * stretches up tall (`!`), curious it cocks its head with one eye raised
 * (`?`). Each phase and mood glows in its own colours (`palette.ts`), and its
 * light falls on the page (`habitat.ts`).
 *
 * It keeps still while the visitor reads (`Attention`): it earns an idle act
 * every forty seconds at most, and blinking, breathing, the ripple of its
 * surface and its fireflies are all it does otherwise. Its idle acts come
 * from a repertoire (a glance, a stretch, humming, a blep, a wink, a twirl,
 * chasing a firefly and swallowing it, a sneeze, hiccups, a yawn when it's
 * late), never the same one twice running. It plays when played with: it follows the pointer with its
 * eyes, leans into a resting cursor, giggles when stroked, gets dizzy when
 * circled, can be picked up and set down somewhere (or thrown, and it
 * bounces off the window's edges), and says goodbye by curling back into its
 * full stop (held).
 *
 * One `requestAnimationFrame` loop writes three transforms (canvas, hit
 * button, captions) and the shader's uniforms; nothing goes through React.
 * Reduced motion: no hops, flicker or bounce; Wisp appears where it goes.
 */

export interface LifeElements {
	/** Wisp's layer: spans the document, so Wisp scrolls with what it sits on. */
	root: HTMLElement;
	canvas: HTMLCanvasElement;
	/** The tap target: a real button, moved with the body. */
	button: HTMLElement;
	/** A CSS body for when WebGL is unavailable or lost. */
	fallback: HTMLElement;
}

export interface LifeHooks {
	phase: () => WispPhase;
	mood: () => WispMood;
	outputLevel: () => number;
	inputLevel: () => number;
	/** The mouth for what Wisp is saying (`mouth.ts`). */
	mouthShape?: () => MouthShape;
	/** 0–1 while its on-device voice downloads, null otherwise. */
	voiceLoad?: () => number | null;
	/** Saying a line outside a conversation (the spoken welcome). */
	voicing?: () => boolean;
	/** Its own voice has loaded and can speak at once. */
	voiceReady?: () => boolean;
	/** Its voice is still on its way: worth gathering a little longer for. */
	voiceComing?: () => boolean;
	/** Wisp was drawn for the first time (the headline's dot, if it slept there, has stepped aside). */
	onDrawn?: () => void;
	/** A calm moment to offer something. Return true if an offer was shown. */
	onOfferMoment?: (section: string | undefined) => boolean;
	/** A reaction the body just made; the session voices it with a matching sound. */
	onReact?: (reaction: LifeReaction, detail?: { pan?: number; strength?: number }) => void;
	/** Press and hold on Wisp: goodbye. */
	onLongPress?: () => void;
	/** Found in hide and seek (a tap on the dot it was hiding in). */
	onFound?: () => void;
	/** Hide and seek started (on its way to hide) or ended (found, timed out, called off). */
	onHiding?: (hiding: boolean) => void;
	/** The face changed and held for a moment (a new expression, not a flicker). */
	onFace?: (face: Face) => void;
	/** Wisp is being carried over this point (viewport), or was just let go (null). */
	onCarry?: (point: Point | null) => void;
	/** Set down gently here (viewport). True if whatever is there took it. */
	onDrop?: (point: Point) => boolean;
}

/**
 * Small acts Wisp can be asked for (the welcome, the director): a greeting
 * wiggle, a hop, turning round, its tongue out, a yawn, a stretch, a giggle,
 * a nod, a shy dip, a sparkle, a curious peek at the visitor, a little bow,
 * a wink, a hum, a sneeze, shaking itself off, catching a firefly.
 */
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

/** Look and temperament from the CMS (`wisp.appearance`, `wisp.motion`). */
export type LifeOptions = Pick<WispClientSettings, "appearance" | "motion">;

export type Face = CreatureFace;

const DEFAULT_LIFE_OPTIONS: LifeOptions = {
	appearance: { color: "accent", size: "medium", light: true, fireflies: true },
	motion: { energy: "lively", roam: true, celebrations: true, playful: true, haptics: true },
};

const SIZE_SCALE = { small: 0.84, medium: 1, large: 1.16 } as const;
/** Scales how often it does things, not who it is. */
const ENERGY_BIAS = { calm: 0.6, lively: 1, bouncy: 1.4 } as const;
/** The canvas is this many body radii across, centred on the body: room for the drops and the halo. */
const CANVAS_RADII = 5.4;
/** Gathering before it first wakes: how long its light takes to half gather on its own, and one breath. */
const GATHER_ALONE_S = 3.2;
/** The welcome lets it gather at least this long, and waits at most this long for its voice (s). */
const GATHER_MIN_S = 2.2;
const GATHER_MAX_S = 3;
const GATHER_BREATH_S = 1.6;
/** A second pet within this many seconds turns giggles into a purr. */
const PURR_WINDOW_S = 4;
/** A click this soon after the pointer lifts belongs to the gesture that just ended. */
const CLICK_GRACE_S = 0.5;
/** Seconds away (tab hidden or no activity) before a return gets a happy hello. */
const WELCOME_AFTER_S = 30;
/** Nobody has played for this long: Wisp dozes where it sits. */
const DOZE_AFTER_S = 75;
/** After the caption bubble changes side, it stays there at least this long while it fits. */
const BUBBLE_HOLD_S = 1;
/** Clear space between Wisp's body and its words, where the trail of little drops runs (px). */
const BUBBLE_GAP = 26;
/**
 * Changing side, the words sink into Wisp and well up on the new side (s):
 * gliding round, even to the next side, would pass over its face.
 */
const BUBBLE_HOP_OUT_S = 0.12;
const BUBBLE_HOP_IN_S = 0.24;
/**
 * The trail of drops from Wisp to its words, like a thought bubble's: where
 * along the way each sits, its size (px radius, smallest by Wisp), and how
 * stiffly it keeps its place as Wisp moves (Hz: the far ones lag, like
 * droplets shaken off).
 */
const TRAIL = [
	{ t: 0.16, r: 2.4, hz: 6.5 },
	{ t: 0.5, r: 3.5, hz: 5 },
	{ t: 0.84, r: 4.8, hz: 3.9 },
] as const;
/** The furthest (px) a drop trails from its place. */
const TRAIL_LAG_MAX = 14;
/** The furthest the drops spread from Wisp towards its words (px). */
const TRAIL_REACH = 72;
/** Asleep in the headline, its full stop is measured again at least this often (s). */
const HOME_RECHECK_S = 0.25;
/** Where Wisp may stand (the window less the dock) is measured again at least this often (s). */
const STAGE_RECHECK_S = 0.25;
/** The longest the first draw waits for the headline's words to finish rising in (s). */
const HOME_SETTLE_MAX_S = 3;
/** Scrolling faster than this (px/s), Wisp lets go of its perch and rides the window. */
const RIDE_SPEED = 1300;
/** A ride ends this long after the page is still again (s); a new page gets longer to settle. */
const RIDE_SETTLE_S = 0.32;
const PAGE_SETTLE_S = 0.7;
/** Things it does by itself (`#idleAct`), and how often each comes up. */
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
/** Idle acts that need the CMS's "playful" switch. */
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
/** Things worth a look when the pointer rests on them: the email, the projects. */
const INTEREST_SELECTOR =
	'a[href^="mailto:"], [data-wisp-target="contact-email"], [data-wisp-target^="project:"]';
const EXCITING_SELECTOR = 'a[href^="mailto:"], [data-wisp-target="contact-email"]';
const SECTION_SELECTOR = "main section[id], main [data-wisp-section]";
/** Obstacles measured line by line (`lineBoxes`). */
const TEXT_TAGS = new Set(["H1", "H2", "H3", "H4", "P", "LI", "BLOCKQUOTE"]);

/**
 * The boxes of an element's lines of text, viewport px: its text's own
 * fragments, joined per line. Empty when it has no text of its own (an
 * image's wrapper), so the caller keeps the element's box.
 */
function lineBoxes(el: Element, range: Range): Rect[] {
	range.selectNodeContents(el);
	const lines: Rect[] = [];
	for (const r of range.getClientRects()) {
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
		// Too many to keep: the caller falls back to the whole box.
		if (lines.length > 40) return [];
	}
	return lines;
}

const OBSTACLE_SELECTOR =
	"h1,h2,h3,h4,p,li,blockquote,pre,figure,img,video,canvas,table,button,a,input,textarea,select,label,[role=button],nav,header";
/** Each phase's own glow round the body (`uPhase`): listening, hearing, thinking, speaking. */
const PHASE_GLOW: Readonly<Record<WispPhase, PhaseWeights>> = {
	closed: [0, 0, 0, 0],
	idle: [0, 0, 0, 0],
	waking: [0.6, 0, 0, 0],
	listening: [1, 0, 0, 0],
	hearing: [0.7, 1, 0, 0],
	thinking: [0, 0, 1, 0],
	speaking: [0, 0, 0, 1],
};
/** Faces without a palette of their own borrow one. */
const FACE_PALETTE: Partial<Record<Face, PaletteKey>> = {
	neutral: "rest",
	bored: "sleepy",
	excited: "happy",
};

/** `tucked`: shrunk into a full stop on the page (the email's, or hiding in a game). */
type LifeState = "asleep" | "waking" | "awake" | "homing" | "tucked";

/** The viewport's size and scroll offsets (px), read together once a frame. */
interface View {
	w: number;
	h: number;
	sx: number;
	sy: number;
	/**
	 * The part of the window the visitor can see, in window px: the visual
	 * viewport, which a phone's keyboard or a pinch zoom makes smaller than the
	 * window while the layout viewport stays the same size.
	 */
	seen: { x: number; y: number; w: number; h: number };
}

interface Perched {
	kind: "rest";
	/** Feet, document px. */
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
			/** Grow to full size on take-off (hopping out of the headline). */
			grow?: boolean;
	  }
	| { kind: "drag"; grab: Point }
	| { kind: "fling"; fling: Fling }
	| {
			/**
			 * Riding the window (viewport px): the page races past under it, or a
			 * new page is coming in, so it keeps its place in view instead of
			 * being carried off with its perch.
			 */
			kind: "ride";
			anchor: Point;
			x: Dyn;
			y: Dyn;
			since: number;
			/** The page's scroll last frame: its company moves with the window, not the page. */
			scrollX: number;
			scrollY: number;
			/** How long the page must be still before it perches again (s), and since when it is. */
			settle: number;
			quiet: number;
	  }
	| {
			kind: "float";
			/** Viewport px at the feet. */
			anchor: Point;
			since: number;
			/** Page scroll when the anchor was chosen. */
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
	  };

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
	/**
	 * While tucked into a dot: which one (measured again as the words move),
	 * hiding in a game (found with a tap), until when, and the next twinkle.
	 */
	#tuck: {
		dot: Home;
		hide: boolean;
		until: number;
		hintAt: number;
		hints: number;
		checkedAt: number;
	} | null = null;
	/** Hide and seek is on: from setting off to hide until found or called off. */
	#hiding = false;
	/** The page's full stop hides on the first frame Wisp draws in its place, not before. */
	#glyphPending = false;
	/** Shown at least once (`hooks.onDrawn`). */
	#shown = false;
	/** `hooks.onDrawn` has been called: drawn, or ready while out of sight. */
	#drawnNoted = false;
	/** Until when the first draw waits for the headline's words to finish rising in (`#homeSettling`). */
	#settleBy = 0;
	/** The scroll offsets and time the home glyph was last measured at (`#stepMove`). */
	#homeSeen: { x: number; y: number; at: number } | undefined;
	/** Last width seen by `#resize`: phones resize when their toolbars come and go. */
	#width = 0;
	#move: Move = { kind: "rest", x: 0, y: 0, spot: "float", checkedAt: 0 };
	#home: Home | null = null;
	#homeAllowed = false;
	#startedHome = false;
	/** When it was first drawn asleep in the headline: its fireflies start gathering (`#stepGather`). */
	#gatherFrom = 0;
	/** Done gathering: awake once, or the voice arrived and it glinted. */
	#gathered = false;
	#gatherGlinted = false;
	#homeHidden = false;
	#recent: Point[] = [];
	#radius = 24;
	#canvasSize = 168;
	#dpr = 1;
	#reduced = false;
	#lowPower = false;
	#disposed = false;
	#begun = false;
	#raf = 0;
	#last = 0;
	#cleanup: (() => void)[] = [];
	/** Timeouts that die with Wisp (`#later`). */
	#timers = new Set<number>();
	/** Where its feet were last drawn (viewport px): what the visitor saw. */
	#drawn: Point | undefined;
	/** The page's scroll last frame, to notice a jump (a new page, an anchor). */
	#scrollSeen: number | undefined;
	/** Drawn in viewport space (riding the window) rather than on the page. */
	#fixed = false;

	// Colour.
	#dark = 0;
	#theme = 1;
	#accent: Rgb = hexToRgb("#4c9aff");
	#accentShown: Rgb = [...this.#accent];
	#palettes: Record<PaletteKey, Palette> = palettesFor(this.#accent);
	#glowA: Rgb = [0.5, 0.6, 1];
	#glowB: Rgb = [0.6, 0.5, 1];
	#ink: Rgb = [0.1, 0.1, 0.12];
	#colorsRead = false;

	// The visitor.
	#pointer: (Point & { at: number }) | null = null;
	#pointerV: Point = { x: 0, y: 0 };
	#pointerType = "";
	#hovering = false;
	#press: { start: Point; at: number; id: number } | undefined;
	#longPress = 0;
	#suppressClick = false;
	/** The suppressed click must come this soon (`#now()` seconds); Infinity while still pressed. */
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

	// Behaviour.
	#face: Face = "neutral";
	#faceNext: Face = "neutral";
	#faceNextAt = 0;
	#transient: { face: Face; until: number } | undefined;
	#drowsy = 0;
	#nextIdleAt = 0;
	#lastIdle: IdleAct | undefined;
	/** A firefly it is watching go round (an index into its swarm), until when. */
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

	// Captions.
	#bubble: HTMLElement | undefined;
	#bubbleObserver: ResizeObserver | undefined;
	#bubbleSize = { w: 0, h: 0 };
	#bubbleSide: BubbleSide | "" = "";
	#bubbleSlide = 0;
	#bubbleSideAt = 0;
	/** Where Wisp was (viewport px) when the bubble last changed spot; unset for a fresh caption. */
	#bubbleFrom: Point | undefined;
	/** The bubble's area (px²) when its spot was last weighed. */
	#bubbleArea = 0;
	/** The custom properties last written on the bubble (`#placeBubble`). */
	#bubbleLook: Record<string, string> = {};
	#bubbleObstacles: { at: number; list: Obstacle[]; scrolled?: boolean; from?: Point } | undefined;
	/** `stageBounds()` as last measured (`#bounds`). */
	#stage: { at: number; box: Box } | undefined;
	/** Where the presence layer was last put, in tenths of a pixel (`#moveBubble`). */
	#bubbleAt: { x: number; y: number } | undefined;
	/** The words' offset from Wisp (viewport px), gliding to each new spot. */
	#bubbleGlide: { x: Dyn; y: Dyn; side: BubbleSide; at: number } | undefined;
	/** Changing side: sinking in (then welling up there), since when. */
	#bubbleHop: { at: number; moved: boolean } | undefined;
	/** The side the bubble is on as seen: during a hop, the old one until it swaps. */
	#shownSide: BubbleSide | "" = "";
	#bubbleOpacity = 1;
	/** 0–1: the words fade while Wisp is out of sight, and back as it returns. */
	#bubbleSeen = { k: 1, at: 0 };
	#trailAt = 0;
	/** The trail of little drops between Wisp and its words. */
	#trail:
		| {
				el: HTMLElement;
				beads: HTMLElement[];
				springs: { x: Dyn; y: Dyn }[];
				/** Each drop's share of Wisp's voice, arriving later the further out it is. */
				pulse: number[];
				shown: string[];
				on: boolean;
				fixed: boolean;
				placed: boolean;
		  }
		| undefined;
	/** The hit area's last size, px. */
	#hitShown = 0;

	constructor(
		elements: LifeElements,
		hooks: LifeHooks,
		options: LifeOptions = DEFAULT_LIFE_OPTIONS,
		/**
		 * Wisp lives in the headline's full stop (CMS `appearance.home`): it
		 * begins the visit asleep there and wakes up, and goes back there to say
		 * goodbye. Off, it appears on the page and curls up where it is.
		 */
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
			// `__wisp.act("listening", 0.6)` plays a phase (and a voice level) without a conversation.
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

	// ── Public: what the session, director and tricks ask of the body ───────

	/** The visit began with Wisp asleep as the headline's full stop (it was the dot all along). */
	get startedHome() {
		return this.#startedHome;
	}

	/** Side of Wisp's canvas, px. */
	get size() {
		return this.#canvasSize;
	}

	/** Centre of Wisp's body in viewport pixels. */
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

	/** The visitor's last touch was a finger or pen (so a buzz can be felt). */
	get touch() {
		return this.#pointerType === "touch" || this.#pointerType === "pen";
	}

	/**
	 * Do a small act now, if the body is free (awake, not flying, carried or
	 * hiding). Returns whether it started. Reduced motion keeps only the face.
	 */
	perform(act: LifeAct): boolean {
		if (this.#state !== "awake" || this.#move.kind !== "rest" || this.#hiding) return false;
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
				// The "choo" is voiced when it comes (`#voiceCues`).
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

	/** A trick: a happy flip with a giggle (the visitor typed Wisp's name). */
	twirl() {
		this.#rouse();
		this.#feel("laugh", 2);
		this.glint();
		this.#react("trick");
		if (this.#reduced) return;
		const c = this.#creature;
		// Up, and round it goes at the top of the hop.
		this.#hopInPlace(54, () => {
			c.act("spin", this.#side());
			c.setPose("happy", 0.8);
		});
	}

	/** Which way to turn for an act: towards the visitor's pointer, or either way. */
	#side(): number {
		const pointer = this.#pointer;
		if (pointer && this.#now() - pointer.at < 4) return pointer.x < this.position.x ? -1 : 1;
		return random() < 0.5 ? -1 : 1;
	}

	/** Voices a reaction, from where Wisp is across the window, as hard as it happened. */
	#react(reaction: LifeReaction, strength?: number) {
		const width = document.documentElement.clientWidth || 1;
		const pan = clamp((this.position.x / width) * 2 - 1, -1, 1);
		this.#hooks.onReact?.(
			reaction,
			strength === undefined ? { pan } : { pan, strength: clamp(strength, 0, 1) },
		);
	}

	/** Sounds the body cued this frame: a sneeze's "choo", a hiccup, a swallow. */
	#voiceCues() {
		for (const cue of this.#creature.drainCues()) this.#react(cue);
	}

	/** A timeout that dies with Wisp. */
	#later(fn: () => void, ms: number): number {
		const id = window.setTimeout(() => {
			this.#timers.delete(id);
			if (!this.#disposed) fn();
		}, ms);
		this.#timers.add(id);
		return id;
	}

	/**
	 * Watch one of its fireflies go round for a moment; or (`eat`) catch one
	 * and swallow it. False when there are none about.
	 */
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

	/**
	 * The visit's opening: asleep, Wisp wakes up and hops out of the
	 * headline; awake and free, it does a little "look at me" hop. Returns
	 * the milliseconds until it lands (0 when it only greets: reduced motion,
	 * or `force` while busy), or null while it is busy and should be asked
	 * again shortly.
	 */
	debut(force = false): number | null {
		if (this.#reduced) {
			if (this.#state !== "awake") this.#wakeUp();
			this.greet();
			return 0;
		}
		if (this.#state === "asleep") {
			// Still gathering itself (its voice on the way): a moment more.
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

	/** The pointer is resting on Wisp and its ears are about to open (look-to-talk). */
	anticipate(on: boolean) {
		this.#anticipating = on;
		if (on) this.#feel("curious", 1.2);
	}

	/** Look at something on the page with interest (a selection, a dropped-on card). */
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
				// Emptied: the next words start from where they belong, not mid-glide.
				if (!this.#bubbleSize.w || !this.#bubbleSize.h) {
					this.#bubbleGlide = undefined;
					return;
				}
				if (empty) {
					this.#bubbleSideAt = 0;
					this.#bubbleFrom = undefined;
				}
				// Wisp is tucked away: its words wait for it to come back.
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

	/**
	 * True once after a drag, a hold or a find, so the click that ends that
	 * gesture does not open a conversation. Only that click: if it lands
	 * elsewhere (Wisp moved away under the finger), the next tap still counts.
	 */
	consumeClickSuppression(): boolean {
		const value = this.#suppressClick && this.#now() <= this.#suppressUntil;
		this.#suppressClick = false;
		return value;
	}

	/** Swallow the click that ends this gesture; `pressed` while the pointer is still down. */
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

	/**
	 * Enter or Space on Wisp while it hides: found, as a tap on the dot would
	 * be. True if that is what happened.
	 */
	seek(): boolean {
		if (this.#state !== "tucked" || !this.#tuck?.hide) return false;
		this.#untuck(true);
		return true;
	}

	/** Hide and seek is called off (the visitor started talking): come out, or don't go in. */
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

	/** Out of a page's full stop before doing anything else with its body. */
	#leaveDot() {
		if (this.#state === "tucked") this.#untuck(false);
	}

	/** A brief reaction over the current mood. */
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

	/** A little "hello!" hop. */
	greet() {
		this.#leaveDot();
		this.#rouse();
		this.react("happy", 2.2);
		this.#react("greet");
		if (this.#reduced) return;
		this.#hopInPlace(40);
	}

	/** "Mm-hm": a small nod while the visitor pauses, to show Wisp is following. */
	nod() {
		if (this.#reduced) return;
		const c = this.#creature;
		c.squash.kick(2.2);
		c.tilt.kick(random() < 0.5 ? 1.2 : -1.2);
	}

	/**
	 * Body language for a line Wisp starts to say: a question cocks its head
	 * with one eye raised (`?`), an exclamation stretches it up tall (`!`),
	 * good news gives a happy bounce.
	 */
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

	/**
	 * Wisp stopped mid-sentence for the visitor: a startled little lean back.
	 * If it was nothing (`resumed`), a sheepish dip before carrying on.
	 */
	yieldTo(resumed: boolean) {
		if (resumed) {
			this.#feel("shy", 1);
			if (!this.#reduced) this.#creature.tilt.kick(1);
			return;
		}
		this.#feel("surprised", 0.9);
		if (!this.#reduced) this.#creature.startle(0.4);
	}

	/** The visitor's local hour: late at night Wisp dozes sooner and moves less. */
	setDrowsiness(level: number) {
		this.#drowsy = clamp(level, 0, 0.6);
	}

	/** A happy hop and a burst of light, for celebrations and tricks. */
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

	/**
	 * Fly a loop round something on screen, eyes on it, then perch beside it.
	 * Resolves when the loop is done (at once under reduced motion).
	 */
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

	/** Look at something Wisp is pointing to (after an action). */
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

	/**
	 * Hop to a spot by something on the page (`perch` actions): where its full
	 * stop would go when it ends in text, else its top edge, as long as sitting
	 * there covers nothing; otherwise the clearest perch near it. Resolves on
	 * landing.
	 */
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

	/**
	 * Become a full stop on the page: hop to `dot`, shrink into it and take
	 * its ink, so the page reads just as before with Wisp in its punctuation.
	 * It pops back out after `seconds`; `hide` (the game) waits to be found
	 * with a tap instead, now and then giving itself away with a twinkle.
	 * Resolves once it is the dot (or at once if it was interrupted).
	 */
	becomeDot(dot: Home, seconds: number, hide = false): Promise<void> {
		this.#rouse();
		this.#leaveDot();
		const c = this.#creature;
		const to = { x: dot.x + window.scrollX, y: dot.y + window.scrollY };
		return new Promise((resolve) => {
			const tuck = () => {
				resolve();
				const there = this.#move.kind === "rest" && this.#move.spot === "dot";
				// The words may have moved while it flew: the dot where it is now, if still there.
				const spot = there ? measureDot(dot) : null;
				// Grabbed or sent elsewhere on the way, the dot went, or the game was called off.
				if (!spot || (hide && !this.#hiding)) {
					if (hide) this.#setHiding(false);
					// Landed on the text as glass: don't stay sitting on the words.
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

	/** Whether there is a full stop on screen to hide in (hide and seek). */
	canHide(): boolean {
		return hidingDots(this.#radius, this.position).length > 0;
	}

	/**
	 * Hide and seek: tuck into one of the full stops on screen and wait to be
	 * found. Resolves false when there is nowhere to hide.
	 */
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

	/** Out of the dot it was tucked into: found (a little celebration), or done hiding. */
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
		// Out of the dot and up to full size as it hops away.
		if (this.#move.kind === "fly") this.#move.grow = true;
		else c.size.target = 1;
	}

	/**
	 * Tucked: stay on the dot as the words under it move, and pop out when
	 * the time is up or the dot has gone. Hiding, it twinkles now and then:
	 * the dot swells for a moment, its light blooms and a spark or two rise
	 * (with a peekaboo chirp every other time).
	 */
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

	/** Keep the rest it is tucked in on `dot`, at the dot's size. */
	#stayOn(dot: Home) {
		const move = this.#move;
		if (move.kind !== "rest" || move.spot !== "dot") return;
		move.x = dot.x + window.scrollX;
		move.y = dot.y + window.scrollY;
		this.#creature.size.target = dot.radius / this.#radius;
	}

	/** A conversation opened or closed: make sure Wisp is in view with room to talk, or roam again. */
	refreshStage() {
		const talking = this.#hooks.phase() !== "closed";
		if (this.#state === "tucked" && talking && !this.#tuck?.hide) this.#untuck(false);
		if (talking) {
			this.#rouse();
			if (this.#state === "asleep" || this.#state === "homing") this.#wakeUp();
			this.#talkSpot = true;
			const move = this.#move;
			if (!this.#inView(0.1)) this.#relocate({ talk: true });
			// Peeking from the window's edge is for idling: talking, it comes fully into view.
			else if (move.kind === "float") move.anchor = this.#floatPoint();
			else if (move.kind === "rest" && move.spot === "float") this.#relocate({ talk: true });
		} else if (this.#talkSpot) {
			this.#talkSpot = false;
			this.#nextIdleAt = this.#now() + 6;
		}
	}

	/**
	 * A new page is coming in under Wisp (client-side navigation): it keeps its
	 * place in the window while the page changes, and perches on the new page
	 * once it settles.
	 */
	pageChanged() {
		if (this.#state === "tucked" && !this.#tuck?.hide) this.#untuck(false);
		if (this.#state !== "awake" || this.#reduced || this.#hiding) return;
		const move = this.#move;
		if (move.kind === "drag" || move.kind === "fling" || move.kind === "orbit") return;
		const seen = this.#drawn;
		if (!seen || seen.y < 0 || seen.y > window.innerHeight + this.#radius * 2) return;
		this.#ride(PAGE_SETTLE_S, seen);
	}

	/** Re-scan sections after client-side navigation, and check Wisp's perch is still there. */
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
		cancelAnimationFrame(this.#raf);
		this.#observer?.disconnect();
		this.#themeObserver?.disconnect();
		this.#bubbleObserver?.disconnect();
		for (const fn of this.#cleanup) fn();
		this.#renderer?.dispose();
		this.#habitat?.dispose();
		this.#showHomeGlyph(true);
	}

	// ── Waking, sleeping, home ──────────────────────────────────────────────

	#begin(awaken: boolean) {
		this.#begun = true;
		const c = this.#creature;
		const home = (this.#home = findHome());
		this.#readInk();
		if (awaken && home) {
			// Asleep as the full stop: the canvas draws the glyph's dot, in its place.
			this.#startedHome = true;
			this.#state = "asleep";
			this.#placeAtHome(home);
			c.size.value = c.size.target = home.radius / this.#radius;
			c.wake.value = c.wake.target = 0;
			c.glow.value = c.glow.target = 0.1;
			// The page's glyph steps aside on the frame Wisp first draws there, not before,
			// and Wisp shows at once (no fade in), so the full stop never dims at the handover.
			this.#glyphPending = true;
			this.#settleBy = this.#now() + HOME_SETTLE_MAX_S;
			this.#el.root.dataset.start = "home";
			// If nothing (an intro, a tap, a scroll) wakes it first, it wakes on its own.
			this.#wakeTimer = this.#later(() => {
				if (this.#state === "asleep") this.#wakeUp();
			}, 7000);
			return;
		}
		// No headline to sleep in: appear where there is room, already waking.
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

	/**
	 * Wake up: a gloss sweeps across the ink dot, it swells into glass, opens
	 * its eyes, and hops out of the line onto the page. Returns ms until it lands.
	 */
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
			c.wake.target = 1;
			c.size.target = 1;
			c.glow.target = 0.35;
			// It appears where it is going, and never stays in the headline at full size.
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
			// Woken away from home (or home is off screen): come in from the top of the window.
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
		// At home and in view: the awakening.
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
			// It grows to full size as it leaves the line, so the glass never covers the last letter.
			if (this.#move.kind === "fly") this.#move.grow = true;
			else c.size.target = 1;
		}, hopOut);
		const flight = planFlight({ x: 0, y: 0 }, { x: 260, y: 120 });
		return hopOut + (flight.windup + flight.duration) * 1000 + 120;
	}

	#awoke() {
		// A wake flight replaced before it landed still calls this (see `#settle`):
		// sent home meanwhile, it stays homing.
		if (this.#state !== "waking") return;
		this.#state = "awake";
		this.#lastActivity = this.#now();
		this.#creature.lookAt(null);
		this.#feel("happy", 1.2);
		this.glint();
	}

	/** Back to the headline to be its full stop again (goodbye). Calls `then` once curled up. */
	#goHome(then?: () => void) {
		const c = this.#creature;
		this.#state = "homing";
		c.setPose("sleepy", 0.8);
		this.#feel("happy", 0.8);
		const home = this.#homeAllowed ? (this.#home = findHome() ?? this.#home) : null;
		const curl = (atHome: boolean) => {
			// Woken on the way home (the flight's callback still runs, see `#settle`): no curling up.
			if (this.#state !== "homing") return;
			c.wake.target = 0;
			c.thinking = false;
			c.lit.target = 0;
			c.glow.target = 0.1;
			c.size.target = atHome && home ? home.radius / this.#radius : 0.22;
			this.#state = "asleep";
			if (atHome) this.#showHomeGlyph(false);
			// Woken again before then: the goodbye is off.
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

	#homeInView(home: Home) {
		const b = stageBounds();
		return home.y > b.top + this.#radius && home.y < b.bottom && home.x > 0 && home.x < b.right;
	}

	/** The marked headline glyph hides while Wisp is out (Wisp is that full stop). */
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

	// ── Moving about ────────────────────────────────────────────────────────

	/** A clear perch in view (viewport px), or null. */
	#bestPerch(options: { near?: Point; prefer?: "any" | "low"; talk?: boolean }): PerchSpot | null {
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

	/** Somewhere to hover; mid-conversation it stays whole in view (no peeking from the edge). */
	#floatPoint(): PerchSpot {
		const talking = this.#hooks.phase() !== "closed";
		const { x, y } = floatSpot(this.#radius, this.#el.root, !talking);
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

	/** Somewhere else to be: a perch in view, or hovering in the margin. */
	#relocate(options: { near?: Point; prefer?: "any" | "low"; talk?: boolean }) {
		// Told to stay put (the CMS's "lives on the page" off): it hovers in the margin instead.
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

	/** The current move is replaced before it finished: let whoever waits on it carry on. */
	/**
	 * Let go of the perch and ride the window (see `Move`): it keeps its place
	 * in view (`at`, viewport px at the feet; where it was last drawn by
	 * default), drifting out to the margin, and perches again once the page has
	 * been still for `settle` seconds.
	 */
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
		// Where the visitor saw it, on the page as it is now: after a jump (a new page, an
		// anchor) that is far from where it was, and its fireflies come along.
		const dx = at.x + window.scrollX - c.x;
		const dy = at.y + window.scrollY - c.y;
		if (dx || dy) {
			c.swarm.shift(dx, dy);
			c.x += dx;
			c.y += dy;
		}
		const R = this.#radius;
		const b = stageBounds();
		const margin = floatSpot(R, this.#el.root, false);
		// Clear of the window's edges and the dock: a third of the way down at the highest.
		const height = b.bottom - b.top;
		const anchor = {
			x: margin.x,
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
		// Lifting off its perch: a push from below, and the light inside swings.
		if (!this.#reduced) {
			c.squash.kick(4);
			c.splash(-Math.PI / 2, 0.4);
		}
		// It was being carried out of view: it darts back.
		const far = Math.hypot(anchor.x - at.x, anchor.y - at.y);
		if (far > R * 3) this.#react("catchup", far / 900);
	}

	/** The page is still again: hop onto a perch near here, or hover in the margin. */
	#endRide() {
		const here = this.position;
		this.#relocate({ near: { x: here.x, y: here.y }, talk: this.#hooks.phase() !== "closed" });
	}

	/** Whether the page is racing past fast enough to let go of the perch and ride the window. */
	#shouldRide(now: number): boolean {
		if (this.#reduced || this.#hiding || !this.#attention.scrolling(now)) return false;
		if (Math.abs(this.#attention.scrollVelocity) < RIDE_SPEED) return false;
		const move = this.#move;
		if (move.kind === "rest")
			return move.spot !== "home" && move.spot !== "dot" && this.#inView(0.2);
		if (move.kind === "fly") {
			// In view, or heading somewhere the window has already left: it comes along.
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

	/** Hop (or glide) to a page point; returns ms until landing. */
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

	/** Sets down at `at`; `impact` (px/s) is how fast it came down: the drop splashes with it. */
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

	/** A hop straight up and down where it stands. */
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
					// A long way to go: off it sets, with a whoosh.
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
					// A glide eases in to land; a hop comes down hard.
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
					// The side it hit rings: the wall it struck is opposite its flight.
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
				// Its fireflies ride the window with it, not the page.
				if (sx !== m.scrollX || sy !== m.scrollY) {
					c.swarm.shift(sx - m.scrollX, sy - m.scrollY);
					m.scrollX = sx;
					m.scrollY = sy;
				}
				const R = this.#radius;
				const v = this.#attention.scrollVelocity;
				const b = this.#bounds();
				// The page streams past under it: it is dragged a little way along, leaning into it.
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
					// The headline moves with its own scroll effects: stay on the glyph. Its text
					// is measured again only once the page scrolled, or now and then for a
					// reflow, since measuring text makes the browser lay the page out mid-frame.
					const sleepy = this.#state === "asleep" || this.#state === "waking";
					const sx = window.scrollX;
					const sy = window.scrollY;
					const seen = this.#homeSeen;
					// Every frame until Wisp first takes the glyph's place, while its word may still be rising.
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
				// Layout shifts under a perch (images loading, a font swap): follow the perch.
				// A dot is followed while tucked in it (`#stepTuck`).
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

	// ── Deciding what to do ─────────────────────────────────────────────────

	#think(now: number, phase: WispPhase) {
		const c = this.#creature;
		const talking = phase !== "closed";
		const move = this.#move;
		if (this.#state !== "awake") return;
		const pointer = this.#pointer;
		const here = this.position;

		// Gaze: a firefly it is watching, or the visitor; and over that, the pointer, as much as it
		// pulls its attention (near, and lately moved), so its eyes drift to it and back, never snap.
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

		// Keep up with the visitor as they scroll on: racing past, it rides the window.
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
		// Awake, it never stays in the headline's full stop: that is where it sleeps.
		if (move.kind === "rest" && move.spot === "home") {
			this.#relocate({});
			return;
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
			// The page scrolled on under it: hover somewhere that covers less, if there is somewhere.
			if (Math.abs(window.scrollY - move.scrollY) > 40) {
				move.scrollY = window.scrollY;
				const box = footprint(move.anchor.x, move.anchor.y, this.#radius);
				if (blocked(box, this.#el.root)) move.anchor = this.#floatPoint();
			}
		}
		if (move.kind !== "rest") return;

		// Leans its head towards a pointer that lingers close, more the closer and stiller it is.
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
		if (dozing && !this.#dozing) this.#react("doze");
		this.#dozing = dozing;
		if (this.#dozing) return;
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

	/**
	 * One small thing to do while nobody needs anything: picked by weight
	 * (`IDLE_ACTS`), never the same twice running. Yawns come up more as it
	 * gets late or nobody has played for a while.
	 */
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
				// Quietly: only a hop the visitor asked for makes a sound (or a buzz).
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
				// Two or three, a moment apart.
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

	/** Rested on the email or a project for a moment: look at it, curious or excited. */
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

	/** Activity from the visitor: wakes a dozing Wisp, welcomes one back after a while away. */
	#rouse() {
		const now = this.#now();
		const away = now - this.#lastActivity;
		this.#lastActivity = now;
		if (this.#dozing) {
			this.#dozing = false;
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
		this.#transient = { face, until: this.#now() + seconds };
	}

	// ── Inputs ──────────────────────────────────────────────────────────────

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

		// The layer spans the page, so Wisp can live anywhere on it (and is clipped at its end).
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
			this.#raf = 0;
			this.#hiddenAt = this.#now();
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
		this.#attention.feedScroll(window.scrollY, now);
		this.#rouse();
		// What the captions must avoid moved: measure again soon, not on every frame.
		if (this.#bubbleObstacles) this.#bubbleObstacles.scrolled = true;
		// The first scroll wakes a sleeping Wisp (once the page has settled).
		if (this.#state === "asleep" && now - this.#mountedAt > 1.2 && this.#move.kind === "rest") {
			if (this.#move.spot === "home" && this.#home) this.#wakeUp();
		}
	}

	#onPagePress(e: PointerEvent) {
		this.#pointerType = e.pointerType;
		this.#onActivity();
		const target = e.target as Node | null;
		if (!target || this.#owns(target)) return;
		if (this.#reduced || this.#hooks.phase() !== "closed" || this.#state !== "awake") return;
		// A tap elsewhere: Wisp glances at it.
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

	/**
	 * How much the pointer pulls Wisp's attention, 0–1: strongest close by,
	 * gone beyond about 18 body radii, and fading a second or two after it
	 * last moved (a still mouse is forgotten slowly, not dropped).
	 */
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
			this.#hooks.onCarry?.(point);
			return;
		}
		if (e.pointerType !== "mouse" || e.buttons !== 0 || this.#state !== "awake") return;
		const body = this.position;
		const dx = body.x - point.x;
		const dy = body.y - point.y;
		const distance = Math.hypot(dx, dy);
		const approachSpeed = (this.#pointerV.x * dx + this.#pointerV.y * dy) / Math.max(1, distance);
		// Something rushing at Wisp startles it (a free-moving mouse only: a finger arrives in one jump).
		if (distance < this.#radius * 4 && approachSpeed > 2400 && !this.#hovering && !this.#reduced) {
			this.react("surprised", 0.7);
			this.#react("startle");
			this.#creature.tilt.kick(Math.sign(dx) * 4);
		}
		// Circles drawn round Wisp make it dizzy (and it thinks that's hilarious).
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
		// Keep stroking and the giggles melt into a purr, eyes soft.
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
		const press = this.#press!;
		if (this.#move.kind === "orbit") this.#move.resolve();
		if (this.#move.kind === "fly") this.#move.then?.();
		// Held where it was grabbed, not re-centred under the finger.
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
			// Capture is best effort.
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
			this.#move = { kind: "fling", fling: startFling(c.x, c.y, vx, vy) };
			this.#feel("laugh", 1.2);
			this.#react("throw");
			return;
		}
		const at = { x: c.x - window.scrollX, y: c.y - window.scrollY };
		const pointer = this.#pointer;
		if (pointer && this.#hooks.onDrop?.(pointer)) {
			this.#feel("curious", 2.2);
			this.glint();
			this.#react("sniff");
		}
		// Set down: sit right there if it fits, else the nearest perch.
		const box = footprint(at.x, at.y, this.#radius);
		if (inside(box, stageBounds()) && !blocked(box, this.#el.root)) {
			this.#land({ x: c.x, y: c.y }, "float");
			c.perched = 0;
			return;
		}
		this.#relocate({ near: at });
	}

	/** Held: goodbye. Closed, Wisp curls back into its full stop first; mid-talk it just ends the talk. */
	#goodbye() {
		const talking = this.#hooks.phase() !== "closed";
		if (talking || this.#state !== "awake") {
			this.nod();
			this.#hooks.onLongPress?.();
			return;
		}
		this.#goHome(() => this.#hooks.onLongPress?.());
	}

	// ── Colour, size, theme ─────────────────────────────────────────────────

	#readTheme() {
		const root = document.documentElement;
		const dark = root.dataset.themeResolved === "dark" ? 1 : 0;
		if (this.#colorsRead && dark !== this.#dark && this.#hooks.phase() === "closed") {
			// The visitor flipped the lights.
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
		// After the theme's own transition, so the colour read is the new one.
		const read = () => {
			if (!this.#disposed && home.element.isConnected) this.#ink = inkOf(home.element);
		};
		read();
		window.setTimeout(read, 400);
	}

	#resize() {
		// A phone's toolbars coming and going change only the height: the text didn't move.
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
			// Perches moved with the layout: find the spot again.
			this.#relocate({});
		}
	}

	// ── The frame ───────────────────────────────────────────────────────────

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
		// The pointer's speed is only measured as it moves: once it stops, it eases to rest.
		const settle = Math.exp(-dt * 8);
		if (this.#pointer && now - this.#pointer.at > 0.05) {
			this.#pointerV.x *= settle;
			this.#pointerV.y *= settle;
		}
		if (phase !== this.#phaseWas) this.#enterPhase(phase, this.#phaseWas);
		this.#noticeJump();
		this.#stepTuck(now);
		// The head's tilt is set afresh each frame (a flight, a lean towards the pointer, the
		// listening sway on top), so nothing builds up while no move sets it: waking, a windup.
		this.#creature.tilt.target = 0;
		this.#think(now, phase);
		this.#stepMove(now, dt);
		this.#express(now, dt, phase);
		this.#stepGather(now);
		this.#creature.step(dt, random, this.#reduced);
		this.#voiceCues();
		this.#draw(now, dt, phase);
		this.#raf = requestAnimationFrame(this.#frame);
	};

	/**
	 * Coming to life, before it first wakes: asleep as the headline's dot, it
	 * gathers itself. Its fireflies arrive one by one from the edge of its
	 * light and spiral in close (`fireflies.ts`), and its glow breathes deeper,
	 * a little on its own and faster as its voice loads, all of them in once
	 * the voice is ready, with a glint. Waking, they open out round it. Once
	 * per visit, and not with reduced motion.
	 */
	/** Still coming to life in the headline (`#stepGather`): the welcome waits for it, within reason. */
	#gathering(now: number): boolean {
		if (this.#reduced || !this.#startedHome || this.#gathered) return false;
		if (!this.#shown) return !this.#drawnNoted;
		const age = now - this.#gatherFrom;
		// No voice coming (deferred until a tap, or none on this device): no waiting for one.
		const coming = this.#hooks.voiceComing?.() ?? false;
		return age < GATHER_MIN_S || (coming && this.#creature.gather < 0.95 && age < GATHER_MAX_S);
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
		// On its own it gathers about half its light over a few breaths; the voice brings the rest.
		const t = clamp((now - this.#gatherFrom) / GATHER_ALONE_S, 0, 1);
		const alone = 0.5 * t * (2 - t);
		const goal = ready ? 1 : load === null ? alone : Math.max(alone, 0.3 + 0.65 * load);
		c.gather = Math.max(c.gather, goal);
		if (this.#state !== "asleep") return;
		// Each breath draws a little more light in.
		const breath =
			0.5 - 0.5 * Math.cos((now - this.#gatherFrom) * ((Math.PI * 2) / GATHER_BREATH_S));
		c.glow.target = 0.1 + c.gather * (0.16 + 0.1 * breath);
		if (ready && !this.#gatherGlinted && c.gather > 0.95) {
			this.#gatherGlinted = true;
			this.glint();
			c.squash.kick(1.2);
		}
	}

	/**
	 * The page jumped under Wisp between frames (a new page scrolled to its
	 * top, an anchor, a restored position): it stays where the visitor saw it
	 * and perches on the new view once it settles, instead of vanishing with
	 * its perch.
	 */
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

	/** Each phase opens with its own small action, as a person's posture changes when they start to listen. */
	#enterPhase(phase: WispPhase, from: WispPhase) {
		this.#phaseWas = phase;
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

	/** Face and body targets from the mood, the phase and the audio. */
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

		// The spoken welcome is said with the same mouth and glow as a reply.
		const speaking = phase === "speaking" || !!this.#hooks.voicing?.();
		c.smile.target = traits.smile * (1 - Math.min(1, c.mouth[0] * 1.5));
		c.wide.target = traits.wide + (this.#anticipating ? 0.25 : 0) + (listening ? 0.1 : 0);
		c.blush.target = traits.blush + (this.#hovering ? 0.35 : 0) + (listening ? 0.12 : 0);
		// Talking, happy eyes stay half open, and the mouth is busy with the words.
		c.joy.target = traits.joy * (speaking ? 0.5 : 1);
		c.brow.target = traits.brow + (phase === "thinking" ? 0.2 : 0);
		c.star.target = traits.star + (this.#anticipating ? 0.3 : 0);
		c.cat.target = speaking ? 0 : traits.cat;
		c.oh.target = speaking ? 0 : traits.oh;
		c.company = this.#options.appearance.fireflies ? 1 : 0;
		c.phaseTarget = PHASE_GLOW[phase];
		const sleep = asleep ? 1 : this.#dozing ? 0.6 : 0;
		c.sleep = approach(c.sleep, sleep, sleep > c.sleep ? 0.8 : 3, dt);
		if (!asleep && this.#state !== "waking") {
			c.glow.target =
				traits.glow + (speaking ? out * 0.9 : 0) + (phase === "hearing" ? input * 0.5 : 0);
			c.lid = traits.lid;
			// Hopping out of a page's dot, it stays that small until it has left the line.
			const move = this.#move;
			const leaving = move.kind === "fly" && move.grow && !move.launched;
			if (!leaving) c.size.target = listening ? 1.08 : 1;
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
		// The drops bud on the side with more room.
		const here = this.position;
		c.dropSide = here.x > document.documentElement.clientWidth - this.#radius * 4 ? -1 : 1;
		// The mouth follows the speech itself.
		const shape = speaking ? (this.#hooks.mouthShape?.() ?? CLOSED_MOUTH) : CLOSED_MOUTH;
		const open = this.#reduced ? shape.open * 0.6 : shape.open;
		c.mouthTarget = [
			open,
			clamp(shape.width + shape.hiss * 0.15, 0, 1),
			clamp((0.5 - shape.width) * 2, 0, 1) * (1 - shape.hiss),
		];
		c.hissTarget = shape.hiss;
		c.voice = approach(c.voice, speaking ? out : 0, speaking && out > c.voice ? 30 : 8, dt);
		// A new syllable: the body gives a small bounce, and its surface quivers.
		if (!this.#reduced && open - this.#mouthWas > 0.22 && open > 0.35) {
			c.squash.kick(0.9 + 0.6 * open);
			c.splash(-Math.PI / 2, 0.1 + 0.18 * open);
		}
		this.#mouthWas = open;
		if (listening && !this.#reduced) {
			c.tilt.target += (0.06 + 0.08 * c.level) * Math.sin(c.time * 0.9);
		}

		// Colours: each phase and mood glows its own way.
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
		// The viewport, and the caption's obstacles when due, read before anything is
		// written this frame: a read after a write makes the browser lay the page out
		// again mid-frame.
		const placing = !!this.#bubble && !this.#hiding;
		const view = this.#readView(placing && this.#bubbleSize.w > 0 && this.#bubbleSize.h > 0);
		if (placing) this.#freshObstacles(now);
		const S = this.#canvasSize;
		const half = S / 2;
		const R = this.#radius * c.size.value;
		const ox = c.x;
		const oy = c.y - R;
		// Riding the window, its layer is fixed to the viewport: everything is placed in viewport px.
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
		// Written only when they change, like everything below that isn't a transform.
		if (hit !== this.#hitShown) {
			this.#hitShown = hit;
			button.style.width = button.style.height = `${hit}px`;
		}
		// Tucked into the email's dot it lets clicks through to the email; hiding, a tap finds it.
		const through = this.#state === "tucked" && !this.#tuck?.hide;
		if (through !== (button.style.pointerEvents === "none")) {
			button.style.pointerEvents = through ? "none" : "";
		}
		button.style.transform = `translate3d(${(c.x - hit / 2 - fx).toFixed(1)}px, ${(cy - hit / 2 - fy).toFixed(1)}px, 0)`;
		if (root.dataset.phase !== phase) root.dataset.phase = phase;
		if (root.dataset.state !== this.#state) root.dataset.state = this.#state;
		// Hiding, the words stay where they were: captions beside the dot would give it away.
		if (placing) this.#placeBubble(view);

		const pos = { x: c.x - view.sx, y: cy - view.sy };
		// Motes trail from behind it in flight.
		const speed = Math.hypot(c.vx, c.vy) || 1;
		// Not until Wisp is drawn: its light on the page would show behind the sleeping dot.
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

		// Off screen: nothing to paint. Loaded scrolled away from its full stop, it is
		// as good as drawn: its voice gets ready, and it doesn't gather unseen.
		if (pos.y < -S || pos.y > view.h + S) {
			this.#noteDrawn();
			return;
		}
		// Not in the full stop's place while its word is still rising in: until then the
		// glyph is Wisp asleep, so the handover can't be seen.
		if (this.#glyphPending && this.#homeSettling(now)) return;
		const uniforms = c.render(ox, oy, half, {
			theme: this.#theme,
			accent: this.#accentShown,
			ink: this.#ink,
			glowA: this.#glowA,
			glowB: this.#glowB,
		});
		if (this.#renderer?.failed) {
			// The shader could not be built on this device: the CSS body stands in.
			this.#renderer.dispose();
			this.#renderer = undefined;
			root.dataset.renderer = "css";
		}
		if (this.#renderer && !this.#renderer.lost) {
			// Still being built: the headline's full stop stays until Wisp can be drawn.
			if (this.#renderer.render(uniforms)) this.#tookPlace();
			return;
		}
		if (!this.#shown && (!this.#glyphPending || uniforms.wake > 0.05)) this.#shown = true;
		// Ready: asleep, the page's own full stop is Wisp until the disc wakes, so the
		// stirring stops and its voice may load now, not at the first wake.
		this.#noteDrawn();
		// CSS body: a disc with eyes, moved and scaled like the real one.
		const size = R * 2;
		fallback.style.width = fallback.style.height = `${size.toFixed(1)}px`;
		fallback.style.transform = `translate3d(${(c.x - R - fx).toFixed(1)}px, ${(cy - R - fy).toFixed(1)}px, 0) rotate(${c.tilt.value.toFixed(3)}rad)`;
		root.style.setProperty(
			"--wisp-a",
			`rgb(${this.#glowA.map((v) => Math.round(v * 255)).join(" ")})`,
		);
		root.style.setProperty("--wisp-open", (1 - Math.max(uniforms.blink, uniforms.lid)).toFixed(2));
		root.style.setProperty("--wisp-wake", uniforms.wake.toFixed(2));
		root.style.setProperty("--wisp-mouth", uniforms.mouth[0].toFixed(2));
		// The disc can't draw the ink dot: asleep (or curled up again) the page's own full
		// stop shows, and it steps aside only once the disc can be seen.
		if (uniforms.wake > 0.05) {
			this.#glyphPending = false;
			this.#showHomeGlyph(false);
		} else this.#showHomeGlyph(true);
	}

	/** Wisp was just drawn: if it stands in for the headline's full stop, the glyph steps aside now. */
	#tookPlace() {
		if (!this.#shown) {
			this.#shown = true;
			this.#noteDrawn();
		}
		if (!this.#glyphPending) return;
		this.#glyphPending = false;
		this.#showHomeGlyph(false);
	}

	/**
	 * The headline's full stop is still animating in with its word (the hero's
	 * rise): a finite animation running on the glyph or around it. Waited for a
	 * few seconds at most.
	 */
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

	/**
	 * Where Wisp may stand (`stageBounds`), for the checks made every frame. It
	 * measures the dock, which is fixed and moves only on a resize or a new page,
	 * so it is measured again a few times a second at most.
	 */
	#bounds(): Box {
		const now = this.#now();
		const stage = this.#stage;
		if (stage && now - stage.at < STAGE_RECHECK_S) return stage.box;
		const box = stageBounds();
		this.#stage = { at: now, box };
		return box;
	}

	/**
	 * The viewport's size, scroll offsets and (`visible`: for placing words) the
	 * part the visitor can see, read together.
	 */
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

	// ── Captions ────────────────────────────────────────────────────────────

	/** What the caption must keep clear of, measured again when due (more often while scrolling). */
	#freshObstacles(now: number): {
		at: number;
		list: Obstacle[];
		scrolled?: boolean;
		from?: Point;
	} {
		let obstacles = this.#bubbleObstacles;
		// Only what was near Wisp was measured: gone far from there, measure again
		// (at most as often as while scrolling: a flight shouldn't lay the page out each frame).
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

	/** Places the presence layer, writing only when it moved (by a tenth of a pixel). */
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
		// Only what is near Wisp matters: its words never go further than this.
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
			// Text over several lines is its lines, not its box: a short last line, or a
			// heading's ragged edge, leaves room the words may use.
			const lines = TEXT_TAGS.has(tag) && r.height > 36 ? lineBoxes(el, range) : null;
			if (lines?.length) for (const line of lines) out.push({ ...line, weight });
			else out.push({ x: r.left, y: r.top, w: r.width, h: r.height, weight });
			if (out.length > 320) break;
		}
		const dock = document.querySelector("[data-slot=nav-dock]")?.getBoundingClientRect();
		if (dock) out.push({ x: dock.left, y: dock.top, w: dock.width, h: dock.height, weight: 3 });
		return out;
	}

	/**
	 * The words' offset from Wisp, easing to `target` on a soft spring, so a new
	 * spot is reached in a glide, never a jump. To the far side it would glide
	 * across Wisp's face, so instead the words sink into it and well up there.
	 */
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
			// Already sinking in: it wells up on the latest side when it is gone.
			// Welling up: it sinks in again from as far as it has come.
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
			// It wells up where it belongs on the new side (placed there while unseen),
			// and from then on glides like any other move: if its spot shifts while it is
			// still welling up, it never jumps there in view.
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

	/**
	 * The trail of little drops from Wisp to its words, the way a thought
	 * bubble rises from a thinker: smallest by Wisp, growing towards the
	 * words, on the line between Wisp's body and the nearest part of them.
	 * Each keeps its place on its own spring, so as Wisp moves they lag and
	 * catch up like droplets, and each bobs a little on its own. `wisp`:
	 * Wisp's centre from the layer's top left; `layer`: the layer's own
	 * position (in its space: the page, or the window while riding).
	 */
	#placeTrail(wisp: Point, layer: Point, w: number, h: number, now: number, words = true) {
		const trail = this.#trail;
		if (!trail) return;
		const side = this.#shownSide || this.#bubbleSide || "right";
		// The nearest part of the words, off their rounded corners.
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
			// A long way to its words (pushed clear of a headline), the drops keep a
			// thought bubble's close rhythm from Wisp rather than spread thin.
			const along = from + bead.t * Math.min(span, TRAIL_REACH);
			let x = wisp.x + ux * along;
			let y = wisp.y + uy * along;
			if (!this.#reduced) y += Math.sin(now * 2.2 + i * 1.9) * 0.8;
			// Each keeps its place in the layer's own space, so it lags as Wisp moves.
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
			// Speaking, its voice ripples out along the drops into its words.
			const voice = this.#reduced ? 0 : clamp(this.#creature.voice, 0, 1);
			trail.pulse[i]! += (voice - trail.pulse[i]!) * (1 - Math.exp(-step * (16 - i * 4.5)));
			const r = bead.r * (0.6 + 0.4 * size) * (1 + 0.3 * trail.pulse[i]!);
			// A 10px drop, centred on its place and scaled to its size.
			const transform = `translate3d(${(x - 5).toFixed(1)}px, ${(y - 5).toFixed(1)}px, 0) scale(${(r / 5).toFixed(3)})`;
			if (trail.shown[i] !== transform) {
				trail.shown[i] = transform;
				trail.beads[i]!.style.transform = transform;
			}
		});
		trail.placed = true;
	}

	/**
	 * Captions sit beside Wisp and move with it, in the same frame and the
	 * same document space, so words and creature scroll together. A caption
	 * keeps its spot while it grows and while Wisp stays put: it moves only
	 * when that spot stops fitting or Wisp goes elsewhere, at most once a
	 * second.
	 */
	#placeBubble(view: View = this.#readView()) {
		const bubble = this.#bubble;
		if (!bubble) return;
		const { w, h } = this.#bubbleSize;
		const c = this.#creature;
		if (!w || !h) {
			// Nothing showing: the layer waits at Wisp, so a keyboard visitor tabbing to its
			// controls (which appear on focus) isn't scrolled off to where words last were.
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
		// Words still arriving (the visitor's, as they speak) grow it: its spot is weighed again.
		const grew = w * h > this.#bubbleArea * 1.5;
		// Something the visitor is using (the typing box, a focused control) keeps its
		// place while it still fits there.
		const using = bubble.contains(document.activeElement);
		const hold = using || (stayed && !grew) || now - this.#bubbleSideAt < BUBBLE_HOLD_S;
		// Chosen within what the visitor can see, so a phone's keyboard never
		// covers the words (or the typing box) and a pinch zoom keeps them in view.
		const seen = view.seen;
		const shifted = seen.x !== 0 || seen.y !== 0;
		const placed = chooseBubbleSide({
			viewport: { w: seen.w, h: seen.h },
			anchor: { x: pos.x - seen.x, y: pos.y - seen.y },
			body: this.#radius * this.#creature.size.value * 1.3,
			gap: BUBBLE_GAP,
			size: { w, h },
			obstacles: shifted
				? obstacles.list.map((o) => ({ ...o, x: o.x - seen.x, y: o.y - seen.y }))
				: obstacles.list,
			...(this.#bubbleSide && { current: this.#bubbleSide, slide: this.#bubbleSlide }),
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
		// It glides to a new spot along its side (or, changing side, sinks in and wells up
		// there), held inside what the visitor can see the whole way.
		const offset = this.#glideBubble({ x: rect.x - pos.x, y: rect.y - pos.y }, side, now);
		// Wisp out of sight (a moment mid-flight while the page races past): its
		// words wait unseen rather than strand on the window's edge, over the dock.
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
		// Words wider (or taller) than the window keep their start in view.
		const left = seen.x + m;
		const top = seen.y + m;
		const at = {
			x: clamp(pos.x + offset.x, left, Math.max(left, seen.x + seen.w - w - m)),
			y: clamp(pos.y + offset.y, top, Math.max(top, seen.y + seen.h - h - m)),
		};
		// On the page with Wisp; in the window while it rides the window.
		const x = at.x + (this.#fixed ? 0 : view.sx);
		const y = at.y + (this.#fixed ? 0 : view.sy);
		this.#moveBubble(bubble, x, y);
		// Something the visitor is using stays seen when Wisp is out of sight; changing
		// side, it still sinks in and wells up (focus stays where it is), never jumps.
		this.#fadeBubble(bubble, this.#bubbleOpacity * (using ? 1 : seenFade.k));
		const shown = this.#shownSide || side;
		if (bubble.dataset.side !== shown) bubble.dataset.side = shown;
		// Only the keyboard's controls on show (no words): no drops lead to them.
		const words = !!bubble.querySelector(
			":scope > .wisp-bubble:not(.wisp-presence__controls):not([data-leaving])",
		);
		this.#placeTrail({ x: pos.x - at.x, y: pos.y - at.y }, { x, y }, w, h, now, words);
		// For the bubble's own styling: where Wisp is, from the bubble's top left
		// (px), and its two current colours. Written only when they change.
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
