import { useEffect, useRef, type Ref } from "react";
import { LISTEN_FIRST } from "../../lib/wisp/persona";
import type { Thought, Whisper } from "./controller";
import type { WispSnapshot } from "./session";

/**
 * Said plainly before the first word when the visitor's browser does the
 * hearing, since it may send their voice to its maker. (Wisp's own ears, on
 * the device or the server, are covered by the microphone ask.)
 */
const BROWSER_EARS_NOTE =
	"Your browser turns your words into text, and may use its maker's speech service to do it. Only the text reaches me, never stored.";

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
 * typing is the way in, and brief whispers ("Muted."). Keyboard visitors get
 * the same controls as real buttons that appear when focus reaches them.
 * Every line reaches screen readers through a live region, captions or not.
 */
/** Which words show beside Wisp right now. */
function wordsFor(snapshot: WispSnapshot, captionsOn: boolean) {
	const { phase, consent, muted, caption, visitorLine, heardBy } = snapshot;
	// Muted, the words are the only way Wisp's lines arrive: they show either way.
	const captions = captionsOn || muted;
	const visitor = captions && !!visitorLine && (phase === "hearing" || phase === "thinking");
	const listening = phase === "listening" || phase === "hearing";
	return {
		visitor,
		line: (captions || consent) && !!caption && !(phase === "thinking" && visitor),
		note: listening && caption === LISTEN_FIRST && heardBy === "browser",
	};
}

export function WispPresence(props: PresenceProps) {
	const { ref, snapshot, thought, whisper } = props;
	const { phase, consent, typing, muted } = snapshot;
	const open = phase !== "closed";
	const show = wordsFor(snapshot, props.captions);

	return (
		<div
			ref={ref}
			className="wisp-presence"
			role="group"
			aria-label="Wisp"
			data-open={open || undefined}
			data-phase={phase}
			data-muted={muted || undefined}
		>
			{/* Screen readers hear every line, whether or not captions show. */}
			<p className="wisp-sr" aria-live="polite">
				{open ? snapshot.caption : ""}
			</p>
			{!open && thought ? (
				<ThoughtLine thought={thought} onAccept={props.onAccept} onPrepare={props.onPrepare} />
			) : null}
			<Words snapshot={snapshot} show={show} />
			{consent ? <ConsentAsk onDecline={props.onDecline} /> : null}
			{whisper ? (
				<p key={whisper.id} className="wisp-presence__whisper" role="status">
					{whisper.text}
				</p>
			) : null}
			{typing && open ? (
				<AskForm draft={props.draft} onDraftChange={props.onDraftChange} onAsk={props.onAsk} />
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

/** A silent thought while no conversation is open; tapping it starts one. */
function ThoughtLine({
	thought,
	onAccept,
	onPrepare,
}: {
	thought: Thought;
	onAccept: () => void;
	onPrepare: () => void;
}) {
	return (
		<button
			type="button"
			className="wisp-presence__thought"
			data-intro={thought.intro || undefined}
			onClick={onAccept}
			onPointerEnter={onPrepare}
			onFocus={onPrepare}
		>
			{thought.line}
		</button>
	);
}

/** The visitor's heard words, Wisp's line, and the browser-ears note. */
function Words({ snapshot, show }: { snapshot: WispSnapshot; show: ReturnType<typeof wordsFor> }) {
	return (
		<>
			{show.visitor ? (
				<p className="wisp-presence__you" data-live={snapshot.phase === "hearing" || undefined}>
					{snapshot.visitorLine}
				</p>
			) : null}
			{show.line ? (
				<p key={snapshot.captionId} className="wisp-presence__line" aria-hidden="true">
					{snapshot.caption}
				</p>
			) : null}
			{show.note ? <p className="wisp-presence__note">{BROWSER_EARS_NOTE}</p> : null}
		</>
	);
}

/**
 * Before the browser's own prompt, Wisp asks in plain words (its line says
 * "tap me"): tapping Wisp is the yes. The only other choice is a quiet link.
 */
function ConsentAsk({ onDecline }: { onDecline: () => void }) {
	return (
		<p className="wisp-presence__note wisp-presence__consent">
			I listen only while my eyes are wide, and nothing you say is stored.{" "}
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
		<div className="wisp-presence__controls" role="group" aria-label="Wisp controls">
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
	draft,
	onDraftChange,
	onAsk,
}: Pick<PresenceProps, "draft" | "onDraftChange" | "onAsk">) {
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
			className="wisp-presence__form"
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
