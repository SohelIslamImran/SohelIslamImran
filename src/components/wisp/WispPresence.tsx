import {
	useCallback,
	useEffect,
	useLayoutEffect,
	useRef,
	useState,
	type ReactNode,
	type Ref,
} from "react";
import {
	PRESENCE_EXIT_MS,
	VISITOR_EXIT_MS,
	captionHoldMs,
	captionIsLive,
} from "../../lib/wisp/caption-timing";
import type { Thought, Whisper } from "./controller";
import type { SpeechEngine, WispSnapshot } from "./session";
import "../../styles/wisp-presence.css";

/**
 * Said plainly before the first word when the visitor's browser does the
 * hearing, since it may send their voice to its maker. (Wisp's own ears, on
 * the device or the server, are covered by the microphone ask.)
 */
const BROWSER_EARS_NOTE =
	"Your browser turns your words into text, and may use its maker's speech service to do it. Only the text reaches me, and I keep none of it.";

interface PresenceProps {
	ref: Ref<HTMLDivElement>;
	snapshot: WispSnapshot;
	/** A silent thought Wisp offers while no conversation is open. */
	thought: Thought | null;
	/** Wisp's words show beside it; off, only its voice and face say them (and screen readers). */
	captions: boolean;
	/** A brief status ("Muted.") or a one-time tip, beside Wisp for a moment. */
	whisper: Whisper | null;
	draft: string;
	onDraftChange: (draft: string) => void;
	onAsk: (text: string) => void;
	onAccept: () => void;
	onPrepare: () => void;
	onConsent: () => void;
	onDecline: () => void;
	onEars: () => void;
	onMute: () => void;
	onCaptions: () => void;
	onEnd: () => void;
}

/**
 * Everything beside Wisp that isn't Wisp: a single layer the life engine
 * moves with Wisp's body every frame (`life.ts#placeBubble`), so nothing in it
 * ever leads, lags, or detaches. There is no panel, menu, button bar or chat
 * box: Wisp says what it is doing with its face, light and voice, and is
 * controlled by touching it and talking to it:
 *
 * - Tap: talk, interrupt, rest the ears, or say yes to the microphone.
 * - Double tap: mute or unmute. Hold: goodbye (and, outside a talk, hide).
 * - Say "be quiet", "show captions", "stop", "bye", "let me type"
 *   (`lib/wisp/commands.ts`). Escape stops Wisp, then ends the talk.
 *
 * This layer only holds what a creature can't: captions (optional, and shown
 * while muted), the visitor's heard words, the microphone ask, a text box when
 * typing is the way in, and brief whispers ("Muted."). Each is a drop of the
 * same glass as Wisp, lit from the side that faces it (`wisp-presence.css`).
 * Words grow out of Wisp, and fade once they have been read
 * (`lib/wisp/caption-timing.ts`). Keyboard visitors get the same controls as
 * real buttons that appear when focus reaches them.
 *
 * Every line and whisper reaches screen readers through live regions that
 * are always in the document, captions or not, and never fade.
 */
/**
 * A line for a live region. Regions announce changes, so the same words twice
 * running ("Listening.", a second rate limit) would be heard once: every other
 * line carries an invisible zero-width space, which screen readers don't read.
 */
function announced(text: string, id: number): string {
	return text && id % 2 ? `${text}\u200B` : text;
}

/** Which words show beside Wisp right now. */
function wordsFor(snapshot: WispSnapshot, captionsOn: boolean, unspoken: boolean) {
	const { phase, consent, muted, caption, visitorLine, heardBy, hello } = snapshot;
	// Muted, or a line no voice read, the words are the only way it arrives:
	// they show either way.
	const captions = captionsOn || muted || unspoken;
	const visitor = captions && !!visitorLine && (phase === "hearing" || phase === "thinking");
	const listening = phase === "listening" || phase === "hearing";
	return {
		visitor,
		line: (captions || consent) && !!caption && !(phase === "thinking" && visitor),
		note: listening && !!caption && caption === hello && heardBy === "browser",
	};
}

/**
 * The pieces showing now, each held a moment longer while it leaves
 * (`useLinger`): Wisp's line, the visitor's words, the browser-ears note, an
 * offered thought, and a whisper.
 */
