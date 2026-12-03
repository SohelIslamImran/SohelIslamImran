import { useEffect, useRef, useState, type Ref } from "react";
import { LISTEN_FIRST } from "../../lib/wisp/persona";
import type { WispSnapshot } from "./session";

interface BubbleProps {
	ref: Ref<HTMLDivElement>;
	snapshot: WispSnapshot;
	/** Characters typed on Wisp before the text box existed. */
	prefill: string;
	onPrefillUsed: () => void;
	onAsk: (text: string) => void;
}

/**
 * Wisp's speech bubble: what the visitor said, what Wisp is saying, and
 * nothing else. No menus; the conversation is driven by talking to (or
 * tapping) Wisp itself. A small text box appears only when typing is the way
 * in (no microphone, or the visitor started typing).
 */
export function WispBubble({ ref, snapshot, prefill, onPrefillUsed, onAsk }: BubbleProps) {
	const { phase, caption, captionId, visitorLine, typing } = snapshot;
	const [draft, setDraft] = useState("");
	const inputRef = useRef<HTMLInputElement>(null);
	const listening = phase === "listening" || phase === "hearing";
	const thinking = phase === "thinking" || phase === "waking";

	useEffect(() => {
		if (!typing) return;
		// On touch screens focus would throw up the keyboard unasked; the box is there to tap.
		if (window.matchMedia?.("(pointer: coarse)").matches) return;
		inputRef.current?.focus({ preventScroll: true });
	}, [typing]);

	// Apply each prefill once (effects may run twice in development).
	const appliedPrefill = useRef("");
	useEffect(() => {
		if (!prefill) {
			appliedPrefill.current = "";
			return;
		}
		if (appliedPrefill.current === prefill) return;
		appliedPrefill.current = prefill;
		setDraft((value) => value + prefill);
		onPrefillUsed();
		inputRef.current?.focus({ preventScroll: true });
	}, [prefill, onPrefillUsed]);

	const submit = () => {
		const value = draft.trim();
		if (!value) return;
		onAsk(value);
		setDraft("");
	};

	const showVisitor = !!visitorLine && phase !== "idle";
	const showCaption = !!caption && !(phase === "thinking" && showVisitor);

	return (
		<div
			ref={ref}
			id="wisp-bubble"
			className="wisp-bubble"
			role="group"
			aria-label="Wisp"
			data-phase={phase}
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

			{listening && !visitorLine ? (
				<span className="wisp-bubble__ears" aria-hidden="true">
					<span />
					<span />
					<span />
					<span />
					<span />
				</span>
			) : null}

			{listening && caption === LISTEN_FIRST ? (
				<p className="wisp-bubble__note">
					Only what you say to me is sent, to be transcribed, and it is never stored. Tap me to stop
					listening.
				</p>
			) : null}

			{typing ? (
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
						onChange={(event) => setDraft(event.target.value)}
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
			) : null}
		</div>
	);
}
