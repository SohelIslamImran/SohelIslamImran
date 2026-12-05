import { useEffect, useRef, type Ref } from "react";
import { LISTEN_FIRST } from "../../lib/wisp/persona";
import type { WispSnapshot } from "./session";

/** Who hears the visitor, said plainly before the first word. */
const EARS_NOTES: Record<WispSnapshot["heardBy"], string> = {
	server: "Only what you say to me is sent, to be transcribed, and it is never stored.",
	device: "Your device turns your words into text itself; only the text is sent, never stored.",
	browser:
		"Your browser turns your words into text, and may use its maker's speech service to do it. Only the text reaches me, never stored.",
};

interface BubbleProps {
	ref?: Ref<HTMLDivElement> | undefined;
	snapshot: WispSnapshot;
	/** Closed, and fading out with its last words. */
	leaving?: boolean;
	/** The text box's value, owned by the companion so typing on Wisp itself can start it. */
	draft: string;
	onDraftChange: (draft: string) => void;
	onAsk: (text: string) => void;
}

/**
 * Wisp's speech bubble: what the visitor said, what Wisp is saying, and
 * nothing else. No menus; the conversation is driven by talking to (or
 * tapping) Wisp itself. A small text box appears only when typing is the way
 * in (no microphone, or the visitor started typing).
 */
/** What the bubble shows for one moment of the conversation. */
function bubbleView({ phase, caption, visitorLine }: WispSnapshot) {
	const showVisitor = !!visitorLine && phase !== "idle";
	return {
		showVisitor,
		showCaption: !!caption && !(phase === "thinking" && showVisitor),
		listening: phase === "listening" || phase === "hearing",
		thinking: phase === "thinking" || phase === "waking",
	};
}

export function WispBubble({
	ref,
	snapshot,
	leaving = false,
	draft,
	onDraftChange,
	onAsk,
}: BubbleProps) {
	const { phase, caption, captionId, visitorLine, typing } = snapshot;
	const { showVisitor, showCaption, listening, thinking } = bubbleView(snapshot);

	return (
		<div
			ref={ref}
			id="wisp-bubble"
			className="wisp-bubble"
			role="group"
			aria-label="Wisp"
			data-phase={phase}
			data-leaving={leaving || undefined}
			inert={leaving}
		>
			{showVisitor ? (
				<p className="wisp-bubble__you" data-live={phase === "hearing" ? "true" : undefined}>
					{visitorLine}
				</p>
			) : null}

			{thinking ? (
				<span className="wisp-bubble__thinking" role="status" aria-label="Wisp is thinking">
					<span />
					<span />
					<span />
				</span>
			) : null}

			{showCaption ? (
				<p key={captionId} className="wisp-bubble__line" aria-live="polite">
					{caption}
				</p>
			) : null}

			{listening ? <ListeningCues snapshot={snapshot} /> : null}

			{typing ? (
				<AskForm draft={draft} focus={!leaving} onDraftChange={onDraftChange} onAsk={onAsk} />
			) : null}
		</div>
	);
}

/** While Wisp listens: an equaliser until words arrive, and who hears them, said once. */
function ListeningCues({ snapshot }: { snapshot: WispSnapshot }) {
	return (
		<>
			{snapshot.visitorLine ? null : (
				<span className="wisp-bubble__ears" aria-hidden="true">
					<span />
					<span />
					<span />
					<span />
					<span />
				</span>
			)}
			{snapshot.caption === LISTEN_FIRST ? (
				<p className="wisp-bubble__note">
					{EARS_NOTES[snapshot.heardBy]} Tap me to stop listening.
				</p>
			) : null}
		</>
	);
}

/** The text box, shown only when typing is the way in. */
function AskForm({
	draft,
	focus,
	onDraftChange,
	onAsk,
}: Pick<BubbleProps, "draft" | "onDraftChange" | "onAsk"> & { focus: boolean }) {
	const inputRef = useRef<HTMLInputElement>(null);

	useEffect(() => {
		if (!focus) return;
		// On touch screens focus would throw up the keyboard unasked; the box is there to tap.
		if (window.matchMedia?.("(pointer: coarse)").matches) return;
		inputRef.current?.focus({ preventScroll: true });
	}, [focus]);

	const submit = () => {
		const value = draft.trim();
		if (!value) return;
		onAsk(value);
		onDraftChange("");
	};

	return (
		<form
			className="wisp-bubble__form"
			onSubmit={(event) => {
				event.preventDefault();
				submit();
			}}
		>
			<input
				ref={inputRef}
				className="wisp-bubble__input"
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
				className="wisp-bubble__send"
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