function usePieces(props: PresenceProps) {
	const { snapshot, thought, whisper } = props;
	const { phase } = snapshot;
	const unspoken = useUnspoken(snapshot);
	const show = wordsFor(snapshot, props.captions, unspoken);
	const lineShown = useCaptionHold(snapshot, show.line, unspoken);
	const line = useLinger(
		lineShown ? { id: snapshot.captionId, text: snapshot.caption } : null,
		(value) => value.id,
	);
	const you = useLinger(
		show.visitor ? { text: snapshot.visitorLine, live: phase === "hearing" } : null,
		(value) => `${value.live}:${value.text}`,
		VISITOR_EXIT_MS,
	);
	const note = useLinger(show.note ? BROWSER_EARS_NOTE : null, (value) => value);
	const offer = useLinger(phase === "closed" ? thought : null, (value) => value.line);
	const said = useLinger(whisper, (value) => value.id);
	// The microphone ask and the text box leave the way they came, too.
	const ask = useLinger(snapshot.consent ? true : null, () => 1);
	const box = useLinger(snapshot.typing && phase !== "closed" ? true : null, () => 1);
	return { line, you, note, offer, said, ask, box };
}

/** One drop of glass beside Wisp: grows out of it, and sinks back while `leaving`. */
function Piece(props: {
	kind: "you" | "line" | "note" | "whisper";
	leaving: boolean;
	live?: boolean;
	/** Screen readers hear it through the layer's live regions instead. */
	silent?: boolean;
	children: ReactNode;
}) {
	return (
		<p
			className={`wisp-bubble wisp-presence__${props.kind}`}
			data-live={props.live || undefined}
			data-leaving={props.leaving || undefined}
			aria-hidden={props.silent || undefined}
		>
			{props.children}
		</p>
	);
}

/** How long a piece takes to glide to its new place when one beside it comes or goes. */
const REFLOW_MS = 380;

/**
 * Pieces that move because another came or went glide to their new place
 * instead of jumping there (FLIP: each is drawn where it was, then eases
 * home). Only when the stack's pieces change: a move measured before Wisp
 * changed sides (which life.ts shows by sinking the words in and welling
 * them up, `data-side`) is not replayed sideways. Offsets are within the
 * layer, which life.ts glides on its own.
 */
function useGlidingReflow(layer: { current: HTMLElement | null }) {
	const last = useRef<{
		pieces: Element[];
		side: string | undefined;
		at: WeakMap<Element, { x: number; y: number }>;
	}>({ pieces: [], side: undefined, at: new WeakMap() });
	useLayoutEffect(() => {
		const root = layer.current;
		if (!root) return;
		const pieces = [...root.querySelectorAll<HTMLElement>(":scope > .wisp-bubble")];
		const before = last.current;
		const side = root.dataset.side;
		const changed =
			pieces.length !== before.pieces.length || pieces.some((el, i) => el !== before.pieces[i]);
		const still = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
		const at = new WeakMap<Element, { x: number; y: number }>();
		for (const el of pieces) {
			const now = { x: el.offsetLeft, y: el.offsetTop };
			at.set(el, now);
			const was = before.at.get(el);
			if (!changed || !was || still || typeof el.animate !== "function") continue;
			const dx = side === before.side ? was.x - now.x : 0;
			const dy = was.y - now.y;
			if (Math.abs(dx) < 1 && Math.abs(dy) < 1) continue;
			el.animate([{ translate: `${dx}px ${dy}px` }, { translate: "0px 0px" }], {
				duration: REFLOW_MS,
				easing: "cubic-bezier(0.2, 0.8, 0.2, 1)",
				composite: "add",
			});
		}
		last.current = { pieces, side, at };
	});
}

/**
 * Keyboard focus inside the layer never falls to the page when the piece
 * holding it goes (a thought chosen, the microphone ask answered, a control
 * swapped for another): it moves to the typing box if there is one, else to
 * the controls.
 */
