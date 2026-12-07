import {
	ScrollSway,
	Spring,
	approach,
	blinkLid,
	clamp,
	easeInOut,
	exponential,
	mix,
	nextBlink,
	nextGlance,
	wander,
} from "../../lib/wisp/motion";
import {
	hexToRgb,
	palettesFor,
	type Palette,
	type PaletteKey,
	type Rgb,
} from "../../lib/wisp/palette";
import type { WispMood } from "../../lib/wisp/protocol";
import type { WispClientSettings } from "../../lib/wisp/settings";
import {
	ChaseTracker,
	CircleTracker,
	PlayPlanner,
	boredom,
	dodgeSpot,
	followSpot,
	peekSpot,
	type Bounds,
	type Play,
} from "../../lib/wisp/play";
import type { LifeReaction } from "../../lib/wisp/sound-gate";
import { accentOptions } from "../appearance";
import {
	OBSTACLE_WEIGHTS,
	chooseBubbleSide,
	choosePerch,
	perchCost,
	type BubbleSide,
	type Obstacle,
	type PerchMode,
	type Point,
	type Rect,
} from "../../lib/wisp/spatial";
import { Habitat } from "./habitat";
import { CLOSED_MOUTH, type MouthShape } from "./mouth";
import { createRenderer, type Renderer, type WispUniforms } from "./renderer";
import type { WispPhase } from "./session";

/**
 * The life engine. Every frame it advances springs and drives, chooses what
 * Wisp is doing, and writes one transform plus shader uniforms. Nothing here
 * goes through React.
 *
 * Layers, bottom to top:
 * - Body physics: position springs that chase a moving "carrot" along a curved
 *   flight path, squash and stretch from velocity, lean into motion.
 * - Autonomic: breath, Poisson blinks, saccadic gaze with dwell times.
 * - Drives: energy (falls when ignored, rises with play), boredom (rises while
 *   nobody plays with it), curiosity (new section, pointer nearby).
 * - Behaviours chosen from the drives: relocate, look around, hop, spin,
 *   stretch, nap, approach, and the plays in `lib/wisp/play.ts` (meander,
 *   doodle, sigh, follow the pointer, peek from an edge, beckon).
 * - Reactions that interrupt: hover, petting, drag and toss, startle, scroll
 *   jostle, waking up, a pointer lingering or circling, a visitor coming back,
 *   an email link or project under the pointer, a tap elsewhere on the page.
 * - Conversation: settles in a spot with room for captions, floats more
 *   calmly, and faces the visitor. Its states are all body language, never
 *   indicators: listening, it leans in, its eyes widen and its glow breathes
 *   with the visitor's voice; thinking, it looks up and away with sparks of
 *   thought inside; speaking, its mouth follows the real audio (`mouth.ts`)
 *   and each new syllable gives the body a small bounce.
 * - Captions are part of Wisp: drawn every frame from Wisp's own position,
 *   in the same frame as its body, so words and creature move as one.
 * - Light: Wisp is a will-o'-the-wisp. Its heart beats faster when excited,
 *   and its glow falls on the page around it (`habitat.ts`): rings where it
 *   lands, motes in its wake, fireflies after dark. When the visitor stops to
 *   read, it reads along.
 * - Arrival: rises at the bottom centre and plays on the spot there; the first
 *   scroll (or a conversation, a drag, a game of tag) sends it to its perches.
 */

/** Cobalt, the site's default accent, until the theme is read. */
const DEFAULT_ACCENT = hexToRgb("#4c9aff");

interface Expression {
	open: number;
	happy: number;
	surprise: number;
	smile: number;
	energy: number;
	swirl: number;
	wobble: number;
}

/** Session moods plus two faces the body makes on its own. */
export type Face = WispMood | "bored" | "excited";

const EXPRESSIONS: Record<Face, Expression> = {
	neutral: { open: 1, happy: 0, surprise: 0, smile: 0.3, energy: 0.55, swirl: 0.15, wobble: 0.5 },
	happy: { open: 1, happy: 0.85, surprise: 0, smile: 0.9, energy: 0.85, swirl: 0.3, wobble: 0.9 },
	laugh: { open: 1, happy: 1, surprise: 0, smile: 1, energy: 1, swirl: 0.5, wobble: 1.4 },
	curious: {
		open: 1,
		happy: 0,
		surprise: 0.35,
		smile: 0.35,
		energy: 0.75,
		swirl: 0.25,
		wobble: 0.6,
	},
	thinking: { open: 0.82, happy: 0, surprise: 0, smile: 0.1, energy: 0.7, swirl: 1, wobble: 0.5 },
	surprised: { open: 1, happy: 0, surprise: 1, smile: 0, energy: 0.9, swirl: 0.3, wobble: 1 },
	shy: { open: 0.85, happy: 0.55, surprise: 0, smile: 0.5, energy: 0.5, swirl: 0.15, wobble: 0.5 },
	proud: {
		open: 0.95,
		happy: 0.35,
		surprise: 0,
		smile: 0.85,
		energy: 0.85,
		swirl: 0.3,
		wobble: 0.6,
	},
	sleepy: { open: 0.3, happy: 0, surprise: 0, smile: 0.1, energy: 0.2, swirl: 0.05, wobble: 0.3 },
	sad: { open: 0.8, happy: 0, surprise: 0, smile: 0, energy: 0.35, swirl: 0.1, wobble: 0.3 },
	// Half-lidded, flat mouth, dim and slow: nobody is playing.
	bored: { open: 0.6, happy: 0, surprise: 0, smile: 0.05, energy: 0.32, swirl: 0.06, wobble: 0.25 },
	// Wide eyes, big smile, bright swirl, extra wobble.
	excited: {
		open: 1,
		happy: 0.55,
		surprise: 0.45,
		smile: 1,
		energy: 1,
		swirl: 0.65,
		wobble: 1.3,
	},
};

/** The body's own faces borrow the colours of the closest session mood. */
const FACE_PALETTE: Partial<Record<Face, PaletteKey>> = { bored: "rest", excited: "laugh" };

type Behaviour =
	| { kind: "enter" }
	| { kind: "settle"; until: number }
	/** Just took over from the ember: lids heavy, glow gathering, then a blink and a stretch. */
	| { kind: "awaken"; start: number }
	| {
			kind: "flight";
			from: Point;
			ctrl: Point;
			to: Point;
			start: number;
			duration: number;
	  }
	| { kind: "look"; until: number }
	| { kind: "hop"; until: number }
	| { kind: "spin"; until: number }
	| { kind: "stretch"; start: number }
	| { kind: "nap" }
	| { kind: "drag"; /** Body centre minus the finger, kept for the whole drag. */ grab: Point }
	| { kind: "thrown"; vx: number; vy: number }
	| { kind: "dizzy"; until: number; giggly?: boolean }
	| { kind: "meander"; anchor: Point; start: number; until: number; seed: number }
	| { kind: "doodle"; center: Point; start: number; duration: number; dir: number }
	| { kind: "sigh"; start: number }
	| { kind: "follow"; until: number; side: 1 | -1 }
	| {
			kind: "peek";
			from: Point;
			spot: Point;
			side: "left" | "right";
			start: number;
			popAt: number;
	  }
	| { kind: "beckon"; start: number; hops: number }
	| { kind: "flip"; start: number; dir: 1 | -1; base: number; up: boolean }
	| { kind: "tag"; until: number; nextDodge: number; dodges: number }
	| { kind: "stage" }
	| {
			kind: "orbit";
			center: Point;
			rx: number;
			ry: number;
			a0: number;
			r0: number;
			dir: number;
			start: number;
			duration: number;
			focus: Rect;
			resolve: () => void;
	  };

export interface LifeElements {
	root: HTMLElement;
	glass: HTMLElement;
	canvas: HTMLCanvasElement;
	button: HTMLElement;
	zzz: HTMLElement;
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
	/** A calm moment to offer something. Return true if an offer was shown. */
	onOfferMoment?: (section: string | undefined) => boolean;
	/**
	 * A reaction the body just made (hover, petting, a toss…). The session
	 * voices it with a matching sound at the same moment as the expression.
	 */
	onReact?: (reaction: LifeReaction) => void;
	/** Press and hold on Wisp: the visitor wants it gone for now. */
	onLongPress?: () => void;
	/** The face changed and held for a moment (a new expression, not a flicker). */
	onFace?: (face: Face) => void;
	/** Wisp is being carried over this point, or was just let go (null). */
	onCarry?: (point: Point | null) => void;
	/** Set down gently here (not tossed). True if whatever is there took it. */
	onDrop?: (point: Point) => boolean;
}

/** Look and temperament from the CMS (`wisp.appearance`, `wisp.motion`). */
export type LifeOptions = Pick<WispClientSettings, "appearance" | "motion">;

const DEFAULT_LIFE_OPTIONS: LifeOptions = {
	appearance: { color: "accent", size: "medium", light: true, fireflies: true },
	motion: { energy: "lively", roam: true, celebrations: true, playful: true, haptics: true },
};

const SIZE_SCALE = { small: 0.84, medium: 1, large: 1.16 } as const;
/** Scales playful extras (hops, spins, bob) without changing who Wisp is. */
const ENERGY_BIAS = { calm: 0.55, lively: 1, bouncy: 1.5 } as const;
/** A second pet within this many seconds turns giggles into a purr. */
const PURR_WINDOW_S = 4;
/** The debut flip, in seconds: the crouch before take-off, then the time in the air. */
const FLIP = { crouch: 0.16, air: 0.62 } as const;
/** What Wisp can drop at once to start a game or a flip (resting, glancing, idle play). */
const FREE: ReadonlySet<string> = new Set(["settle", "look", "meander", "doodle", "follow"]);
/** After the caption bubble changes side, it stays there at least this long while it fits. */
const BUBBLE_HOLD_S = 1;

/** Things worth a look when the pointer rests on them: the email, the projects. */
const INTEREST_SELECTOR =
	'a[href^="mailto:"], [data-wisp-target="contact-email"], [data-wisp-target^="project:"]';
const EXCITING_SELECTOR = 'a[href^="mailto:"], [data-wisp-target="contact-email"]';
/** Seconds away (tab hidden or no activity) before a return gets a happy hello. */
const WELCOME_AFTER_S = 30;

const random = Math.random;
const SECTION_SELECTOR = "main section[id], main [data-wisp-section]";
const OBSTACLE_SELECTOR =
	"h1,h2,h3,h4,p,li,blockquote,pre,figure,img,video,canvas,table,button,a,input,textarea,select,label,[role=button],nav,header";

export class WispLife {
	#el: LifeElements;
	#hooks: LifeHooks;
	#renderer: Renderer | undefined;
	#size = 150;
	#dpr = 1;
	#raf = 0;
	#lastRender = 0;
	/** The light Wisp casts on the page, and what it leaves there. */
	#habitat: Habitat | undefined;
	#beatPhase = 0;
	/** Reading along with the visitor: which line of the sweep the eyes are on. */
	#readLine: { n: number; step: number } | undefined;
	#time = random() * 100;
	#disposed = false;
	#reduced = false;
	#lowPower = false;
	#dark = 0;
	#accent: Rgb = DEFAULT_ACCENT;
	/** The accent as drawn: glides to `#accent`, so a new accent washes through Wisp. */
	#accentShown: Rgb = [...DEFAULT_ACCENT];
	#palettes: Record<PaletteKey, Palette> = palettesFor(DEFAULT_ACCENT);

	#x = new Spring(0, 26, 8.5);
	#y = new Spring(0, 26, 8.5);
	#carrot: Point = { x: 0, y: 0 };
	#driftX = new Spring(0, 70, 9);
	#driftY = new Spring(0, 70, 9);
	#squash = new Spring(1, 260, 11);
	#scrollSway = new ScrollSway();
	#tilt = new Spring(0, 90, 10);
	/** Head cocked to one side (a question, a puzzle): kicked, then springs back. */
	#cock = new Spring(0, 55, 7);
	#spin = new Spring(0, 40, 9);
	#gazeX = new Spring(0, 900, 48);
	#gazeY = new Spring(0, 900, 48);
	#wobble = new Spring(0.5, 30, 6);

