import { useNavigate, useRouterState } from "@tanstack/react-router";
import {
	useEffect,
	useEffectEvent,
	useRef,
	useState,
	useSyncExternalStore,
	type CSSProperties,
	type KeyboardEvent as ReactKeyboardEvent,
	type Ref,
} from "react";
import type { WispClientSettings } from "../../lib/wisp/settings";
import { WispBubble } from "./WispBubble";
import { WispController, readStored, writeStored } from "./controller";
import type { WispSnapshot } from "./session";
import { useLeaving } from "./use-leaving";
import "../../styles/wisp.css";

interface CompanionProps {
	settings: WispClientSettings;
	/** The ember was showing: Wisp starts where it was, half asleep, and finishes waking. */
	awaken?: boolean;
	/** Wisp drew its first frame: the ember can hand over. */
	onAwake?: () => void;
}

export default function WispCompanion({ settings, awaken = false, onAwake }: CompanionProps) {
	const [hidden, setHidden] = useState(() => readStored("wisp:hidden") === "1");
	if (hidden) {
		return (
			<button
				type="button"
				className="wisp-tab"
				onClick={() => {
					writeStored("wisp:hidden", null);
					setHidden(false);
				}}
				aria-label="Bring Wisp back"
			>
				<span aria-hidden="true" className="wisp-tab__light" />
			</button>
		);
	}
	return (
		<Companion
			settings={settings}
			awaken={awaken}
			onAwake={onAwake}
			onHide={() => {
				writeStored("wisp:hidden", "1");
				setHidden(true);
			}}
		/>
	);
}

function labelFor(snapshot: WispSnapshot): string {
	const { phase, canUseMic } = snapshot;
	if (phase === "closed") {
		return "Wisp, Sohel's AI sidekick. Press and ask anything about Sohel, out loud.";
	}
	if (phase === "thinking" || phase === "speaking") return "Wisp is talking. Press to interrupt.";
	if (phase === "listening" || phase === "hearing") {
		return "Wisp is listening, microphone on. Press to stop listening.";
	}
	if (snapshot.consent) return "Wisp is asking to use the microphone. Press to allow.";
	return canUseMic ? "Wisp. Press and talk." : "Wisp. Type a question below.";
}

