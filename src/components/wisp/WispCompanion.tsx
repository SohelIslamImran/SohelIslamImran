import { useNavigate, useRouterState } from "@tanstack/react-router";
import {
	useEffect,
	useRef,
	useState,
	useSyncExternalStore,
	type KeyboardEvent as ReactKeyboardEvent,
} from "react";
import type { WispClientSettings } from "../../lib/wisp/settings";
import { WispBubble } from "./WispBubble";
import { WispController, readStored, writeStored } from "./controller";
import type { WispSnapshot } from "./session";
import "../../styles/wisp.css";

export default function WispCompanion({ settings }: { settings: WispClientSettings }) {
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
		return "Wisp is listening. Press to stop listening.";
	}
	return canUseMic ? "Wisp. Press and talk." : "Wisp. Type a question below.";
}

function Companion({ settings, onHide }: { settings: WispClientSettings; onHide: () => void }) {
	const navigate = useNavigate();
	const pathname = useRouterState({ select: (state) => state.location.pathname });
	const [controller] = useState(() => new WispController(settings, pathname));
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
		return controller.attach({
			root,
			glass,
			canvas,
			button,
			zzz,
			bubble: () => bubbleRef.current,
		});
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
	const open = snapshot.phase !== "closed";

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
			<div ref={rootRef} className="wisp" data-phase={snapshot.phase}>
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
			{open ? (
				<WispBubble
					ref={bubbleRef}
					snapshot={snapshot}
					draft={draft}
					onDraftChange={setDraft}
					onAsk={(text) => controller.ask(text)}
				/>
			) : thought ? (
				<button
					ref={thoughtRef}
					type="button"
					className="wisp-thought"
					data-side="left"
					data-intro={thought.intro ? "true" : undefined}
					onClick={() => controller.accept(thought)}
					onPointerEnter={() => controller.prepare()}
					onFocus={() => controller.prepare()}
				>
					{thought.line}
				</button>
			) : null}
		</>
	);
}
