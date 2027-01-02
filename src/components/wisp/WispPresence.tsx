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

const BROWSER_EARS_NOTE =
	"Your browser turns your words into text, and may use its maker's speech service to do it. Only the text reaches me, and I keep none of it.";

interface PresenceProps {
	ref: Ref<HTMLDivElement>;
	snapshot: WispSnapshot;
	thought: Thought | null;
	captions: boolean;
	whisper: Whisper | null;
	draft: string;
	onDraftChange: (draft: string) => void;
	onAsk: (text: string) => void;
	onAccept: () => void;
	onPrepare: () => void;
	onConsent: () => void;
	onDecline: () => void;
	onType: () => void;
	onEars: () => void;
	onMute: () => void;
	onCaptions: () => void;
	onEnd: () => void;
}

function announced(text: string, id: number): string {
	return text && id % 2 ? `${text}\u200B` : text;
}

function wordsFor(snapshot: WispSnapshot, captionsOn: boolean, unspoken: boolean) {
	const { phase, muted, caption, visitorLine, heardBy, hello } = snapshot;
	const captions = captionsOn || muted || unspoken || (snapshot.typing && !snapshot.engine);
	const visitor = captions && !!visitorLine && (phase === "hearing" || phase === "thinking");
	const listening = phase === "listening" || phase === "hearing";
	return {
		visitor,
		line: captions && !!caption && !(phase === "thinking" && visitor),
		note: captionsOn && listening && !!caption && caption === hello && heardBy === "browser",
	};
}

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
	const ask = useLinger(snapshot.consent && (props.captions || lineShown) ? true : null, () => 1);
	const box = useLinger(snapshot.typing && phase !== "closed" ? true : null, () => 1);
	return { line, you, note, offer, said, ask, box };
}

function Piece(props: {
	kind: "you" | "line" | "note" | "whisper";
	leaving: boolean;
	live?: boolean;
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

const REFLOW_MS = 380;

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

function tabWithoutScrolling(event: KeyboardEvent, root: HTMLElement) {
	if (event.key !== "Tab" || event.defaultPrevented) return;
	const stops = [
		...document.querySelectorAll<HTMLElement>(".wisp__body"),
		...root.querySelectorAll<HTMLElement>("button:enabled, input:enabled"),
	].filter((stop) => !stop.closest("[inert]"));
	const at = stops.findIndex((stop) => stop === document.activeElement);
	const next = at < 0 ? undefined : stops[at + (event.shiftKey ? -1 : 1)];
	if (!next) return;
	event.preventDefault();
	next.focus({ preventScroll: true });
}

function useKeptFocus(layer: { current: HTMLElement | null }) {
	const inside = useRef(false);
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
			tabWithoutScrolling(event, root);
		};
		const leave = (event: FocusEvent) => {
			const to = event.relatedTarget;
			if (to instanceof Node && !root.contains(to)) inside.current = false;
		};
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
		const keep = () => {
			const active = document.activeElement;
			const lost = !active || active === document.body || active.closest("[inert]");
			if (!lost) {
				if (!root.contains(active)) inside.current = false;
				return;
			}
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
	const [chosen, setChosen] = useState(false);
	const decline = () => {
		setChosen(true);
		props.onDecline();
	};
	const type = () => {
		setChosen(true);
		props.onType();
	};
	const { line, you, note, offer, said, ask, box } = usePieces(props);
	const layer = useRef<HTMLDivElement | null>(null);
	useGlidingReflow(layer);
	useKeptFocus(layer);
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
			<p className="wisp-sr" aria-live="polite">
				{open ? announced(snapshot.caption, snapshot.captionId) : ""}
			</p>
			<p className="wisp-sr" role="status">
				{whisper ? announced(whisper.text, whisper.id) : ""}
			</p>
			<span className="wisp-presence__trail" data-wisp-trail="" aria-hidden="true">
				<i />
				<i />
				<i />
			</span>
			{offer && props.captions ? (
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
				<ConsentAsk key={`ask-${ask.entry}`} leaving={ask.leaving} onDecline={decline} />
			) : null}
			{said && props.captions ? (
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
					chosen={chosen}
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
					onType={type}
					onEars={props.onEars}
					onMute={props.onMute}
					onCaptions={props.onCaptions}
					onEnd={props.onEnd}
				/>
			) : null}
		</div>
	);
}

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
	leaving: boolean;
	entry: number;
}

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

function ConsentAsk({ leaving, onDecline }: { leaving: boolean; onDecline: () => void }) {
	return (
		<p
			className="wisp-bubble wisp-presence__note wisp-presence__consent"
			data-leaving={leaving || undefined}
			inert={leaving}
		>
			<span className="wisp-presence__rim">My rim lights up when the microphone is on. </span>
			<button type="button" className="wisp-presence__link" onClick={onDecline}>
				Type instead
			</button>
		</p>
	);
}

function MicrophoneControl({ micOn, onEars }: { micOn: boolean; onEars: () => void }) {
	return (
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
	);
}

function Controls({
	snapshot,
	captions,
	onConsent,
	onType,
	onEars,
	onMute,
	onCaptions,
	onEnd,
}: {
	snapshot: WispSnapshot;
	captions: boolean;
	onConsent: () => void;
	onType: () => void;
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
			{consent || !canUseMic ? (
				<button type="button" className="wisp-presence__control" data-text="" onClick={onType}>
					Type instead
				</button>
			) : null}
			{canUseMic && !consent ? <MicrophoneControl micOn={micOn} onEars={onEars} /> : null}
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

function AskForm({
	leaving,
	draft,
	onDraftChange,
	onAsk,
	chosen,
}: Pick<PresenceProps, "draft" | "onDraftChange" | "onAsk"> & {
	leaving: boolean;
	chosen: boolean;
}) {
	const inputRef = useRef<HTMLInputElement>(null);

	useEffect(() => {
		if (!chosen && window.matchMedia?.("(pointer: coarse)").matches) return;
		inputRef.current?.focus({ preventScroll: true });
	}, [chosen]);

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