function useKeptFocus(layer: { current: HTMLElement | null }) {
	const inside = useRef(false);
	/**
	 * The visitor's last input was a key, not a pointer. Text fields match
	 * `:focus-visible` even when clicked, so the modality is tracked instead.
	 */
	const keyboard = useRef(false);
	useEffect(() => {
		const root = layer.current;
		if (!root) return;
		const enter = () => {
			inside.current = true;
		};
		const key = (event: KeyboardEvent) => {
			if (event.key === "Tab" || !(event.target instanceof HTMLInputElement))
				keyboard.current = true;
		};
		// Leaving for somewhere else on the page lets go; losing it to nowhere doesn't.
		const leave = (event: FocusEvent) => {
			const to = event.relatedTarget;
			if (to instanceof Node && !root.contains(to)) inside.current = false;
		};
		// A click elsewhere drops focus to the page on purpose: never take it back then.
		const away = (event: PointerEvent) => {
			keyboard.current = false;
			if (!(event.target instanceof Node && root.contains(event.target))) inside.current = false;
		};
		root.addEventListener("focusin", enter);
		root.addEventListener("focusout", leave);
		document.addEventListener("pointerdown", away, true);
		document.addEventListener("keydown", key, true);
		return () => {
			root.removeEventListener("focusin", enter);
			root.removeEventListener("focusout", leave);
			document.removeEventListener("pointerdown", away, true);
			document.removeEventListener("keydown", key, true);
		};
	}, [layer]);
	useEffect(() => {
		const root = layer.current;
		if (!root || !inside.current) return;
		// Inert takes focus away at the browser's next update, so look a frame later too.
		const keep = () => {
			const active = document.activeElement;
			const lost = !active || active === document.body || active.closest("[inert]");
			if (!lost) {
				if (!root.contains(active)) inside.current = false;
				return;
			}
			// The typing field for anyone; the controls only for a keyboard (a pointer
			// visitor must never see them).
			const next =
				root.querySelector<HTMLElement>(".wisp-presence__input:not([inert] *)") ??
				(keyboard.current
					? root.querySelector<HTMLElement>(".wisp-presence__controls button")
					: null);
			next?.focus({ preventScroll: true });
		};
		keep();
		const frame = requestAnimationFrame(keep);
		return () => cancelAnimationFrame(frame);
	});
}

export function WispPresence(props: PresenceProps) {
	const { ref, snapshot, whisper } = props;
	const { phase, muted } = snapshot;
	const open = phase !== "closed";
	const { line, you, note, offer, said, ask, box } = usePieces(props);
	const layer = useRef<HTMLDivElement | null>(null);
	useGlidingReflow(layer);
	useKeptFocus(layer);
	// One callback for the life of the layer: a new one each render would detach and
	// reattach it, and life.ts would start the words' glide over (snapping sides).
	const attach = useCallback(
		(element: HTMLDivElement | null) => {
			layer.current = element;
			if (typeof ref === "function") return ref(element);
			if (ref) ref.current = element;
		},
		[ref],
	);

	return (
		<div
			ref={attach}
			className="wisp-presence"
			role="group"
			aria-label="Wisp"
			data-open={open || undefined}
			data-phase={phase}
			data-muted={muted || undefined}
		>
			{/* Screen readers hear every line and whisper, whether or not captions
			    show and after they fade. Always present, so no announcement is lost. */}
			<p className="wisp-sr" aria-live="polite">
				{open ? announced(snapshot.caption, snapshot.captionId) : ""}
			</p>
			<p className="wisp-sr" role="status">
				{whisper ? announced(whisper.text, whisper.id) : ""}
			</p>
			{/* The little drops between Wisp and its words, placed by life.ts. */}
			<span className="wisp-presence__trail" data-wisp-trail="" aria-hidden="true">
				<i />
				<i />
				<i />
			</span>
			{offer ? (
				<ThoughtLine
					key={`thought-${offer.entry}`}
					thought={offer.value}
					leaving={offer.leaving}
					onAccept={props.onAccept}
					onPrepare={props.onPrepare}
				/>
			) : null}
			{you ? (
				<Piece key={`you-${you.entry}`} kind="you" leaving={you.leaving} live={you.value.live}>
					<span className="wisp-presence__text">{you.value.text}</span>
				</Piece>
			) : null}
			{line ? (
				<Piece key={`line-${line.entry}`} kind="line" leaving={line.leaving} silent>
					<span key={line.value.id} className="wisp-presence__text">
						{line.value.text}
					</span>
				</Piece>
			) : null}
			{note ? (
				<Piece key={`note-${note.entry}`} kind="note" leaving={note.leaving}>
					{note.value}
				</Piece>
			) : null}
			{ask ? (
				<ConsentAsk key={`ask-${ask.entry}`} leaving={ask.leaving} onDecline={props.onDecline} />
			) : null}
			{said ? (
				<Piece key={`whisper-${said.entry}`} kind="whisper" leaving={said.leaving} silent>
					<span key={said.value.id} className="wisp-presence__text">
						{said.value.text}
					</span>
				</Piece>
			) : null}
			{box ? (
				<AskForm
					key={`box-${box.entry}`}
					leaving={box.leaving}
					draft={props.draft}
					onDraftChange={props.onDraftChange}
					onAsk={props.onAsk}
				/>
			) : null}
			{open ? (
				<Controls
					snapshot={snapshot}
					captions={props.captions}
					onConsent={props.onConsent}
					onEars={props.onEars}
					onMute={props.onMute}
					onCaptions={props.onCaptions}
					onEnd={props.onEnd}
				/>
			) : null}
		</div>
	);
}

