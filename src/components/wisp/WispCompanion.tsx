import { useNavigate, useRouterState } from "@tanstack/react-router";
import {
	useEffect,
	useEffectEvent,
	useRef,
	useState,
	useSyncExternalStore,
	type KeyboardEvent as ReactKeyboardEvent,
} from "react";
import type { WispClientSettings } from "../../lib/wisp/settings";
import { WispPresence } from "./WispPresence";
import { WispController, readStored, writeStored } from "./controller";
import type { WispSnapshot } from "./session";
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
	if (phase === "thinking" || phase === "speaking") {
		return "Wisp is talking. Press to interrupt. Its controls follow.";
	}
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
	const presenceRef = useRef<HTMLDivElement>(null);
	const [draft, setDraft] = useState("");

	useEffect(() => controller.configure(settings), [controller, settings]);
	useEffect(() => controller.setPath(pathname), [controller, pathname]);
	useEffect(() => {
		controller.setNavigate((href) => navigate({ to: href as never }).then(() => {}));
		controller.setOnHide(onHide);
	}, [controller, navigate, onHide]);

	// Life engine and page wiring: created once the DOM exists.
	useEffect(() => {
		const [root, glass, canvas, button, zzz, presence] = [
			rootRef.current,
			glassRef.current,
			canvasRef.current,
			buttonRef.current,
			zzzRef.current,
			presenceRef.current,
		];
		if (!root || !glass || !canvas || !button || !zzz || !presence) return;
		const detach = controller.attach({ root, glass, canvas, button, zzz, presence });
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
	const whisper = useSyncExternalStore(
		controller.subscribeWhisper,
		controller.getWhisper,
		controller.getWhisper,
	);
	const open = snapshot.phase !== "closed";

	// A conversation opening or closing moves Wisp to (or from) a spot with room to talk.
	useEffect(() => controller.conversationChanged(), [controller, open]);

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
				data-voice={snapshot.engine ?? undefined}
				data-muted={snapshot.muted || undefined}
			>
				<div ref={glassRef} className="wisp__glass" aria-hidden="true" />
				<canvas ref={canvasRef} className="wisp__canvas" aria-hidden="true" />
				<div className="wisp__fallback" aria-hidden="true">
					<span className="wisp__eye" />
					<span className="wisp__eye" />
					<span className="wisp__mouth" />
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
					aria-keyshortcuts="Escape"
					onClick={() => controller.tap()}
					onKeyDown={onWispKey}
					onPointerEnter={() => controller.prepare()}
					onFocus={() => controller.prepare()}
				/>
			</div>
			<WispPresence
				ref={presenceRef}
				snapshot={snapshot}
				thought={thought}
				captions={captions}
				whisper={whisper}
				draft={draft}
				onDraftChange={setDraft}
				onAsk={(text) => controller.ask(text)}
				onAccept={() => {
					if (thought) controller.accept(thought);
				}}
				onPrepare={() => controller.prepare()}
				onConsent={() => controller.consent()}
				onDecline={() => controller.declineMic()}
				onEars={() => controller.toggleEars()}
				onMute={() => controller.toggleMute()}
				onCaptions={() => controller.toggleCaptions()}
				onEnd={() => controller.end()}
			/>
			{debugging() ? <WispDebug controller={controller} /> : null}
		</>
	);
}

/** `?wisp-debug`: which voice speaks, Pocket's state and why, live, for checking on any device. */
function debugging(): boolean {
	return typeof location !== "undefined" && new URLSearchParams(location.search).has("wisp-debug");
}

function WispDebug({ controller }: { controller: WispController }) {
	const [text, setText] = useState("");
	useEffect(() => {
		const read = () => setText(JSON.stringify(controller.session.diagnostics, null, 1));
		read();
		const timer = window.setInterval(read, 500);
		return () => window.clearInterval(timer);
	}, [controller]);
	return (
		<pre className="wisp-debug" aria-hidden="true">
			{text}
		</pre>
	);
}