function Companion({
	settings,
	awaken,
	onAwake,
	onHide,
}: Omit<CompanionProps, "awaken"> & { awaken: boolean; onHide: () => void }) {
	const navigate = useNavigate();
	const pathname = useRouterState({ select: (state) => state.location.pathname });
	const [controller] = useState(() => new WispController(settings, pathname, awaken));
	const awoke = useEffectEvent(() => onAwake?.());
	const { session } = controller;

	const rootRef = useRef<HTMLDivElement>(null);
	const glassRef = useRef<HTMLDivElement>(null);
	const canvasRef = useRef<HTMLCanvasElement>(null);
	const buttonRef = useRef<HTMLButtonElement>(null);
	const zzzRef = useRef<HTMLDivElement>(null);
	const thoughtRef = useRef<HTMLButtonElement>(null);
	const bubbleRef = useRef<HTMLDivElement>(null);
	const [draft, setDraft] = useState("");

	useEffect(() => controller.configure(settings), [controller, settings]);
	useEffect(() => controller.setPath(pathname), [controller, pathname]);
	useEffect(() => {
		controller.setNavigate((href) => navigate({ to: href as never }).then(() => {}));
		controller.setOnHide(onHide);
	}, [controller, navigate, onHide]);

	// Life engine and page wiring: created once the DOM exists.
	useEffect(() => {
		const [root, glass, canvas, button, zzz] = [
			rootRef.current,
			glassRef.current,
			canvasRef.current,
			buttonRef.current,
			zzzRef.current,
		];
		if (!root || !glass || !canvas || !button || !zzz) return;
		const detach = controller.attach({
			root,
			glass,
			canvas,
			button,
			zzz,
			bubble: () => bubbleRef.current,
		});
		// Once its first frame is on screen, the ember hands over.
		const frame = requestAnimationFrame(awoke);
		return () => {
			cancelAnimationFrame(frame);
			detach();
		};
	}, [controller]);
	useEffect(() => () => controller.dispose(), [controller]);

	const snapshot = useSyncExternalStore(
		session.subscribe,
		session.getSnapshot,
		session.getSnapshot,
	);
	const thought = useSyncExternalStore(
		controller.subscribeThought,
		controller.getThought,
		controller.getThought,
	);
	const captions = useSyncExternalStore(
		controller.subscribeCaptions,
		controller.getCaptions,
		controller.getCaptions,
	);
	const open = snapshot.phase !== "closed";
	// Both fade out instead of vanishing; accepting a thought crossfades it into the bubble.
	const bubble = useLeaving(open ? snapshot : null);
	const shownThought = useLeaving(open ? null : thought);

	// Stage and caption anchoring follow the conversation.
	useEffect(() => {
		controller.anchor(open ? bubbleRef.current : thought ? thoughtRef.current : null);
	}, [controller, open, thought]);

	// Typing on Wisp opens the text box, so keyboard visitors can just start typing.
	const onWispKey = (event: ReactKeyboardEvent) => {
		if (event.key.length !== 1 || event.metaKey || event.ctrlKey || event.altKey) return;
		if (event.key === " ") return; // Space presses the button
		event.preventDefault();
		setDraft((value) => value + event.key);
		controller.startTyping();
	};

	return (
		<>
			<div
				ref={rootRef}
				className="wisp"
				data-phase={snapshot.phase}
				data-mic={snapshot.micOn ? "on" : undefined}
				{...voiceLoading(snapshot.voiceLoad)}
			>
				{/* Glows, and breathes with the visitor's voice, whenever the microphone is live. */}
				<div className="wisp__ring" aria-hidden="true" />
				{/* "Finding my voice": fills while the on-device voice downloads. */}
				<div className="wisp__halo" aria-hidden="true" />
				<div ref={glassRef} className="wisp__glass" aria-hidden="true" />
				<canvas ref={canvasRef} className="wisp__canvas" aria-hidden="true" />
				<div className="wisp__fallback" aria-hidden="true">
					<span className="wisp__eye" />
					<span className="wisp__eye" />
				</div>
				<div ref={zzzRef} className="wisp__zzz" aria-hidden="true" data-on="false">
					<span>z</span>
					<span>z</span>
					<span>z</span>
				</div>
				<button
					ref={buttonRef}
					type="button"
					className="wisp__body"
					aria-label={labelFor(snapshot)}
					aria-controls={open ? "wisp-bubble" : undefined}
					aria-keyshortcuts="Escape"
					onClick={() => controller.tap()}
					onKeyDown={onWispKey}
					onPointerEnter={() => controller.prepare()}
					onFocus={() => controller.prepare()}
				/>
			</div>
			{bubble.item ? (
				<WispBubble
					ref={bubble.leaving ? undefined : bubbleRef}
					snapshot={bubble.item}
					leaving={bubble.leaving}
					draft={draft}
					onDraftChange={setDraft}
					onAsk={(text) => controller.ask(text)}
					captions={captions}
					onToggleCaptions={() => controller.toggleCaptions()}
					onConsent={() => controller.consent()}
					onDecline={() => controller.declineMic()}
				/>
			) : null}
			{shownThought.item ? (
				<ThoughtButton
					ref={shownThought.leaving ? undefined : thoughtRef}
					line={shownThought.item.line}
					intro={!!shownThought.item.intro}
					leaving={shownThought.leaving}
					onAccept={() => {
						if (thought) controller.accept(thought);
					}}
					onPrepare={() => controller.prepare()}
				/>
			) : null}
		</>
	);
}

/** While the on-device voice downloads, the halo fills (`--wisp-voice`, 0–1). */
function voiceLoading(load: number | null) {
	if (load === null) return {};
	return { "data-voice-load": "", style: { "--wisp-voice": load } as CSSProperties };
}

/** One of Wisp's silent thoughts, offered beside it; tapping it starts that conversation. */
function ThoughtButton({
	ref,
	line,
	intro,
	leaving,
	onAccept,
	onPrepare,
}: {
	ref: Ref<HTMLButtonElement> | undefined;
	line: string;
	intro: boolean;
	leaving: boolean;
	onAccept: () => void;
	onPrepare: () => void;
}) {
	return (
		<button
			ref={ref}
			type="button"
			className="wisp-thought"
			data-side="left"
			data-intro={intro ? "true" : undefined}
			data-leaving={leaving ? "" : undefined}
			inert={leaving}
			onClick={onAccept}
			onPointerEnter={onPrepare}
			onFocus={onPrepare}
		>
			{line}
		</button>
	);
}