/**
 * Whether Wisp's current line should still show. It stays while it is live
 * (being said, or the microphone ask), then holds for
 * its reading time (longer when the words are the only channel) and goes.
 * A new line shows at once.
 */
/**
 * Whether the line on show was given in words only (no voice read it). Which
 * voice said a line is remembered for that line: `engine` clears once the
 * speaking ends, and the line's reading hold comes after.
 */
function useUnspoken(snapshot: WispSnapshot): boolean {
	const { captionId, engine } = snapshot;
	const [spoken, setSpoken] = useState<{ id: number; engine: SpeechEngine | null }>({
		id: captionId,
		engine,
	});
	if (engine && (spoken.id !== captionId || spoken.engine !== engine)) {
		setSpoken({ id: captionId, engine });
	}
	return spoken.id === captionId && spoken.engine === "captions";
}

function useCaptionHold(snapshot: WispSnapshot, wanted: boolean, silent: boolean): boolean {
	const { captionId, caption, phase, consent, muted, voiceOn } = snapshot;
	const live = captionIsLive({ phase, consent });
	const hold = captionHoldMs(caption, { quiet: muted || !voiceOn || silent });
	const [faded, setFaded] = useState(-1);

	useEffect(() => {
		if (!wanted || live) return;
		const timer = window.setTimeout(() => setFaded(captionId), hold);
		return () => window.clearTimeout(timer);
	}, [wanted, live, captionId, hold]);

	return wanted && (live || faded !== captionId);
}

interface Lingering<T> {
	value: T;
	/** Fading out: still drawn for its exit time, but no longer there. */
	leaving: boolean;
	/** Changes each time the piece arrives anew, so it grows out of Wisp again. */
	entry: number;
}

/**
 * Keeps a piece of the presence layer on screen while it leaves, so it can
 * fade instead of vanishing. A new value replaces the old one at once: in
 * place if it was still showing, or growing in fresh if it had gone.
 */
function useLinger<T>(
	next: T | null,
	keyOf: (value: T) => string | number,
	exitMs = PRESENCE_EXIT_MS,
): Lingering<T> | null {
	const nextKey = next === null ? null : keyOf(next);
	const [state, setState] = useState(() => ({
		key: nextKey,
		entries: 0,
		shown: next === null ? null : { value: next, leaving: false, entry: 0 },
	}));
	let current = state;
	if (state.key !== nextKey) {
		const { shown } = state;
		if (next !== null) {
			const fresh = !shown || shown.leaving;
			const entries = fresh ? state.entries + 1 : state.entries;
			current = { key: nextKey, entries, shown: { value: next, leaving: false, entry: entries } };
		} else {
			current = { ...state, key: null, shown: shown && { ...shown, leaving: true } };
		}
		setState(current);
	}
	const leaving = current.shown?.leaving ?? false;

	useEffect(() => {
		if (!leaving) return;
		const timer = window.setTimeout(
			() => setState((s) => (s.shown?.leaving ? { ...s, shown: null } : s)),
			exitMs,
		);
		return () => window.clearTimeout(timer);
	}, [leaving, exitMs]);

	return current.shown;
}

/** A silent thought while no conversation is open; tapping it starts one. */
function ThoughtLine({
	thought,
	leaving,
	onAccept,
	onPrepare,
}: {
	thought: Thought;
	leaving: boolean;
	onAccept: () => void;
	onPrepare: () => void;
}) {
	return (
		<button
			type="button"
			className="wisp-bubble wisp-presence__thought"
			data-intro={thought.intro || undefined}
			data-leaving={leaving || undefined}
			inert={leaving}
			onClick={onAccept}
			onPointerEnter={onPrepare}
			onFocus={onPrepare}
		>
			<span key={thought.line} className="wisp-presence__text">
				{thought.line}
			</span>
		</button>
	);
}

/**
 * Before the browser's own prompt, Wisp asks in plain words (its line says
 * "tap me"): tapping Wisp is the yes. The only other choice is a quiet link.
 */
function ConsentAsk({ leaving, onDecline }: { leaving: boolean; onDecline: () => void }) {
	return (
		<p
			className="wisp-bubble wisp-presence__note wisp-presence__consent"
			data-leaving={leaving || undefined}
			inert={leaving}
		>
			I listen only while my eyes are wide. I keep nothing you say, though the AI that answers hears
			it.{" "}
			<button type="button" className="wisp-presence__link" onClick={onDecline}>
				Type instead
			</button>
		</p>
	);
}

/**
 * The gestures and commands as real buttons, for keyboards and screen
 * readers. Out of sight until focus reaches them (Tab from Wisp), so pointer
 * visitors never see a menu.
 */