	#expr: Expression = { ...EXPRESSIONS.neutral };
	#colorA: Rgb = [...this.#palettes.rest.a];
	#colorB: Rgb = [...this.#palettes.rest.b];
	#mouth = 0;
	/** The lips' shape while talking: 0 round – 1 wide; teeth on a hiss. */
	#mouthWidth = 0.5;
	#hiss = 0;
	/** The last frame's mouth target, to feel a new syllable start. */
	#mouthWas = 0;
	#brow = 0;
	#think = 0;
	/** Eased phase weights for the phase glows (`renderer.ts`). */
	#wakeGlow = 0;
	#hear = 0;
	#speak = 0;
	/** The phase the last frame saw: entering one plays its little action. */
	#glowPhase: WispPhase = "closed";
	#lookPhase: WispPhase = "closed";
	#gather = 0;
	#gathering = 0;
	#listen = 0;
	/** Look-to-talk is about to open the ears: the listening ripples start to rise. */
	#anticipating = false;
	#inLevel = 0;
	#level = 0;
	#sleep = 0;
	/** Waking from the ember: keeps the ember's colour through the yawn instead of going grey. */
	#fromEmber = false;
	#glintStart = -10;

	#behaviour: Behaviour = { kind: "enter" };
	#transientMood: { mood: Face; until: number } | undefined;
	#blinkAt = 0;
	#blinkStart = -10;
	#doubleBlink = false;
	#glanceAt = 0;
	/** Where the eyes go: a fixed point, the visitor, or the live pointer (smooth pursuit). */
	#look: Point | "visitor" | "pointer" = "visitor";
	#face: Face = "neutral";
	#faceNext: Face = "neutral";
	#faceNextAt = 0;
	#energy = 0.8;
	/** How sleepy the hour makes Wisp (0 by day, up to 0.6 in the small hours). */
	#drowsy = 0;
	#boredom = 0;
	#lastActivity = 0;
	#lastApproach = -100;
	#lastOfferCheck = 0;
	#mountedAt = 0;

	#pointer: Point | undefined;
	#pointerV: Point = { x: 0, y: 0 };
	#pointerAt = 0;
	#pointerType = "";
	#play = new PlayPlanner();
	#circle = new CircleTracker(150);
	#chase = new ChaseTracker(150);
	/** The visitor has opened a conversation this visit, so Wisp needn't ask for attention. */
	#known = false;
	#hiddenAt = 0;
	#lastWelcome = -100;
	#lingerArmed = true;
	#lastLinger = -100;
	#interest: { el: Element; at: number; fired: boolean } | undefined;
	#lastInterest = -100;
	#lastFling = -100;
	#lastSectionGlance = -100;
	#hovering = false;
	#strokes: { dir: number; count: number; since: number } = { dir: 0, count: 0, since: 0 };
	#press: { start: Point; at: number; id: number } | undefined;
	#longPress: ReturnType<typeof setTimeout> | undefined;
	#suppressClick = false;

	#scrollY = 0;
	/**
	 * First moments on the page: Wisp rises at the bottom centre and stays
	 * there, in plain sight, until the visitor scrolls or opens a conversation.
	 */
	#centred = true;
	#centredAtY = 0;
	#scrollSpeed = 0;
	#scrollAt = -100;
	#readingUntil = 0;
	#recheckAt = 0;
	#section: string | undefined;
	#observer: IntersectionObserver | undefined;
	#themeObserver: MutationObserver | undefined;
	#bubble: HTMLElement | undefined;
	// The bubble's border box, kept by an observer so a frame never forces layout to read it.
	#bubbleSize = { w: 0, h: 0 };
	#bubbleObserver: ResizeObserver | undefined;
	#bubbleSide: BubbleSide | "" = "";
	#bubbleSideAt = 0;
	/** The page under the bubble, re-read a few times a second rather than every frame. */
	#bubbleObstacles: { at: number; list: Obstacle[] } | undefined;
	#stage: Point | undefined;
	#cleanup: (() => void)[] = [];
	#options: LifeOptions;
	#lastPet = -100;

