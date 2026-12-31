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
	awaken?: boolean;
	onAwake?: () => void;
}

const SCROLL_AWAY_PX = 90;

function focusIfLost(element: HTMLButtonElement | null) {
	const active = document.activeElement;
	if (!active || active === document.body) element?.focus({ preventScroll: true });
}

export default function WispCompanion({ settings, awaken = false, onAwake }: CompanionProps) {
	const [hidden, setHidden] = useState(() => readStored("wisp:hidden") === "1");
	const [putAway, setPutAway] = useState(false);
	const [returned, setReturned] = useState(false);
	if (hidden) {
		return (
			<button
				ref={putAway ? focusIfLost : undefined}
				type="button"
				className="wisp-tab"
				onClick={() => {
					writeStored("wisp:hidden", null);
					setReturned(true);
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
			takeFocus={returned}
			onHide={() => {
				writeStored("wisp:hidden", "1");
				setPutAway(true);
				setHidden(true);
			}}
		/>
	);
}

function labelFor(snapshot: WispSnapshot, hiding: boolean): string {
	const { phase, canUseMic } = snapshot;
	if (hiding) return "Wisp is hiding in a full stop somewhere on the page. Press to find it.";
	if (snapshot.consent && !snapshot.caption) return "Wisp is getting ready to speak.";
	if (snapshot.consent)
		return "Wisp is asking permission to listen. Press to allow, or press a letter to type instead.";
	if (phase === "closed") {
		return "Wisp, Sohel's AI sidekick. Press and ask anything about Sohel, out loud. Type hide to put it away.";
	}
	if (phase === "thinking" || phase === "speaking") {
		return "Wisp is talking. Press to interrupt. Its controls follow.";
	}
	if (phase === "listening" || phase === "hearing") {
		const ears =
			snapshot.heardBy === "browser" ? " Your browser's speech service may hear the words." : "";
		return `Wisp is listening, microphone on.${ears} Press to stop listening.`;
	}
	return canUseMic ? "Wisp. Press and talk." : "Wisp. Type a question below.";
}

function Companion({
	settings,
	awaken,
	onAwake,
	takeFocus,
	onHide,
}: Omit<CompanionProps, "awaken"> & {
	awaken: boolean;
	takeFocus: boolean;
	onHide: () => void;
}) {
	const navigate = useNavigate();
	const pathname = useRouterState({ select: (state) => state.location.pathname });
	const [controller] = useState(() => new WispController(settings, pathname, awaken));
	const awoke = useEffectEvent(() => onAwake?.());
	const { session } = controller;

	const rootRef = useRef<HTMLDivElement>(null);
	const canvasRef = useRef<HTMLCanvasElement>(null);
	const buttonRef = useRef<HTMLButtonElement>(null);
	const fallbackRef = useRef<HTMLDivElement>(null);
	const presenceRef = useRef<HTMLDivElement>(null);
	const [draft, setDraft] = useState("");

	useEffect(() => controller.configure(settings), [controller, settings]);
	useEffect(() => controller.setPath(pathname), [controller, pathname]);
	useEffect(() => {
		controller.setNavigate((href) => navigate({ to: href as never }).then(() => {}));
		controller.setOnHide(onHide);
	}, [controller, navigate, onHide]);

	useEffect(() => {
		const [root, canvas, button, fallback, presence] = [
			rootRef.current,
			canvasRef.current,
			buttonRef.current,
			fallbackRef.current,
			presenceRef.current,
		];
		if (!root || !canvas || !button || !fallback || !presence) return;
		const detach = controller.attach({ root, canvas, button, fallback, presence }, () => awoke());
		if (takeFocus) button.focus({ preventScroll: true });
		return detach;
	}, [controller, takeFocus]);
	const disposal = useRef(0);
	useEffect(() => {
		window.clearTimeout(disposal.current);
		return () => {
			disposal.current = window.setTimeout(() => controller.dispose(), 0);
		};
	}, [controller]);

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
	const hiding = useSyncExternalStore(
		controller.subscribeHiding,
		controller.getHiding,
		controller.getHiding,
	);
	const open = snapshot.phase !== "closed";

	useEffect(() => controller.conversationChanged(), [controller, open]);
	const asking = snapshot.consent && !snapshot.typing;
	useEffect(() => {
		if (!asking) return;
		const from = window.scrollY;
		const leave = () => {
			if (Math.abs(window.scrollY - from) > SCROLL_AWAY_PX) controller.end();
		};
		window.addEventListener("scroll", leave, { passive: true });
		return () => window.removeEventListener("scroll", leave);
	}, [asking, controller]);

	const onWispKey = (event: ReactKeyboardEvent) => {
		if (event.key.length !== 1 || event.metaKey || event.ctrlKey || event.altKey) return;
		if (event.key === " ") return;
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
				<canvas ref={canvasRef} className="wisp__canvas" aria-hidden="true" />
				<div ref={fallbackRef} className="wisp__fallback" aria-hidden="true">
					<svg viewBox="-50 -50 100 100" className="wisp__effects">
						{[-1, 1].map((side) => (
							<g key={side} transform={`scale(${side} 1)`}>
								<g className="wisp__bud">
									<circle cx="61" cy="-82" r="16" />
									<circle cx="54" cy="-82" r="3" fill="#0d0b18" />
									<circle cx="66" cy="-82" r="3" fill="#0d0b18" />
								</g>
							</g>
						))}
						<polyline
							fill="none"
							stroke="currentColor"
							strokeWidth="3.5"
							strokeLinecap="round"
							strokeLinejoin="round"
						/>
					</svg>
					<span className="wisp__eye" />
					<span className="wisp__eye" />
					<span className="wisp__mouth" />
				</div>
				<button
					ref={buttonRef}
					type="button"
					className="wisp__body"
					aria-label={labelFor(snapshot, hiding)}
					aria-keyshortcuts="Escape"
					onClick={() => controller.tap()}
					onKeyDown={onWispKey}
					onPointerEnter={() => controller.prepare({ linger: true })}
					onPointerLeave={() => controller.passBy()}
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
				onType={() => controller.startTyping()}
				onEars={() => controller.toggleEars()}
				onMute={() => controller.toggleMute()}
				onCaptions={() => controller.toggleCaptions()}
				onEnd={() => controller.end()}
			/>
			{debugging() ? <WispDebug controller={controller} /> : null}
		</>
	);
}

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