function Controls({
	snapshot,
	captions,
	onConsent,
	onEars,
	onMute,
	onCaptions,
	onEnd,
}: {
	snapshot: WispSnapshot;
	captions: boolean;
	onConsent: () => void;
	onEars: () => void;
	onMute: () => void;
	onCaptions: () => void;
	onEnd: () => void;
}) {
	const { micOn, canUseMic, muted, consent } = snapshot;
	return (
		<div className="wisp-bubble wisp-presence__controls" role="group" aria-label="Wisp controls">
			{consent ? (
				<button type="button" className="wisp-presence__control" data-text="" onClick={onConsent}>
					Turn on Wisp's ears
				</button>
			) : null}
			{canUseMic && !consent ? (
				<button
					type="button"
					className="wisp-presence__control"
					aria-pressed={micOn}
					aria-label={micOn ? "Stop listening" : "Talk to Wisp"}
					title={micOn ? "Stop listening" : "Talk"}
					onClick={onEars}
				>
					<svg viewBox="0 0 16 16" aria-hidden="true">
						<rect x="5.5" y="1.75" width="5" height="8" rx="2.5" />
						<path d="M3.25 7.5a4.75 4.75 0 0 0 9.5 0M8 12.25v2" />
						{micOn ? null : <path d="M2.5 2.5l11 11" />}
					</svg>
				</button>
			) : null}
			<button
				type="button"
				className="wisp-presence__control"
				aria-pressed={muted}
				aria-label={muted ? "Unmute Wisp" : "Mute Wisp"}
				title={muted ? "Unmute" : "Mute"}
				onClick={onMute}
			>
				<svg viewBox="0 0 16 16" aria-hidden="true">
					<path d="M2.5 6h2.25L8 3.25v9.5L4.75 10H2.5z" />
					{muted ? (
						<path d="M10.5 6l3.5 4M14 6l-3.5 4" />
					) : (
						<path d="M10.5 5.75a3 3 0 0 1 0 4.5M12.25 4a5.5 5.5 0 0 1 0 8" />
					)}
				</svg>
			</button>
			<button
				type="button"
				className="wisp-presence__control"
				aria-pressed={captions}
				aria-label={captions ? "Hide captions" : "Show captions"}
				title={captions ? "Hide captions" : "Show captions"}
				onClick={onCaptions}
			>
				<svg viewBox="0 0 16 16" aria-hidden="true">
					<rect x="1.5" y="3" width="13" height="10" rx="2.5" />
					<path d="M7 6.6a1.8 1.8 0 1 0 0 2.8M11.6 6.6a1.8 1.8 0 1 0 0 2.8" />
				</svg>
			</button>
			<button
				type="button"
				className="wisp-presence__control"
				aria-label="End the conversation"
				title="Goodbye"
				onClick={onEnd}
			>
				<svg viewBox="0 0 16 16" aria-hidden="true">
					<path d="M4 4l8 8M12 4l-8 8" />
				</svg>
			</button>
		</div>
	);
}

/** The text box, shown only when typing is the way in. */
function AskForm({
	leaving,
	draft,
	onDraftChange,
	onAsk,
}: Pick<PresenceProps, "draft" | "onDraftChange" | "onAsk"> & { leaving: boolean }) {
	const inputRef = useRef<HTMLInputElement>(null);

	useEffect(() => {
		// On touch screens focus would throw up the keyboard unasked; the box is there to tap.
		if (window.matchMedia?.("(pointer: coarse)").matches) return;
		inputRef.current?.focus({ preventScroll: true });
	}, []);

	const submit = () => {
		const value = draft.trim();
		if (!value) return;
		onAsk(value);
		onDraftChange("");
	};

	return (
		<form
			className="wisp-bubble wisp-presence__form"
			data-leaving={leaving || undefined}
			inert={leaving}
			onSubmit={(event) => {
				event.preventDefault();
				submit();
			}}
		>
			<input
				ref={inputRef}
				className="wisp-presence__input"
				value={draft}
				maxLength={500}
				enterKeyHint="send"
				autoComplete="off"
				aria-label="Ask Wisp about Sohel"
				placeholder="Ask me anything…"
				onChange={(event) => onDraftChange(event.target.value)}
			/>
			<button
				type="submit"
				className="wisp-presence__send"
				aria-label="Send"
				disabled={!draft.trim()}
			>
				<svg viewBox="0 0 16 16" aria-hidden="true">
					<path d="M2.5 8h10M9 4.5 12.5 8 9 11.5" />
				</svg>
			</button>
		</form>
	);
}