	constructor(
		elements: LifeElements,
		hooks: LifeHooks,
		options: LifeOptions = DEFAULT_LIFE_OPTIONS,
		/** Take over from the ember (`WispSeed`): start in its place, half asleep, and wake up. */
		awaken = false,
	) {
		this.#el = elements;
		this.#hooks = hooks;
		this.#options = options;
		this.#renderer = createRenderer(elements.canvas);
		elements.root.dataset.renderer = this.#renderer ? "webgl" : "css";
		// GPU resets: fall back to CSS while lost, rebuild the shader when restored.
		const restored = () => {
			this.#renderer?.dispose();
			this.#renderer = createRenderer(elements.canvas);
			this.#renderer?.resize(this.#size, this.#dpr);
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
		this.#lowPower =
			(navigator.hardwareConcurrency ?? 8) <= 4 ||
			!!(navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData;
		this.#readTheme();
		this.#bindInputs();
		this.#habitat = new Habitat({
			light: options.appearance.light,
			fireflies: options.appearance.fireflies,
		});
		this.#habitat.reduced = this.#reduced;
		this.#resize();
		const now = performance.now() / 1000;
		this.#mountedAt = now;
		this.#lastActivity = now;
		this.#blinkAt = now + 1.5;
		this.#scrollY = this.#centredAtY = window.scrollY;
		// Rise from below the bottom edge, in the middle, and wait there to be noticed;
		// or, taking over from the ember, start right where it glowed.
		const start = awaken
			? this.#centre()
			: { x: window.innerWidth / 2, y: window.innerHeight + this.#size * 0.6 };
		this.#x.value = start.x;
		this.#y.value = start.y;
		this.#carrot = { ...start };
		this.#x.target = start.x;
		this.#y.target = start.y;
		if (awaken) {
			// The ember's last look: dim, eyes shut, low on energy. The rest of the waking is Wisp's own.
			this.#sleep = 0.55;
			this.#energy = 0.35;
			this.#fromEmber = true;
		}
		if (this.#reduced) this.#placeStill();
		else if (awaken) this.#behaviour = { kind: "awaken", start: now };
		else this.#flyTo(this.#centre(), 1.8);
		this.#raf = requestAnimationFrame(this.#frame);
		if (import.meta.env.DEV) {
			// Development aids (stripped from production): `__wisp.debugPlay("peek")` in the console.
			const debug = {
				size: this.#size,
				debug: () => ({
					behaviour: this.#behaviour.kind,
					squash: this.#squash.value,
					energy: this.#energy,
					expr: { ...this.#expr },
					face: this.#face,
					gaze: [this.#gazeX.value, this.#gazeY.value],
					position: this.position,
					reading: this.#reading(this.#now()),
					section: this.#section,
				}),
				debugNap: () => {
					this.#behaviour = { kind: "nap" };
				},
				debugCelebrate: () => this.celebrate(),
				debugPlay: (play: Play) => {
					if (this.#hooks.phase() === "closed" && !this.#reduced)
						this.#startPlay(play, this.#now());
				},
			};
			(window as unknown as { __wisp?: typeof debug }).__wisp = debug;
		}
	}

	get size() {
		return this.#size;
	}

	/** Centre of Wisp's body in viewport pixels. */
	get position(): Point {
		return {
			x: this.#x.value + this.#driftX.value,
			y: this.#y.value + this.#driftY.value + this.#scrollSway.value,
		};
	}

	get section() {
		return this.#section;
	}

	/** The visitor's last touch was a finger or pen (so a buzz can be felt). */
	get touch() {
		return this.#pointerType === "touch" || this.#pointerType === "pen";
	}

	/** A trick: a loop-the-loop with a giggle (the visitor typed Wisp's name). */
	twirl() {
		this.#wake();
		this.#feel("laugh", 2);
		this.glint();
		this.#hooks.onReact?.("trick");
		if (this.#reduced) return;
		this.#spin.target += Math.PI * 4 * (random() < 0.5 ? 1 : -1);
		this.#driftY.kick(-300);
		this.#squash.kick(-3);
		this.#wobble.kick(6);
	}

	/**
	 * The debut: a crouch, a leap, a full flip in the air, and a squashy
	 * landing, so a visitor notices there is someone here to play with.
	 * Returns the milliseconds until it lands (0 when Wisp only waves, under
	 * reduced motion or when `force`d while busy), or null while it is busy
	 * (flying to a perch, being carried) and should be asked again shortly.
	 */
	debut(force = false): number | null {
		const free = FREE.has(this.#behaviour.kind);
		if (this.#reduced || !free) {
			if (!force && !this.#reduced) return null;
			this.greet();
			return 0;
		}
		this.#wake();
		const dir = this.position.x > window.innerWidth / 2 ? 1 : -1;
		const base = this.#spin.value;
		this.#behaviour = { kind: "flip", start: this.#now(), dir, base, up: false };
		// If anything cuts the flip short, the spin spring still finishes the turn.
		this.#spin.target = base + Math.PI * 2 * dir;
		this.#squash.kick(-3.2);
		return (FLIP.crouch + FLIP.air) * 1000;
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
		// Measured once here; afterwards only when it actually resizes.
		this.#bubbleSize = { w: element?.offsetWidth ?? 0, h: element?.offsetHeight ?? 0 };
		if (element && typeof ResizeObserver !== "undefined") {
			this.#bubbleObserver = new ResizeObserver(([entry]) => {
				const box = entry?.borderBoxSize?.[0];
				const empty = !this.#bubbleSize.w || !this.#bubbleSize.h;
				this.#bubbleSize = box
					? { w: box.inlineSize, h: box.blockSize }
					: { w: element.offsetWidth, h: element.offsetHeight };
				if (!this.#bubbleSize.w || !this.#bubbleSize.h) return;
				// Something new to say: choose its side afresh.
				if (empty) this.#bubbleSideAt = 0;
				// New words change its size: place it now, before it paints, never a frame late.
				this.#placeBubble(this.position);
			});
			this.#bubbleObserver.observe(element);
		}
		this.#bubbleSide = "";
		this.#bubbleSideAt = 0;
		this.#bubbleObstacles = undefined;
	}

	/** True once after a drag ended, so the click that follows does not open the bubble. */
	consumeClickSuppression(): boolean {
		const value = this.#suppressClick;
		this.#suppressClick = false;
		return value;
	}

	/** Brief reaction layered over the current mood. */
	react(mood: WispMood, seconds = 1.4) {
		this.#feel(mood, seconds);
		this.#wobble.kick(mood === "laugh" || mood === "surprised" ? 6 : 3);
		if (mood === "happy" || mood === "laugh" || mood === "proud") this.glint();
	}

	#feel(face: Face, seconds: number) {
		this.#transientMood = { mood: face, until: this.#now() + seconds };
	}

	glint() {
		this.#glintStart = this.#now();
	}

	/** A little "hello!" hop. */
	greet() {
		this.#wake();
		this.react("happy", 2.2);
		this.#hooks.onReact?.("greet");
		if (this.#reduced) return;
		this.#driftY.kick(-240);
		this.#squash.kick(-3);
		this.#wobble.kick(5);
	}

	/**
	 * Each phase opens with its own small action, as a person's posture
	 * changes when they start to listen or think, blended over whatever the
	 * body was doing: waking draws a breath (stretches tall), listening perks
	 * up with a cocked head, the visitor's first words get a lean in, thinking
	 * settles down into itself, and speaking starts with a little lift.
	 */
	#enterPhase(phase: WispPhase, from: WispPhase) {
		if (this.#reduced) return;
		const side = random() < 0.5 ? 1 : -1;
		switch (phase) {
			case "waking":
				this.#squash.kick(1.6);
				return;
			case "listening":
				if (from === "hearing" || from === "speaking") return;
				this.#cock.kick(0.9 * side);
				this.#wobble.kick(2);
				return;
			case "hearing":
				this.#squash.kick(0.7);
				this.#cock.kick(0.4 * side);
				return;
			case "thinking":
				this.#squash.kick(-1.2);
				this.#cock.kick(0.6 * side);
				return;
			case "speaking":
				if (from === "thinking") this.#driftY.kick(-60);
				this.#wobble.kick(2);
				return;
			default:
				return;
		}
	}

	/** "Mm-hm": a small nod while the visitor pauses, to show Wisp is following. */
	nod() {
		if (this.#reduced) return;
		this.#driftY.kick(85);
		this.#squash.kick(0.9);
		this.#cock.kick(random() < 0.5 ? 0.35 : -0.35);
	}

	/**
	 * Body language for a line Wisp starts to say: a cocked head for a
	 * question, a little hop for an exclamation, a bounce for good news.
	 */
	gesture(text: string, mood: WispMood) {
		this.#wake();
		if (this.#reduced) return;
		const line = text.trim();
		if (line.endsWith("?")) {
			this.#cock.kick(random() < 0.5 ? 1.6 : -1.6);
			this.#feel("curious", 1.2);
		} else if (line.endsWith("!")) {
			this.#driftY.kick(-150);
			this.#squash.kick(-1.6);
		} else if (mood === "happy" || mood === "proud" || mood === "laugh") {
			this.#driftY.kick(-70);
			this.#wobble.kick(2.5);
		}
	}

	/**
	 * Wisp stopped mid-sentence for the visitor: a startled little lean back.
	 * If it was nothing (`resumed`), a sheepish nod before carrying on.
	 */
	yieldTo(resumed: boolean) {
		if (resumed) {
			this.#feel("shy", 1);
			if (!this.#reduced) this.#cock.kick(0.8);
			return;
		}
		this.#feel("surprised", 0.9);
		if (this.#reduced) return;
		this.#squash.kick(1.4);
		this.#driftY.kick(-40);
	}

	/**
	 * The visitor's local hour: late at night Wisp's energy settles lower,
	 * so it yawns and naps more; mornings and evenings are livelier.
	 */
	setDrowsiness(level: number) {
		this.#drowsy = clamp(level, 0, 0.6);
	}

	/** A happy spin with a bounce, for celebrations and tricks. */
	celebrate() {
		this.#wake();
		this.react("laugh", 2);
		this.#hooks.onReact?.("celebrate");
		this.#habitat?.flash(0.7);
		this.#habitat?.sparkle(14);
		if (this.#reduced) return;
		this.#spin.target += Math.PI * 2 * (random() < 0.5 ? 1 : -1);
		this.#squash.kick(-3.5);
		this.#driftY.kick(-320);
	}

	/**
	 * Fly a loop around something on screen, eyes on it, then perch beside it.
	 * Resolves when the loop is done (at once under reduced motion).
	 */
	showcase(rect: Rect): Promise<void> {
		this.#wake();
		this.attend(rect);
		const vw = window.innerWidth;
		const vh = window.innerHeight;
		const left = clamp(rect.x, 0, vw);
		const right = clamp(rect.x + rect.w, 0, vw);
		const top = clamp(rect.y, 0, vh);
		const bottom = clamp(rect.y + rect.h, 0, vh);
		const focus = { x: left, y: top, w: Math.max(1, right - left), h: Math.max(1, bottom - top) };
		if (this.#reduced) return Promise.resolve();
		const center = { x: (left + right) / 2, y: (top + bottom) / 2 };
		const margin = this.#size * 0.28;
		const rx = clamp((right - left) / 2 + margin, 70, vw / 2 - this.#size * 0.22);
		const ry = clamp((bottom - top) / 2 + margin, 60, vh / 2 - this.#size * 0.22);
		const here = this.position;
		const a0 = Math.atan2((here.y - center.y) / ry, (here.x - center.x) / rx);
		const r0 = Math.hypot((here.x - center.x) / rx, (here.y - center.y) / ry);
		const now = this.#now();
		if (this.#behaviour.kind === "orbit") this.#behaviour.resolve();
		return new Promise((resolve) => {
			this.#behaviour = {
				kind: "orbit",
				center,
				rx,
				ry,
				a0,
				r0,
				dir: random() < 0.5 ? 1 : -1,
				start: now,
				duration: clamp(1.4 + (rx + ry) / 900, 1.5, 2.3),
				focus,
				resolve,
			};
			this.#x.stiffness = this.#y.stiffness = 110;
			this.#x.damping = this.#y.damping = 17;
			this.#transientMood = { mood: "happy", until: now + 2.4 };
			this.#look = center;
			this.#glanceAt = now + 3;
			this.#squash.kick(-2.2);
		});
	}

	/** Look at and drift towards something Wisp is pointing to (after an action). */
	attend(rect: Rect) {
		if (this.#reduced) return;
		this.#look = { x: rect.x + rect.w / 2, y: rect.y + rect.h / 2 };
		this.#glanceAt = this.#now() + 2.5;
		this.glint();
	}

	/** Conversation opened or closed: move to the stage, or go back to wandering. */
	refreshStage() {
		const talking = this.#hooks.phase() !== "closed";
		if (talking) {
			this.#centred = false;
			this.#wake();
			if (!this.#stage || this.#behaviour.kind !== "stage") {
				this.#stage = this.#reduced ? this.position : this.#pickPerch("talking");
				if (!this.#reduced) this.#flyTo(this.#stage, 0.9);
				else this.#behaviour = { kind: "stage" };
			}
		} else if (this.#stage) {
			this.#stage = undefined;
			if (this.#reduced) this.#placeStill();
			else this.#behaviour = { kind: "settle", until: this.#now() + 3 };
		}
	}

	dispose() {
		this.#disposed = true;
		clearTimeout(this.#longPress);
		if (this.#behaviour.kind === "orbit") this.#behaviour.resolve();
		cancelAnimationFrame(this.#raf);
		this.#observer?.disconnect();
		this.#themeObserver?.disconnect();
		this.#bubbleObserver?.disconnect();
		for (const fn of this.#cleanup) fn();
		this.#renderer?.dispose();
		this.#habitat?.dispose();
	}

	#now() {
		return performance.now() / 1000;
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
		on("keydown", () => this.#activity());
		on("resize", () => this.#resize());
		on("pointerdown", (e) => this.#onPagePress(e));
		on("pointerover", (e) => this.#onInterest(e.target), document);
		on("focusin", (e) => this.#onInterest(e.target), document);
		document.addEventListener("visibilitychange", this.#onVisibility);
		this.#cleanup.push(() => document.removeEventListener("visibilitychange", this.#onVisibility));

		const button = this.#el.button;
		const down = (e: PointerEvent) => this.#onPress(e);
		const up = (e: PointerEvent) => this.#onRelease(e);
		const enter = (e: Event) => {
			const wasHovering = this.#hovering;
			this.#hovering = true;
			this.#wake();
			if (this.#behaviour.kind === "tag" && e instanceof PointerEvent) {
				this.#endTag(this.#now(), true);
				return;
			}
			// Runs that end on Wisp were reaching for it, not chasing it.
			this.#chase.reset();
			// A mouse arriving gets a little hello; touch is about to tap, focus is not a visit.
			if (
				!wasHovering &&
				e instanceof PointerEvent &&
				e.pointerType !== "touch" &&
				this.#behaviour.kind !== "drag"
			) {
				this.#squash.kick(-1.4);
				this.glint();
				this.#hooks.onReact?.("hover");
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

		const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
		const onMotion = () => {
			this.#reduced = motion.matches;
			if (this.#habitat) this.#habitat.reduced = this.#reduced;
			if (this.#reduced) {
				this.#scrollSway.reset();
				this.#placeStill();
			}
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
					if (entry.isIntersecting) {
						const id = (entry.target as HTMLElement).dataset.wispSection || entry.target.id;
						if (id !== this.#section) {
							this.#section = id;
							this.#boredom += 0.25;
							this.#glanceAtSection(entry.target);
						}
					}
				}
			},
			{ rootMargin: "-45% 0px -45% 0px" },
		);
		this.observeSections();
	}

	/** Re-scan sections after client-side navigation. */
	observeSections() {
		if (!this.#observer) return;
		this.#observer.disconnect();
		this.#section = undefined;
		for (const el of document.querySelectorAll(SECTION_SELECTOR)) this.#observer.observe(el);
		// The new page has new content under Wisp; look again once it has laid out.
		this.#recheckAt = this.#now() + 0.6;
	}

	#onVisibility = () => {
		if (document.hidden) {
			cancelAnimationFrame(this.#raf);
			this.#raf = 0;
			this.#hiddenAt = this.#now();
		} else if (!this.#raf && !this.#disposed) {
			this.#raf = requestAnimationFrame(this.#frame);
			if (this.#hiddenAt && this.#now() - this.#hiddenAt > WELCOME_AFTER_S) this.#welcome();
		}
	};

	#readTheme() {
		const root = document.documentElement;
		const dark = root.dataset.themeResolved === "dark" ? 1 : 0;
		// The visitor flipped the lights (Wisp's own theme changes happen mid-conversation).
		if (dark !== this.#dark && this.#raf && this.#hooks.phase() === "closed") {
			this.#feel(dark ? "surprised" : "happy", 1.4);
			this.glint();
			this.#hooks.onReact?.("theme");
			// Lights out: Wisp gasps, then its own light blooms out over the dark page.
			// Lights on: a squint at the brightness, then a blink.
			if (dark) {
				this.#habitat?.flash(1.2);
				const at = this.position;
				setTimeout(() => this.#habitat?.ring(at.x, at.y, 1.2), 450);
			} else {
				this.#blinkStart = this.#now();
				this.#doubleBlink = true;
			}
		}
		this.#dark = dark;
		// A colour from the CMS, or the site's accent, looked up by id. Not read from
		// `--theme-accent`: that is a registered colour, so it computes to rgb()
		// (never hex), and mid-transition it still holds the old accent.
		const chosen = this.#options.appearance.color;
		const id = chosen === "accent" ? root.dataset.accent : chosen;
		const option =
			accentOptions.find((entry) => entry.id === id) ??
			accentOptions.find((entry) => entry.id === "cobalt");
		if (!option) return;
		const first = !this.#raf;
		this.#accent = hexToRgb(this.#dark ? option.darkColor : option.color);
		this.#palettes = palettesFor(this.#accent);
		if (first) {
			// Before the first frame: start in the accent's colours, not a fade from blue.
			this.#accentShown = [...this.#accent];
			this.#colorA = [...this.#palettes.rest.a];
			this.#colorB = [...this.#palettes.rest.b];
		}
	}

	#resize() {
		const small = window.innerWidth < 640;
		this.#size = Math.round((small ? 124 : 150) * SIZE_SCALE[this.#options.appearance.size]);
		this.#circle = new CircleTracker(this.#size);
		this.#chase = new ChaseTracker(this.#size);
		this.#dpr = Math.min(window.devicePixelRatio || 1, this.#lowPower ? 1.5 : 2);
		const { root, canvas } = this.#el;
		root.style.width = `${this.#size}px`;
		root.style.height = `${this.#size}px`;
		canvas.style.width = `${this.#size}px`;
		canvas.style.height = `${this.#size}px`;
		this.#renderer?.resize(this.#size, this.#dpr);
		this.#recheckAt = this.#now() + 0.4;
		if (this.#stage) this.#stage = undefined;
		if (this.#hooks.phase() !== "closed") this.refreshStage();
		else if (this.#reduced) this.#placeStill();
		else if (this.#centred && this.#behaviour.kind === "settle") this.#flyTo(this.#centre(), 0.6);
	}

	#activity() {
		const now = this.#now();
		const wasNapping = this.#behaviour.kind === "nap";
		const away = now - this.#lastActivity;
		this.#lastActivity = now;
		if (wasNapping) this.#wake();
		else if (away > WELCOME_AFTER_S) this.#welcome();
	}

	/** The visitor is back (after a while away, or in another tab): a happy little hop. */
	#welcome() {
		const now = this.#now();
		this.#lastActivity = now;
		if (now - this.#lastWelcome < 30 || this.#hooks.phase() !== "closed") return;
		if (this.#behaviour.kind === "drag" || this.#behaviour.kind === "nap") return;
		this.#lastWelcome = now;
		this.#feel("happy", 2);
		this.glint();
		this.#hooks.onReact?.("welcome");
		if (this.#reduced) return;
		this.#driftY.kick(-200);
		this.#squash.kick(-2.4);
	}

	/** A tap anywhere else on the page: Wisp glances at it. */
	#onPagePress(e: PointerEvent) {
		// A tap without a move is still a touch: haptics need to know.
		this.#pointerType = e.pointerType;
		this.#activity();
		const target = e.target as Node | null;
		if (target && this.#owns(target)) return;
		if (this.#reduced || this.#hooks.phase() !== "closed") return;
		this.#look = { x: e.clientX, y: e.clientY };
		this.#glanceAt = this.#now() + 1.1;
	}

	#owns(node: Node): boolean {
		return this.#el.root.contains(node) || !!this.#bubble?.contains(node);
	}

	/** The pointer or focus arrived on something: remember it if it's worth a look. */
	#onInterest(target: EventTarget | null) {
		const el = target instanceof Element ? target.closest(INTEREST_SELECTOR) : null;
		if (!el || this.#owns(el)) {
			this.#interest = undefined;
			return;
		}
		if (this.#interest?.el !== el) this.#interest = { el, at: this.#now(), fired: false };
	}

	/** Rested on the email or a project for a moment: look at it, curious or excited. */
	#checkInterest(now: number, talking: boolean) {
		const interest = this.#interest;
		if (!interest || interest.fired || talking || now - interest.at < 0.6) return;
		if (now - this.#lastInterest < 15 || !interest.el.isConnected) return;
		interest.fired = true;
		this.#lastInterest = now;
		const r = interest.el.getBoundingClientRect();
		if (r.bottom < 0 || r.top > window.innerHeight) return;
		const exciting = interest.el.matches(EXCITING_SELECTOR);
		this.#feel(exciting ? "excited" : "curious", exciting ? 1.8 : 2.2);
		this.glint();
		this.#hooks.onReact?.(exciting ? "excited" : "linger");
		if (this.#reduced) return;
		this.#look = { x: r.left + r.width / 2, y: r.top + Math.min(r.height / 2, 120) };
		this.#glanceAt = now + 1.8;
		if (exciting) {
			this.#driftY.kick(-170);
			this.#squash.kick(-2);
		}
	}

	/** A new section scrolled into the middle: a curious glance at its heading. */
	#glanceAtSection(section: Element) {
		const now = this.#now();
		if (this.#reduced || this.#hooks.phase() !== "closed") return;
		if (now - this.#lastSectionGlance < 6 || now - this.#mountedAt < 3) return;
		const heading = section.querySelector("h1, h2, h3");
		if (!heading) return;
		const r = heading.getBoundingClientRect();
		if (r.bottom < 0 || r.top > window.innerHeight || !r.width) return;
		this.#lastSectionGlance = now;
		this.#look = { x: r.left + Math.min(r.width / 2, 160), y: r.top + r.height / 2 };
		this.#glanceAt = now + 1.5;
		this.#feel("curious", 1.2);
	}

	/** A mouse resting near Wisp (not on it): it notices, leans in, and wonders. */
	#checkLinger(now: number, talking: boolean) {
		const p = this.#pointer;
		if (!p || this.#pointerType !== "mouse" || this.#hovering || talking) return;
		const here = this.position;
		const distance = Math.hypot(p.x - here.x, p.y - here.y);
		if (distance > this.#size * 2.6) this.#lingerArmed = true;
		const rest = now - this.#pointerAt;
		const calm = this.#behaviour.kind === "settle" || this.#behaviour.kind === "meander";
		if (
			!this.#lingerArmed ||
			!calm ||
			rest < 0.8 ||
			rest > 5 ||
			distance < this.#size * 0.4 ||
			distance > this.#size * 2.1 ||
			now - this.#lastLinger < 10
		)
			return;
		this.#lingerArmed = false;
		this.#lastLinger = now;
		this.#feel("curious", 2.4);
		this.#hooks.onReact?.("linger");
		if (this.#reduced) return;
		this.#look = p;
		this.#glanceAt = now + 2;
		this.#driftX.kick(Math.sign(p.x - here.x) * 70);
	}

	#wake() {
		this.#lastActivity = this.#now();
		if (this.#behaviour.kind === "nap") {
			this.#energy = 0.75;
			this.#blinkStart = this.#now();
			this.#behaviour = { kind: "stretch", start: this.#now() };
			this.#hooks.onReact?.("wake");
		}
		this.#energy = Math.max(this.#energy, 0.7);
	}

	#onPointerMove(e: PointerEvent) {
		const now = this.#now();
		const point = { x: e.clientX, y: e.clientY };
		if (this.#pointer) {
			const dt = Math.max(0.008, now - this.#pointerAt);
			const vx = (point.x - this.#pointer.x) / dt;
			const vy = (point.y - this.#pointer.y) / dt;
			this.#pointerV = { x: mix(this.#pointerV.x, vx, 0.4), y: mix(this.#pointerV.y, vy, 0.4) };
			if (this.#hovering && e.pointerType === "mouse")
				this.#trackStroke(point.x - this.#pointer.x, now);
		}
		// A pointer that starts moving again catches the eye at once.
		if (now - this.#pointerAt > 1.2 && this.#look !== "pointer") {
			this.#glanceAt = Math.min(this.#glanceAt, now + 0.12);
		}
		this.#pointer = point;
		this.#pointerAt = now;
		this.#pointerType = e.pointerType;
		this.#activity();

		if (this.#behaviour.kind === "drag") {
			this.#x.target = point.x + this.#behaviour.grab.x;
			this.#y.target = point.y + this.#behaviour.grab.y;
			this.#hooks.onCarry?.(point);
			return;
		}
		// Startle when something rushes at Wisp. Only a free-moving mouse: a finger "arrives"
		// in one jump, which reads as a rush and would push Wisp out from under the tap.
		if (e.pointerType !== "mouse" || e.buttons !== 0) return;
		const body = this.position;
		const dx = body.x - point.x;
		const dy = body.y - point.y;
		const distance = Math.hypot(dx, dy);
		const approachSpeed = (this.#pointerV.x * dx + this.#pointerV.y * dy) / Math.max(1, distance);
		if (distance < this.#size * 1.1 && approachSpeed > 2400 && !this.#hovering && !this.#reduced) {
			this.react("surprised", 0.7);
			this.#hooks.onReact?.("startle");
			this.#driftX.kick((dx / distance) * 260);
			this.#driftY.kick((dy / distance) * 260);
		}
		if (this.#behaviour.kind !== "tag" && this.#chase.feed(distance, approachSpeed, now)) {
			this.#startTag(now);
		}
		// Circles drawn round Wisp make it dizzy (and it thinks that's hilarious).
		if (
			this.#circle.feed(-dx, -dy, now) &&
			!this.#reduced &&
			this.#hooks.phase() === "closed" &&
			(this.#behaviour.kind === "settle" ||
				this.#behaviour.kind === "look" ||
				this.#behaviour.kind === "meander" ||
				this.#behaviour.kind === "follow")
		) {
			this.#behaviour = { kind: "dizzy", until: now + 1.6, giggly: true };
			this.#spin.target += Math.PI * 2 * (random() < 0.5 ? 1 : -1);
			this.#wobble.kick(8);
			this.#hooks.onReact?.("dizzy");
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
		if (strokes.count >= 4) {
			strokes.count = 0;
			strokes.since = now;
			// Keep stroking and the giggles melt into a purr, eyes soft.
			const purring = now - this.#lastPet < PURR_WINDOW_S;
			this.#lastPet = now;
			if (purring) {
				this.react("happy", 2.4);
				this.#squash.kick(-1.2);
				this.#hooks.onReact?.("purr");
				// A purr is felt: warm rings through the page, and the light glows.
				const at = this.position;
				this.#habitat?.ring(at.x, at.y, 0.55);
				this.#habitat?.flash(0.45);
			} else {
				this.react("laugh", 1.8);
				this.#squash.kick(-2.5);
				this.#hooks.onReact?.("pet");
			}
		}
	}

	#onPress(e: PointerEvent) {
		if (e.button !== 0) return;
		this.#press = { start: { x: e.clientX, y: e.clientY }, at: this.#now(), id: e.pointerId };
		this.#squash.kick(-3);
		this.#wake();
		clearTimeout(this.#longPress);
		this.#longPress = setTimeout(() => {
			if (!this.#press || this.#behaviour.kind === "drag") return;
			this.#press = undefined;
			this.#suppressClick = true;
			this.#hooks.onLongPress?.();
		}, 700);
		const move = (ev: PointerEvent) => {
			if (!this.#press || ev.pointerId !== this.#press.id) return;
			const moved = Math.hypot(ev.clientX - this.#press.start.x, ev.clientY - this.#press.start.y);
			if (moved > 8 && this.#behaviour.kind !== "drag" && !this.#reduced) {
				clearTimeout(this.#longPress);
				// Held where it was grabbed, not re-centred under the finger.
				const grab = {
					x: this.#x.value - this.#press.start.x,
					y: this.#y.value - this.#press.start.y,
				};
				this.#behaviour = { kind: "drag", grab };
				// Carried somewhere by the visitor: that's its place now.
				this.#centred = false;
				// Critically damped and stiff: it stays under the finger (about 20ms
				// behind) with no overshoot, while its velocity still drives the lean.
				this.#x.stiffness = this.#y.stiffness = 2000;
				this.#x.damping = this.#y.damping = 89;
				this.#transientMood = { mood: "surprised", until: this.#now() + 0.5 };
				this.#hooks.onReact?.("grab");
				try {
					this.#el.button.setPointerCapture(ev.pointerId);
				} catch {
					// Capture is best effort.
				}
			}
		};
		window.addEventListener("pointermove", move, { passive: true });
		const done = () => {
			window.removeEventListener("pointermove", move);
			window.removeEventListener("pointerup", done);
			window.removeEventListener("pointercancel", done);
		};
		window.addEventListener("pointerup", done);
		window.addEventListener("pointercancel", done);
	}

	#onRelease(_e: PointerEvent) {
		this.#press = undefined;
		clearTimeout(this.#longPress);
		if (this.#behaviour.kind !== "drag") return;
		this.#suppressClick = true;
		this.#hooks.onCarry?.(null);
		this.#calmSprings();
		const vx = clamp(this.#pointerV.x, -2600, 2600);
		const vy = clamp(this.#pointerV.y, -2600, 2600);
		if (Math.hypot(vx, vy) > 300) {
			this.#behaviour = { kind: "thrown", vx, vy };
			this.#transientMood = { mood: "laugh", until: this.#now() + 1.2 };
			this.#hooks.onReact?.("throw");
		} else {
			this.#carrot = { x: this.#x.value, y: this.#y.value };
			this.#behaviour = { kind: "settle", until: this.#now() + 4 };
			if (this.#stage) this.#stage = { x: this.#x.value, y: this.#y.value };
			// Set down on something: Wisp sniffs it, and the controller asks about it.
			const p = this.#pointer;
			if (p && this.#hooks.onDrop?.(p)) {
				this.#feel("curious", 2.2);
				this.glint();
				this.#hooks.onReact?.("sniff");
			}
		}
	}

	#onScroll() {
		const now = this.#now();
		const y = window.scrollY;
		const dy = y - this.#scrollY;
		this.#scrollY = y;
		const dt = Math.max(0.016, now - this.#scrollAt);
		this.#scrollAt = now;
		const speed = Math.abs(dy) / dt;
		this.#scrollSpeed = mix(this.#scrollSpeed, speed, 0.3);
		this.#activity();
		if (this.#scrollSpeed > 20 && this.#scrollSpeed < 1800) this.#readingUntil = now + 5;
		// A fling: eyes wide for a moment, wheee (silently; the visitor is busy).
		if (
			this.#scrollSpeed > 3200 &&
			now - this.#lastFling > 8 &&
			!this.#reduced &&
			this.#hooks.phase() === "closed"
		) {
			this.#lastFling = now;
			this.#feel("excited", 1.1);
			this.#wobble.kick(5);
		}
		if (!this.#reduced && this.#behaviour.kind !== "drag") {
			// Floats with the page: a few pixels with the content, eased back when it stops.
			this.#scrollSway.feed(dy, now, window.innerHeight * 1.5);
		}
		this.#recheckAt = now + 0.45;
		if (this.#centred && Math.abs(y - this.#centredAtY) > 48) this.#leaveCentre();
	}

	/** The visitor started scrolling: step aside, to a perch (or the corner). */
	#leaveCentre() {
		if (!this.#centred) return;
		this.#centred = false;
		if (this.#hooks.phase() !== "closed") return;
		if (this.#reduced) this.#placeStill();
		else if (FREE.has(this.#behaviour.kind)) {
			this.#flyTo(this.#options.motion.roam ? this.#pickPerch("wander") : this.#corner(), 1.2);
		}
	}

	// ── Space ───────────────────────────────────────────────────────────────

	#obstacles(): Obstacle[] {
		const vw = window.innerWidth;
		const vh = window.innerHeight;
		const out: Obstacle[] = [];
		const own = [this.#el.root, this.#bubble].filter(Boolean) as HTMLElement[];
		for (const el of document.querySelectorAll<HTMLElement>(OBSTACLE_SELECTOR)) {
			if (own.some((o) => o.contains(el))) continue;
			const r = el.getBoundingClientRect();
			if (r.width < 4 || r.height < 4 || r.bottom < 0 || r.top > vh || r.right < 0 || r.left > vw) {
				continue;
			}
			if (r.width * r.height > vw * vh * 0.7) continue;
			const tag = el.tagName;
			const weight =
				tag === "NAV" || tag === "HEADER"
					? OBSTACLE_WEIGHTS.chrome
					: /^(A|BUTTON|INPUT|TEXTAREA|SELECT|LABEL)$/.test(tag) ||
						  el.getAttribute("role") === "button"
						? OBSTACLE_WEIGHTS.control
						: /^(IMG|VIDEO|CANVAS|FIGURE|TABLE)$/.test(tag)
							? OBSTACLE_WEIGHTS.media
							: OBSTACLE_WEIGHTS.text;
			out.push({ x: r.left, y: r.top, w: r.width, h: r.height, weight });
			if (out.length > 320) break;
		}
		return out;
	}

	#perchInput(mode: PerchMode, focus?: Rect) {
		const body = this.#size * 0.46;
		return {
			viewport: { w: window.innerWidth, h: window.innerHeight },
			size: body,
			obstacles: this.#obstacles(),
			current: { x: this.#x.target, y: this.#y.target },
			...(this.#pointer && { pointer: this.#pointer }),
			...(focus && { focus }),
			mode,
			insets: this.#insets(),
			random,
		};
	}

	/** The dock sits at the top on wide screens and at the bottom on phones. */
	#insets() {
		return window.innerWidth < 768
			? { top: 8, right: 4, bottom: 92, left: 4 }
			: { top: 76, right: 4, bottom: 8, left: 4 };
	}

	#bounds(): Bounds {
		return {
			viewport: { w: window.innerWidth, h: window.innerHeight },
			insets: this.#insets(),
			size: this.#size,
		};
	}

	#pickPerch(mode: PerchMode, focus?: Rect): Point {
		return choosePerch(this.#perchInput(mode, focus));
	}

	/** Where Wisp first appears: the bottom centre, above the phone's dock. */
	#centre(): Point {
		return {
			x: window.innerWidth / 2,
			y: window.innerHeight - this.#insets().bottom - this.#size * 0.5,
		};
	}

	/** The home corner: bottom right, clear of the phone's thumb zone. */
	#corner(): Point {
		const vw = window.innerWidth;
		const vh = window.innerHeight;
		return { x: vw - this.#size * 0.42, y: vh - this.#size * (vw < 640 ? 1.05 : 0.5) };
	}

	#placeStill() {
		const vw = window.innerWidth;
		const vh = window.innerHeight;
		const narrow = vw < 640;
		const spot = this.#centred
			? this.#centre()
			: { x: vw - this.#size * 0.42, y: vh - this.#size * (narrow ? 1.05 : 0.5) };
		this.#x.value = this.#x.target = this.#carrot.x = spot.x;
		this.#y.value = this.#y.target = this.#carrot.y = spot.y;
		this.#x.velocity = this.#y.velocity = 0;
		this.#behaviour =
			this.#hooks.phase() !== "closed" ? { kind: "stage" } : { kind: "settle", until: Infinity };
	}

	#flyTo(to: Point, duration?: number) {
		const from = { x: this.#x.value, y: this.#y.value };
		const dx = to.x - from.x;
		const dy = to.y - from.y;
		const distance = Math.hypot(dx, dy);
		// Curve the path: sideways bow plus a little lift, like a moth rather than a cursor.
		const bow = (random() - 0.5) * 0.6 * distance;
		const ctrl = {
			x: from.x + dx / 2 + (-dy / Math.max(1, distance)) * bow,
			y: from.y + dy / 2 + (dx / Math.max(1, distance)) * bow - Math.min(90, distance * 0.18),
		};
		const time = duration ?? clamp(0.7 + distance / (520 + this.#energy * 420), 0.8, 2.8);
		this.#squash.kick(-2.2); // anticipation
		this.#behaviour = {
			kind: "flight",
			from,
			ctrl,
			to,
			start: this.#now() + 0.12,
			duration: time,
		};
		this.#boredom = 0;
	}

	// ── Behaviour ───────────────────────────────────────────────────────────

	#reading(now: number) {
		return now < this.#readingUntil;
	}

	#chooseNext(now: number) {
		const reading = this.#reading(now);
		const visitorIdle = now - this.#lastActivity;
		if (this.#energy < 0.22) {
			this.#behaviour = { kind: "nap" };
			return;
		}
		if (
			now - this.#lastOfferCheck > 6 &&
			!reading &&
			visitorIdle > 2.2 &&
			now - this.#mountedAt > 9
		) {
			this.#lastOfferCheck = now;
			if (this.#hooks.onOfferMoment?.(this.#section)) {
				this.#transientMood = { mood: "curious", until: now + 6 };
				this.glint();
				this.#behaviour = { kind: "settle", until: now + 8 };
				return;
			}
		}
		// While centred, Wisp plays on the spot: it moves aside only when the visitor scrolls.
		const roam = this.#options.motion.roam && !this.#centred;
		if (reading && roam) {
			const here = perchCost(this.#perchInput("reading"), { x: this.#x.target, y: this.#y.target });
			if (here > 0.9) this.#flyTo(this.#pickPerch("reading"));
			else this.#behaviour = { kind: "settle", until: now + exponential(6, 3, 14, random) };
			return;
		}
		const pointerFresh = this.#pointer && now - this.#pointerAt < 2.5;
		const bias = ENERGY_BIAS[this.#options.motion.energy];
		const options: [number, () => void][] = [
			[roam ? 0.9 + this.#boredom : 0, () => this.#flyTo(this.#pickPerch("wander"))],
			[0.8, () => (this.#behaviour = { kind: "look", until: now + 2.4 })],
			[0.45 * this.#energy * bias, () => (this.#behaviour = { kind: "hop", until: now + 0.9 })],
			[
				0.22 * this.#energy * bias,
				() => {
					this.#spin.target += Math.PI * 2 * (random() < 0.5 ? 1 : -1);
					this.#transientMood = { mood: "happy", until: now + 1.3 };
					this.#behaviour = { kind: "spin", until: now + 1.1 };
				},
			],
			[0.35 * (1 - this.#energy), () => (this.#behaviour = { kind: "stretch", start: now })],
			[
				roam && pointerFresh && now - this.#lastApproach > 40 ? 0.6 : 0,
				() => {
					this.#lastApproach = now;
					this.#flyTo(this.#pickPerch("engaged"));
				},
			],
		];
		const plays = this.#play.weights({
			now,
			sinceMount: now - this.#mountedAt,
			idle: visitorIdle,
			reading,
			energy: this.#energy,
			bias,
			roam,
			playful: this.#options.motion.playful,
			pointer: this.#pointerState(now),
			known: this.#known,
		});
		for (const [play, weight] of Object.entries(plays) as [Play, number][]) {
			options.push([weight, () => this.#startPlay(play, now)]);
		}
		let pick = random() * options.reduce((sum, [w]) => sum + w, 0);
		for (const [weight, run] of options) {
			pick -= weight;
			if (pick <= 0) {
				run();
				return;
			}
		}
		this.#behaviour = { kind: "settle", until: now + 6 };
	}

	/** What a mouse pointer is doing: browsing calmly, resting, or nothing to play with. */
	#pointerState(now: number): "none" | "resting" | "browsing" {
		if (!this.#pointer || this.#pointerType !== "mouse") return "none";
		const age = now - this.#pointerAt;
		const speed = Math.hypot(this.#pointerV.x, this.#pointerV.y);
		if (age < 0.6) return speed > 60 && speed < 1400 ? "browsing" : "none";
		return age < 6 ? "resting" : "none";
	}

	#startPlay(play: Play, now: number) {
		this.#play.mark(play, now);
		switch (play) {
			case "meander":
				this.#behaviour = {
					kind: "meander",
					anchor: { ...this.#carrot },
					start: now,
					until: now + 5 + random() * 5,
					seed: random() * 100,
				};
				break;
			case "doodle":
				this.#behaviour = {
					kind: "doodle",
					center: { ...this.#carrot },
					start: now,
					duration: 2.6,
					dir: random() < 0.5 ? 1 : -1,
				};
				this.#feel("happy", 1.4);
				break;
			case "sigh":
				this.#behaviour = { kind: "sigh", start: now };
				this.#hooks.onReact?.("sigh");
				break;
			case "follow": {
				// Keep to the side Wisp is already on, so it never crosses the pointer.
				const side = (this.#pointer?.x ?? 0) > this.position.x ? -1 : 1;
				this.#behaviour = { kind: "follow", until: now + 3 + random() * 3, side };
				this.#feel("curious", 1.6);
				this.glint();
				break;
			}
			case "peek": {
				const here = this.position;
				const side = here.x > window.innerWidth / 2 ? "right" : "left";
				this.#behaviour = {
					kind: "peek",
					from: { ...this.#carrot },
					spot: peekSpot(this.#bounds(), side, here.y),
					side,
					start: now,
					popAt: now + 2.8 + random() * 1.8,
				};
				this.#feel("shy", 3.2);
				this.#squash.kick(-2);
				break;
			}
			case "beckon":
				this.#behaviour = { kind: "beckon", start: now, hops: 0 };
				this.#feel("happy", 1.8);
				this.#look = "visitor";
				this.#glanceAt = now + 1.8;
				this.glint();
				break;
		}
	}

	/** A play is over: rest here, and step aside soon if it ended over content. */
	#endPlay(now: number) {
		this.#behaviour = { kind: "settle", until: now + exponential(5, 2, 10, random) };
		this.#recheckAt = now + 0.8;
	}

	#calmSprings() {
		this.#x.stiffness = this.#y.stiffness = 26;
		this.#x.damping = this.#y.damping = 8.5;
	}

	/** Chased round the page: Wisp plays tag, slipping away from the pointer for a few seconds. */
	#startTag(now: number) {
		if (!FREE.has(this.#behaviour.kind) || this.#reduced || this.#hooks.phase() !== "closed")
			return;
		if (!this.#options.motion.playful || !this.#options.motion.roam) return;
		this.#centred = false;
		this.#behaviour = { kind: "tag", until: now + 8, nextDodge: now, dodges: 0 };
		this.#x.stiffness = this.#y.stiffness = 75;
		this.#x.damping = this.#y.damping = 13;
		this.#feel("laugh", 1.6);
		this.glint();
		this.#hooks.onReact?.("tag");
	}

	#endTag(now: number, caught: boolean) {
		this.#calmSprings();
		this.#endPlay(now);
		if (!caught) {
			this.#feel("happy", 1.2);
			return;
		}
		// Caught! A delighted bounce.
		this.#feel("laugh", 2.2);
		this.glint();
		this.#driftY.kick(-260);
		this.#squash.kick(-3);
		this.#hooks.onReact?.("caught");
	}

	#updateBehaviour(now: number, dt: number) {
		const b = this.#behaviour;
		const talking = this.#hooks.phase() !== "closed";
		if (
			talking &&
			b.kind !== "flight" &&
			b.kind !== "drag" &&
			b.kind !== "thrown" &&
			b.kind !== "orbit"
		) {
			if (b.kind === "tag") this.#calmSprings();
			if (b.kind !== "stage") this.#behaviour = { kind: "stage" };
		}
		switch (b.kind) {
			case "enter":
				break;
			case "flight": {
				const t = clamp((now - b.start) / b.duration, 0, 1);
				const e = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
				const u = 1 - e;
				this.#carrot = {
					x: u * u * b.from.x + 2 * u * e * b.ctrl.x + e * e * b.to.x,
					y: u * u * b.from.y + 2 * u * e * b.ctrl.y + e * e * b.to.y,
				};
				if (t >= 1) {
					// Landing follows through on the way it arrived: coming down it
					// squashes, coming up it stretches on, sideways it settles a little.
					const tx = b.to.x - b.ctrl.x;
					const ty = b.to.y - b.ctrl.y;
					const down = ty / Math.max(1, Math.hypot(tx, ty));
					this.#squash.kick(-2.6 * down - 0.8 * (1 - Math.abs(down)));
					// A real journey ends in a ring of light where Wisp touches down.
					const far = Math.hypot(b.to.x - b.from.x, b.to.y - b.from.y);
					if (far > 160) this.#habitat?.ring(b.to.x, b.to.y, clamp(far / 700, 0.4, 1));
					if (talking) this.#behaviour = { kind: "stage" };
					else this.#behaviour = { kind: "settle", until: now + exponential(9, 4, 22, random) };
				}
				break;
			}
			case "settle":
				if (!talking && now > b.until && !this.#reduced) this.#chooseNext(now);
				if (!talking && this.#reduced && this.#energy < 0.22) this.#behaviour = { kind: "nap" };
				break;
			case "look":
				if (now > b.until)
					this.#behaviour = { kind: "settle", until: now + exponential(7, 3, 16, random) };
				break;
			case "hop": {
				const t = 1 - (b.until - now) / 0.9;
				if (t < 0.05) this.#squash.target = 0.82;
				else if (t < 0.12) {
					this.#squash.target = 1;
					this.#driftY.kick(-120 * dt * 60);
				} else this.#squash.target = 1;
				if (now > b.until)
					this.#behaviour = { kind: "settle", until: now + exponential(7, 3, 16, random) };
				break;
			}
			case "spin":
				if (now > b.until)
					this.#behaviour = { kind: "settle", until: now + exponential(8, 4, 18, random) };
				break;
			case "awaken": {
				const t = now - b.start;
				// A sleepy sway while the lids lift, a slow blink, then the big stretch.
				this.#transientMood = { mood: "sleepy", until: now + 0.1 };
				if (t > 0.8) {
					this.#blinkStart = now;
					this.#glintStart = now;
					this.#behaviour = { kind: "stretch", start: now };
				}
				break;
			}
			case "stretch": {
				const t = now - b.start;
				this.#squash.target = t < 0.5 ? 1.22 : t < 0.9 ? 0.9 : 1;
				this.#transientMood = { mood: "sleepy", until: now + 0.1 };
				this.#mouth = Math.max(this.#mouth, t < 0.9 ? 0.55 : 0);
				if (t > 1.3) {
					this.#fromEmber = false;
					this.#behaviour = { kind: "settle", until: now + exponential(6, 3, 14, random) };
				}
				break;
			}
			case "nap":
				if (now - this.#lastActivity < 0.5 || talking) this.#wake();
				break;
			case "drag":
				this.#carrot = { x: this.#x.target, y: this.#y.target };
				break;
			case "thrown": {
				const vw = window.innerWidth;
				const vh = window.innerHeight;
				const r = this.#size * 0.22;
				let { vx, vy } = b;
				let x = this.#x.value + vx * dt;
				let y = this.#y.value + vy * dt;
				const bumped = x < r || x > vw - r || y < r || y > vh - r;
				if (bumped && Math.hypot(vx, vy) > 520) this.#hooks.onReact?.("land");
				if (x < r || x > vw - r) {
					vx = -vx * 0.62;
					x = clamp(x, r, vw - r);
					this.#squash.kick(4);
				}
				if (y < r || y > vh - r) {
					vy = -vy * 0.62;
					y = clamp(y, r, vh - r);
					this.#squash.kick(-4);
				}
				const damping = Math.exp(-1.7 * dt);
				b.vx = vx * damping;
				b.vy = vy * damping;
				this.#x.value = this.#x.target = this.#carrot.x = x;
				this.#y.value = this.#y.target = this.#carrot.y = y;
				this.#x.velocity = b.vx;
				this.#y.velocity = b.vy;
				if (Math.hypot(b.vx, b.vy) < 60) {
					this.#behaviour = { kind: "dizzy", until: now + 1.2 };
					this.#wobble.kick(8);
				}
				break;
			}
			case "dizzy":
				this.#transientMood = { mood: b.giggly ? "laugh" : "surprised", until: now + 0.1 };
				if (now > b.until) {
					if (talking) {
						this.#stage = { x: this.#x.value, y: this.#y.value };
						this.#behaviour = { kind: "stage" };
					} else {
						const here = perchCost(this.#perchInput("wander"), {
							x: this.#x.value,
							y: this.#y.value,
						});
						if (here > 0.6) this.#flyTo(this.#pickPerch("wander"));
						else this.#behaviour = { kind: "settle", until: now + 6 };
					}
				}
				break;
			case "meander": {
				// A lazy float around the perch, easing in and out so it starts and ends at rest.
				const t = now - b.start;
				const fade = clamp(Math.min(t, b.until - now) / 1.2, 0, 1);
				this.#carrot = {
					x: b.anchor.x + wander(t * 0.2, b.seed) * this.#size * 0.9 * fade,
					y: b.anchor.y + wander(t * 0.17, b.seed + 7) * this.#size * 0.5 * fade,
				};
				if (now > b.until) this.#endPlay(now);
				break;
			}
			case "doodle": {
				// A small figure-eight, eyes leading the way.
				const t = clamp((now - b.start) / b.duration, 0, 1);
				const a = easeInOut(t) * Math.PI * 2 * b.dir;
				const r = this.#size * 0.32;
				this.#carrot = {
					x: b.center.x + Math.sin(a) * r,
					y: b.center.y + Math.sin(a * 2) * r * 0.4,
				};
				this.#look = {
					x: this.#carrot.x + Math.cos(a) * b.dir * 220,
					y: this.#carrot.y + Math.cos(a * 2) * 90,
				};
				this.#glanceAt = now + 0.3;
				if (t >= 1) this.#endPlay(now);
				break;
			}
			case "sigh": {
				// Inhale (taller), then a long slump with a little open mouth.
				const t = now - b.start;
				this.#squash.target = t < 0.45 ? 1.12 : t < 1.4 ? 0.92 : 1;
				this.#transientMood = { mood: "bored", until: now + 0.8 };
				this.#mouth = Math.max(this.#mouth, t > 0.45 && t < 1.2 ? 0.22 : 0);
				if (t > 1.8) this.#endPlay(now);
				break;
			}
			case "follow": {
				const p = this.#pointer;
				const fresh = now - this.#pointerAt < 0.15;
				const fast = fresh && Math.hypot(this.#pointerV.x, this.#pointerV.y) > 2200;
				const spot =
					p && followSpot(this.#bounds(), p, fresh ? this.#pointerV : { x: 0, y: 0 }, b.side);
				if (
					!p ||
					!spot ||
					now > b.until ||
					now - this.#pointerAt > 1.6 ||
					fast ||
					this.#hovering ||
					this.#reading(now)
				) {
					// Too quick to keep up with: a startled blink, then back to its own business.
					if (fast) this.#feel("surprised", 0.6);
					this.#endPlay(now);
					break;
				}
				this.#carrot = spot;
				this.#look = p;
				this.#glanceAt = now + 0.5;
				break;
			}
			case "tag": {
				const p = this.#pointer;
				if (!p || now > b.until || now - this.#pointerAt > 2.5) {
					this.#endTag(now, false);
					break;
				}
				this.#look = "pointer";
				this.#glanceAt = now + 0.5;
				const here = this.position;
				if (now >= b.nextDodge && Math.hypot(p.x - here.x, p.y - here.y) < this.#size * 1.25) {
					// Slip away, a little slower each time, so a determined visitor can win.
					this.#carrot = dodgeSpot(this.#bounds(), here, p);
					b.dodges++;
					b.nextDodge = now + 0.28 + b.dodges * 0.07;
					this.#squash.kick(-2);
					this.#wobble.kick(4);
					this.#feel(b.dodges % 3 === 0 ? "laugh" : "happy", 0.8);
					if (b.dodges % 3 === 0) this.#hooks.onReact?.("tag");
				}
				break;
			}
			case "peek": {
				const t = now - b.start;
				const e = easeInOut(clamp(t / 1.1, 0, 1));
				this.#carrot = { x: mix(b.from.x, b.spot.x, e), y: mix(b.from.y, b.spot.y, e) };
				this.#look = { x: window.innerWidth / 2, y: b.spot.y };
				this.#glanceAt = now + 0.5;
				const p = this.#pointer;
				const found =
					t > 1.4 &&
					!!p &&
					now - this.#pointerAt < 0.5 &&
					Math.hypot(p.x - b.spot.x, p.y - b.spot.y) < this.#size * 1.8;
				if (now > b.popAt || found) {
					// Peekaboo! Pop back out into the page.
					this.#feel(found ? "laugh" : "happy", 1.8);
					this.glint();
					this.#squash.kick(-3);
					this.#driftX.kick((b.side === "right" ? -1 : 1) * 260);
					this.#hooks.onReact?.("peek");
					this.#flyTo(this.#pickPerch("wander"), 1);
				}
				break;
			}
			case "flip": {
				// Crouch (held still), then a smooth arc up and down with one
				// whole turn at the top of it.
				const p = clamp((now - b.start - FLIP.crouch) / FLIP.air, 0, 1);
				if (p > 0 && !b.up) {
					// Take off: stretch, light up.
					b.up = true;
					this.#squash.kick(4);
					this.#feel("excited", 1.6);
					this.glint();
				}
				this.#driftY.value = -Math.min(64, this.#size * 0.95) * Math.sin(Math.PI * p);
				this.#spin.value =
					b.base + Math.PI * 2 * b.dir * (p < 0.5 ? 4 * p ** 3 : 1 - (2 - 2 * p) ** 3 / 2);
				this.#driftY.velocity = this.#spin.velocity = 0;
				if (p < 1) break;
				// Touchdown, and a little happy bounce.
				this.greet();
				this.#endPlay(now);
				break;
			}
			case "beckon": {
				// Two little hops and a wiggle, facing the visitor: "hey, over here!"
				// The second hop is a flip.
				const t = now - b.start;
				if (b.hops === 0 && t > 0.05) {
					b.hops = 1;
					this.#driftY.kick(-330);
					this.#squash.kick(-3);
				} else if (b.hops === 1 && t > 0.55) {
					b.hops = 2;
					this.#driftY.kick(-420);
					this.#squash.kick(-2.6);
					this.#spin.target += Math.PI * 2 * (this.position.x > window.innerWidth / 2 ? 1 : -1);
				}
				this.#look = "visitor";
				if (t > 1.5) this.#endPlay(now);
				break;
			}
			case "stage":
				if (!talking) this.#behaviour = { kind: "settle", until: now + 3 };
				else if (this.#stage) this.#carrot = this.#stage;
				break;
			case "orbit": {
				const t = clamp((now - b.start) / b.duration, 0, 1);
				const e = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
				const angle = b.a0 + e * Math.PI * 2 * b.dir;
				// Glide from wherever Wisp was onto the loop during the first quarter.
				const r = mix(clamp(b.r0, 0.6, 3), 1, clamp(t / 0.28, 0, 1));
				this.#carrot = {
					x: b.center.x + Math.cos(angle) * b.rx * r,
					y: b.center.y + Math.sin(angle) * b.ry * r,
				};
				this.#look = b.center;
				if (t >= 1) {
					this.#x.stiffness = this.#y.stiffness = 26;
					this.#x.damping = this.#y.damping = 8.5;
					b.resolve();
					const perch = choosePerch(this.#perchInput("offer", b.focus));
					const to = { x: perch.x, y: perch.y };
					if (talking) this.#stage = to;
					this.#flyTo(to, 0.8);
				}
				break;
			}
		}

		// Content moved under Wisp (scroll, layout): step aside if it now covers something.
		if (
			now > this.#recheckAt &&
			this.#recheckAt > 0 &&
			!this.#reduced &&
			(this.#behaviour.kind === "settle" ||
				this.#behaviour.kind === "look" ||
				this.#behaviour.kind === "nap" ||
				this.#behaviour.kind === "stage")
		) {
			this.#recheckAt = 0;
			if (talking) {
				// A new page or a scroll can slide content under the stage mid-conversation.
				const input = this.#perchInput("talking");
				const here = perchCost(input, { x: this.#x.target, y: this.#y.target });
				if (here > 1.2) {
					const next = choosePerch(input);
					// Only move for a clearly better spot, so a crowded phone screen doesn't cause hopping.
					if (here - next.cost > 0.6) {
						this.#stage = { x: next.x, y: next.y };
						this.#flyTo(this.#stage, 0.9);
					}
				}
			} else if (!this.#centred) {
				const mode = this.#reading(now) ? "reading" : "wander";
				const here = perchCost(this.#perchInput(mode), { x: this.#x.target, y: this.#y.target });
				if (here > 1.1) this.#flyTo(this.#pickPerch(mode));
			}
		}
	}

	// ── Frame ───────────────────────────────────────────────────────────────

	#frame = (ms: number) => {
		if (this.#disposed) return;
		this.#raf = requestAnimationFrame(this.#frame);
		const now = ms / 1000;

		const phase = this.#hooks.phase();
		const talking = phase !== "closed";
		const napping = this.#behaviour.kind === "nap";
		// Slow drifts (a meander, the breath) look smooth at the idle rate; real motion gets 60.
		const moving =
			Math.hypot(this.#x.velocity, this.#y.velocity) > 30 || this.#behaviour.kind === "flight";
		const fps = this.#reduced
			? 20
			: napping
				? 20
				: talking || moving || this.#hovering
					? 60
					: this.#lowPower
						? 24
						: 40;
		const frameDt = now - this.#lastRender;
		if (frameDt < 1 / fps - 0.004) return;
		this.#lastRender = now;
		const step = Math.min(0.05, frameDt);
		this.#time += step * (this.#reduced ? 0.4 : 1);
		this.#update(now, step, phase);
	};

	#update(now: number, dt: number, phase: WispPhase) {
		const talking = phase !== "closed";
		const idleFor = now - this.#lastActivity;

		// Drives.
		const awake = talking ? 0.95 : idleFor > 70 ? 0.12 : idleFor > 35 ? 0.4 : 0.78;
		// Small hours: even awake, Wisp runs a little lower (but perks up to talk).
		const energyTarget = awake * (1 - this.#drowsy * (talking ? 0.3 : 1));
		this.#energy = approach(this.#energy, energyTarget, idleFor > 35 && !talking ? 0.05 : 0.6, dt);
		this.#boredom = Math.min(2, this.#boredom + dt * 0.02);

		if (talking) this.#known = true;
		this.#checkLinger(now, talking);
		this.#checkInterest(now, talking);
		this.#updateBehaviour(now, dt);

		// Mood.
		const sessionMood = this.#hooks.mood();
		let mood: Face =
			this.#transientMood && now < this.#transientMood.until
				? this.#transientMood.mood
				: sessionMood;
		if (!talking && mood === "neutral" && this.#hovering) mood = "happy";
		// Nobody has played for a while: the lids droop and the glow dims, before the nap.
		if (!talking && mood === "neutral" && boredom(idleFor) > 0.35) mood = "bored";
		if (this.#behaviour.kind === "nap") mood = "sleepy";
		// A face that holds for a quarter second is a new expression (and gets a blip).
		if (mood === this.#face) this.#faceNext = mood;
		else if (mood !== this.#faceNext) {
			this.#faceNext = mood;
			this.#faceNextAt = now;
		} else if (now - this.#faceNextAt > 0.25) {
			this.#face = mood;
			this.#hooks.onFace?.(mood);
		}
		const expression = { ...EXPRESSIONS[mood] };
		if (phase === "listening" || phase === "hearing") {
			expression.energy = Math.max(expression.energy, 0.85);
			expression.happy = 0;
		}
		if (phase === "thinking") {
			expression.swirl = 1;
			expression.happy = 0;
		}
		// Lids: worried and sad droop, focus narrows, listening softens.
		const browTarget =
			phase === "thinking"
				? 0.32
				: mood === "sad"
					? -0.7
					: mood === "shy"
						? -0.3
						: mood === "bored"
							? 0.12
							: phase === "listening" || phase === "hearing"
								? -0.12
								: mood === "proud"
									? 0.12
									: 0;
		this.#brow = approach(this.#brow, browTarget, 5, dt);
		this.#think = approach(this.#think, phase === "thinking" ? 1 : 0, 3, dt);
		this.#wakeGlow = approach(this.#wakeGlow, phase === "waking" ? 1 : 0, 6, dt);
		this.#hear = approach(this.#hear, phase === "hearing" ? 1 : 0, 5, dt);
		this.#speak = approach(this.#speak, phase === "speaking" ? 1 : 0, 4, dt);
		if (phase !== this.#glowPhase) {
			this.#enterPhase(phase, this.#glowPhase);
			this.#glowPhase = phase;
		}
		const load = this.#hooks.voiceLoad?.() ?? null;
		this.#gathering = approach(this.#gathering, load === null ? 0 : 1, 2, dt);
		if (load !== null) this.#gather = approach(this.#gather, load, 4, dt);
		const k = 1 - Math.exp(-dt * 7);
		for (const key of Object.keys(expression) as (keyof Expression)[]) {
			this.#expr[key] += (expression[key] - this.#expr[key]) * k;
		}

		// Palette.
		const tint =
			mood === "neutral" || (mood === "sleepy" && this.#fromEmber)
				? "rest"
				: (FACE_PALETTE[mood] ?? mood);
		const paletteKey =
			this.#behaviour.kind === "nap"
				? "sleepy"
				: phase === "listening" ||
					  phase === "hearing" ||
					  phase === "thinking" ||
					  phase === "speaking"
					? tint !== "rest" && phase === "speaking"
						? tint
						: phase
					: tint;
		const palette = this.#palettes[paletteKey as PaletteKey] ?? this.#palettes.rest;
		const kc = 1 - Math.exp(-dt * 3);
		for (let i = 0; i < 3; i++) {
			this.#accentShown[i]! += (this.#accent[i]! - this.#accentShown[i]!) * kc;
			this.#colorA[i]! += (palette.a[i]! - this.#colorA[i]!) * kc;
			this.#colorB[i]! += (palette.b[i]! - this.#colorB[i]!) * kc;
		}

		// Audio coupling.
		const out = this.#hooks.outputLevel();
		const input = this.#hooks.inputLevel();
		this.#level = approach(this.#level, out, out > this.#level ? 30 : 9, dt);
		this.#inLevel = approach(this.#inLevel, input, input > this.#inLevel ? 25 : 6, dt);
		const listening =
			phase === "listening" || phase === "hearing" ? 1 : this.#anticipating ? 0.45 : 0;
		this.#listen = approach(this.#listen, listening, 5, dt);
		// The mouth follows the speech itself: quick to open, a little slower to close, like a jaw.
		const shape =
			phase === "speaking" ? (this.#hooks.mouthShape?.() ?? CLOSED_MOUTH) : CLOSED_MOUTH;
		const mouthTarget = this.#reduced ? shape.open * 0.6 : shape.open;
		this.#mouth = approach(this.#mouth, mouthTarget, mouthTarget > this.#mouth ? 34 : 16, dt);
		if (mouthTarget > 0.05) this.#mouthWidth = approach(this.#mouthWidth, shape.width, 18, dt);
		else this.#mouthWidth = approach(this.#mouthWidth, 0.5, 6, dt);
		this.#hiss = approach(this.#hiss, shape.hiss, 20, dt);
		// A new syllable: the jaw drops, and the whole body gives a small bounce.
		const syllable = mouthTarget - this.#mouthWas > 0.22 && mouthTarget > 0.35;
		this.#mouthWas = mouthTarget;
		const kind = this.#behaviour.kind;
		const sleepTarget = kind === "nap" ? 1 : kind === "awaken" ? 0.3 : 0;
		// Waking from the ember is brisk; dozing off and waking from a nap are slow.
		this.#sleep = approach(this.#sleep, sleepTarget, kind === "awaken" ? 3 : 1.5, dt);

		// Body physics.
		const calm = this.#reduced ? 1 : 0;
		const hover = calm ? 0 : 1;
		const wanderAmp =
			(4 + 6 * this.#energy) *
			hover *
			Math.sqrt(ENERGY_BIAS[this.#options.motion.energy]) *
			(this.#behaviour.kind === "nap" ? 0.4 : 1) *
			// In conversation Wisp floats more calmly, so its words are easy to read.
			(talking ? 0.45 : 1);
		const bob = wander(this.#time * 0.35, 1) * wanderAmp;
		const sway = wander(this.#time * 0.25, 7) * wanderAmp * 0.7;
		if (this.#behaviour.kind !== "thrown" && this.#behaviour.kind !== "drag") {
			this.#x.target = this.#carrot.x + sway;
			this.#y.target = this.#carrot.y + bob;
		}
		if (this.#behaviour.kind !== "thrown") {
			this.#x.step(dt);
			this.#y.step(dt);
		}
		this.#driftX.step(dt);
		this.#driftY.step(dt);
		this.#driftX.value = clamp(this.#driftX.value, -70, 70);
		this.#driftY.value = clamp(this.#driftY.value, -70, 70);
		this.#scrollSway.step(dt, now);

		const vx = this.#x.velocity + this.#driftX.velocity;
		const vy = this.#y.velocity + this.#driftY.velocity;
		const speed = Math.hypot(vx, vy);
		const breathRate = this.#behaviour.kind === "nap" ? 0.18 : 0.28 + this.#energy * 0.12;
		// Listening, Wisp draws in a little with every sound the visitor makes.
		const breath =
			Math.sin(this.#time * Math.PI * 2 * breathRate) *
				(this.#behaviour.kind === "nap" ? 0.035 : 0.02) *
				hover +
			this.#listen * this.#inLevel * 0.035 * hover;
		if (
			this.#behaviour.kind !== "hop" &&
			this.#behaviour.kind !== "stretch" &&
			this.#behaviour.kind !== "sigh"
		) {
			const stretchTarget = 1 + clamp(Math.abs(vy) * 0.00035 - Math.abs(vx) * 0.00012, -0.14, 0.2);
			this.#squash.target = this.#behaviour.kind === "nap" ? 0.96 : stretchTarget;
		}
		if (syllable && !calm) this.#squash.velocity += 0.9 + 0.6 * this.#mouth;
		this.#squash.step(dt);
		const sy = clamp(this.#squash.value, 0.7, 1.35);
		const sx = 1 / Math.sqrt(sy);

		let lean = clamp(vx * 0.0007, -0.38, 0.38);
		if (mood === "curious") lean += 0.14 * Math.sin(this.#time * 0.6 + 1);
		// Listening: the head tilts slowly from side to side, like someone paying attention.
		if (phase === "listening" || phase === "hearing") {
			lean += (0.07 + 0.08 * this.#inLevel) * Math.sin(this.#time * 0.9);
		}
		if (this.#behaviour.kind === "nap") lean = 0.18;
		if (this.#behaviour.kind === "dizzy") lean += Math.sin(this.#time * 11) * 0.25;
		const b = this.#behaviour;
		// Peeking round the edge leans in towards the page; a beckon wiggles.
		if (b.kind === "peek" && now - b.start > 0.8) lean = b.side === "right" ? 0.24 : -0.24;
		if (b.kind === "beckon") {
			const t = now - b.start;
			lean += Math.sin(t * 15) * 0.22 * Math.max(0, 1 - t / 1.5);
		}
		this.#tilt.target = lean * hover;
		this.#tilt.step(dt);
		this.#cock.step(dt);
		this.#spin.step(dt);
		this.#wobble.target = this.#expr.wobble * hover;
		this.#wobble.step(dt);

		// Eyes: blinks and glances.
		if (now > this.#blinkAt) {
			this.#blinkStart = now;
			const next = nextBlink(random, this.#energy);
			this.#blinkAt = now + (this.#doubleBlink ? 0.22 : next.delay);
			this.#doubleBlink = !this.#doubleBlink && next.double;
		}
		// A new moment in the conversation turns the eyes at once (thinking looks up and away).
		if (phase !== this.#lookPhase) {
			this.#lookPhase = phase;
			this.#glanceAt = now;
		}
		if (now > this.#glanceAt) this.#chooseLook(now, phase);
		const gaze = this.#gazeVector(phase);
		this.#gazeX.target = gaze.x;
		this.#gazeY.target = gaze.y;
		this.#gazeX.step(dt);
		this.#gazeY.step(dt);
		const lid = blinkLid(now - this.#blinkStart);

		// Write the frame.
		const pos = this.position;
		const { root, glass, zzz } = this.#el;
		const half = this.#size / 2;
		root.style.transform = `translate3d(${(pos.x - half).toFixed(1)}px, ${(pos.y - half).toFixed(1)}px, 0)`;
		const tilt = this.#tilt.value + this.#spin.value + this.#cock.value;
		glass.style.transform = `rotate(${(-tilt).toFixed(3)}rad) scale(${(sx * (1 + breath)).toFixed(3)}, ${(sy * (1 + breath)).toFixed(3)})`;
		zzz.dataset.on = this.#behaviour.kind === "nap" ? "true" : "false";
		root.dataset.phase = phase;
		// Captions are part of Wisp: placed from the same position, in the same frame.
		if (this.#bubble) this.#placeBubble(pos);

		// The heart keeps time.
		const flowSpeed = clamp(speed / 1100, 0, 1);
		const excite = Math.max(this.#expr.surprise, this.#expr.happy * 0.6, this.#level);
		const bpm = 54 + 40 * this.#energy + 45 * excite - 16 * this.#sleep;
		this.#beatPhase = (this.#beatPhase + (dt * bpm) / 60) % 1;
		const beat = calm ? 0 : heartbeat(this.#beatPhase);
		const radius = this.#size * 0.2;
		const reach = radius * (0.62 + 0.9 * flowSpeed);
		const pointer = this.#pointer && now - this.#pointerAt < 2 ? this.#pointer : null;
		this.#habitat?.frame({
			now,
			dt,
			x: pos.x,
			y: pos.y,
			vx,
			vy,
			radius,
			tip: {
				x: pos.x - (speed > 1 ? vx / speed : 0) * reach,
				y: pos.y - (speed > 1 ? vy / speed : 1) * reach,
			},
			energy: this.#expr.energy * (0.6 + 0.4 * this.#energy),
			level: this.#level + (syllable ? 0.25 : 0),
			voice: this.#inLevel * this.#listen,
			sleep: this.#sleep,
			beat,
			napping: kind === "nap",
			dark: this.#dark > 0.5,
			colorA: this.#colorA,
			colorB: this.#colorB,
			accent: this.#accentShown,
			pointer,
		});

		const glint = clamp((now - this.#glintStart) / 0.7, 0, 1);
		const uniforms: WispUniforms = {
			time: this.#time,
			dark: this.#dark,
			accent: this.#accentShown,
			colorA: this.#colorA,
			colorB: this.#colorB,
			squash: [sx, sy],
			tilt,
			wobble: this.#wobble.value + Math.min(0.6, speed * 0.0006),
			breath,
			gaze: [this.#gazeX.value, this.#gazeY.value],
			open: this.#expr.open * lid,
			happy: this.#expr.happy * (lid < 0.5 ? 0 : 1),
			surprise: this.#expr.surprise,
			mouth: this.#mouth,
			mouthWidth: this.#mouthWidth,
			hiss: this.#hiss,
			smile:
				this.#expr.smile * (1 - Math.min(1, this.#mouth * 1.5)) +
				(phase === "speaking" ? this.#expr.happy * 0.4 : 0),
			brow: this.#brow,
			think: this.#think,
			gather: this.#gather,
			gathering: this.#gathering,
			energy: this.#expr.energy * (0.6 + 0.4 * this.#energy),
			swirl: this.#expr.swirl,
			level: this.#level,
			listen: this.#listen,
			inLevel: this.#inLevel,
			sleep: this.#sleep,
			glint: glint > 0 && glint < 1 ? glint : 0,
			calm,
			beat,
			wake: this.#wakeGlow,
			hear: this.#hear,
			speak: this.#speak,
			facing: Math.atan2(
				pos.y - (pointer?.y ?? window.innerHeight / 2),
				(pointer?.x ?? window.innerWidth / 2) - pos.x,
			),
		};
		if (this.#renderer && !this.#renderer.lost) this.#renderer.render(uniforms);
		else this.#renderFallback(uniforms);
	}

	#chooseLook(now: number, phase: WispPhase) {
		this.#glanceAt = now + nextGlance(random, this.#energy);
		const pointerFresh = this.#pointer && now - this.#pointerAt < 3;
		if (phase === "thinking") {
			const side = random() < 0.5 ? -1 : 1;
			const here = this.position;
			this.#look = { x: here.x + side * 200, y: here.y - 180 };
			return;
		}
		if (phase !== "closed") {
			// Mostly at the visitor; sometimes following the pointer.
			this.#look = random() < 0.65 || !pointerFresh ? "visitor" : "pointer";
			return;
		}
		if (this.#behaviour.kind === "look") {
			const vw = window.innerWidth;
			const vh = window.innerHeight;
			this.#look = { x: random() * vw, y: random() * vh * 0.8 };
			this.#glanceAt = now + 0.35 + random() * 0.4;
			return;
		}
		if (this.#readAlong(now)) return;
		// A moving pointer is the most interesting thing on the page: the eyes follow it
		// (smooth pursuit), with the odd glance at the visitor or somewhere else.
		const r = random();
		if (pointerFresh && r < 0.88) this.#look = "pointer";
		else if (r < 0.95) this.#look = "visitor";
		else this.#look = { x: random() * window.innerWidth, y: random() * window.innerHeight };
	}

	/**
	 * The visitor stopped to read (no scrolling, no pointer for a few seconds):
	 * Wisp reads along, its eyes sweeping line by line across the text beside
	 * it, with a little nod at the end of a paragraph. Stops the moment the
	 * visitor moves, and gives way to dozing once they've been away a while.
	 */
	#readAlong(now: number): boolean {
		const idle = now - this.#lastActivity;
		if (this.#behaviour.kind !== "settle" || idle < 4 || idle > 32 || this.#reduced) {
			this.#readLine = undefined;
			return false;
		}
		const here = this.position;
		// The text is towards the middle of the page, whichever side Wisp sits on.
		const toward = here.x > window.innerWidth / 2 ? -1 : 1;
		const near = here.x + toward * 110;
		const far = here.x + toward * 400;
		const from = Math.min(near, far);
		const to = Math.max(near, far);
		const line = this.#readLine ?? { n: 0, step: 0 };
		const steps = 4;
		this.#look = {
			x: from + ((to - from) * line.step) / (steps - 1),
			y: here.y - 50 + line.n * 22,
		};
		line.step++;
		let pause = 0.2 + random() * 0.14;
		if (line.step >= steps) {
			line.step = 0;
			line.n++;
			pause = 0.32;
			if (line.n >= 5) {
				line.n = 0;
				pause = 1.4 + random() * 1.2;
				if (random() < 0.6) this.nod();
			}
		}
		this.#readLine = line;
		this.#glanceAt = now + pause;
		return true;
	}

	#gazeVector(phase: WispPhase): Point {
		if (this.#behaviour.kind === "nap") return { x: 0, y: -0.4 };
		// Thinking looks up and away, even with the pointer still resting on Wisp after a tap.
		if (phase === "thinking" && typeof this.#look === "object") return this.#toGaze(this.#look);
		if (this.#hovering && this.#pointer) {
			return this.#toGaze(this.#pointer);
		}
		// A pointer on the move wins over everything but a show-and-tell: eyes track it live.
		const pointer = this.#pointer;
		const age = this.#now() - this.#pointerAt;
		const busy = this.#behaviour.kind === "orbit" || this.#behaviour.kind === "drag";
		if (
			pointer &&
			phase !== "thinking" &&
			!busy &&
			(age < 0.4 || (this.#look === "pointer" && age < 4))
		) {
			return this.#toGaze(pointer);
		}
		if (this.#look === "visitor" || this.#look === "pointer") {
			// Micro-saccades keep a steady gaze alive.
			return {
				x: wander(this.#time * 1.7, 3) * 0.06,
				y: wander(this.#time * 1.5, 5) * 0.05 + (phase === "speaking" ? 0.02 : 0),
			};
		}
		return this.#toGaze(this.#look);
	}

	#toGaze(point: Point): Point {
		const here = this.position;
		const dx = point.x - here.x;
		const dy = point.y - here.y;
		const distance = Math.hypot(dx, dy);
		const reach = clamp(distance / 260, 0, 1);
		return { x: (dx / Math.max(1, distance)) * reach, y: (-dy / Math.max(1, distance)) * reach };
	}

	/**
	 * Captions and controls sit beside Wisp and move with it, pixel for pixel,
	 * in the frame its body moves: never ahead of it, never left behind. The
	 * side changes only when it must (no room, or something to keep clear of),
	 * at most once a second.
	 */
	#placeBubble(pos: Point) {
		const bubble = this.#bubble!;
		const { w, h } = this.#bubbleSize;
		if (!w || !h) return;
		const now = this.#now();
		if (!this.#bubbleObstacles || now - this.#bubbleObstacles.at > 0.6) {
			this.#bubbleObstacles = { at: now, list: this.#obstacles() };
		}
		const { side, rect } = chooseBubbleSide({
			viewport: { w: window.innerWidth, h: window.innerHeight },
			anchor: pos,
			body: this.#size * 0.22,
			gap: 12,
			size: { w, h },
			obstacles: this.#bubbleObstacles.list,
			...(this.#bubbleSide && { current: this.#bubbleSide }),
			// Wisp drifts and the caption grows while it opens; one move a second at most.
			hold: now - this.#bubbleSideAt < BUBBLE_HOLD_S,
		});
		if (side !== this.#bubbleSide) this.#bubbleSideAt = now;
		this.#bubbleSide = side;
		const { x, y } = rect;
		// Same precision as the body's transform, so the two never drift a pixel apart.
		bubble.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`;
		if (bubble.dataset.side !== side) bubble.dataset.side = side;
	}

	#renderFallback(u: WispUniforms) {
		const root = this.#el.root;
		root.style.setProperty(
			"--wisp-a",
			`rgb(${u.colorA.map((c) => Math.round(c * 255)).join(" ")})`,
		);
		root.style.setProperty(
			"--wisp-b",
			`rgb(${u.colorB.map((c) => Math.round(c * 255)).join(" ")})`,
		);
		root.style.setProperty("--wisp-open", u.open.toFixed(2));
		root.style.setProperty("--wisp-gx", `${(u.gaze[0] * 6).toFixed(1)}px`);
		root.style.setProperty("--wisp-gy", `${(-u.gaze[1] * 4).toFixed(1)}px`);
		root.style.setProperty("--wisp-glow", (0.35 + u.energy * 0.4 + u.level * 0.5).toFixed(2));
		root.style.setProperty("--wisp-mouth", u.mouth.toFixed(2));
	}
}

/** Lub-dub: two soft pulses per beat, 0–1, for a phase in [0, 1). */
function heartbeat(phase: number): number {
	const lub = Math.exp(-(((phase - 0.05) / 0.045) ** 2));
	const dub = 0.6 * Math.exp(-(((phase - 0.24) / 0.05) ** 2));
	return Math.min(1, lub + dub);
}
