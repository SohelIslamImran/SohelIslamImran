import {
	useEffect,
	useId,
	useReducer,
	useRef,
	useState,
	type CSSProperties,
	type KeyboardEvent,
	type PointerEvent as ReactPointerEvent,
} from "react";
import { useHydrated, useOffscreenPause, usePrefersReducedMotion } from "@/components/motion";
import { Tag } from "@/components/ui/portfolio";
import { cn } from "@/lib/utils";
import { LayerMini } from "./hero/LayerMinis";
import { initialRun, runReducer } from "./hero/request-run";
import { useFirstView } from "./hero/use-first-view";
import { useRunVisibility } from "./hero/use-run-visibility";
import { traceLineFor } from "./request-trace";
import { STACK_LAYERS, type StackLayer } from "./stack-layers";

interface StackTraceProps {
	layers?: readonly StackLayer[];
	className?: string;
}

const RUN_LABELS = {
	idle: "Send a request",
	running: "Pause",
	paused: "Resume",
	done: "Replay request",
} as const;

/** The send button's icon for one run state; idle and done share the arrow. */
function RunGlyph({ status }: { status: keyof typeof RUN_LABELS }) {
	return (
		<svg viewBox="0 0 16 16" aria-hidden="true" focusable="false">
			{status === "running" ? (
				<path d="M5.5 3.5v9m5-9v9" />
			) : status === "paused" ? (
				<path d="M5.5 3.5v9l6-4.5z" fill="currentColor" />
			) : (
				<>
					<path d="M8 2.2v9.2" />
					<path d="m4.4 8 3.6 3.6L11.6 8" />
					<path d="M3 14.2h10" opacity="0.6" />
				</>
			)}
		</svg>
	);
}

/**
 * Spin follows the finger up to 30°, then resists: each extra degree of drag
 * turns it less, approaching 50°, instead of stopping dead at a wall.
 */
function rubberbandSpin(raw: number): number {
	const free = 30;
	const give = 20;
	const over = Math.abs(raw) - free;
	if (over <= 0) return raw;
	return Math.sign(raw) * (free + (over * give * 0.55) / (give + 0.55 * over));
}

const pad = (value: number) => String(value).padStart(2, "0");

/** The calm tour: how long each layer stays before the pulse moves on. */
const TOUR_MS = 4500;
/** "Send a request": one hop per layer, then a longer beat to land. */
const SEND_STEP_MS = 760;
const SEND_LAND_MS = 1500;
/** Reduced motion: the selection steps on this beat with nothing travelling. */
const STILL_STEP_MS = 260;
/**
 * The first run plays by itself once the stack is in view. On load it waits
 * for the headline to settle; scrolled into view later, it starts sooner.
 */
const AUTO_RUN_LOAD_MS = 900;
const AUTO_RUN_SCROLL_MS = 350;

/**
 * The Stack Trace: six isometric glass planes, one per layer of his work,
 * stacked in real CSS 3D with a trace line through their centres.
 *
 * - It opens by itself: once the stack is first in view, one request runs
 *   down the planes (silently for screen readers), then the calm tour takes
 *   over from where it landed. The pause button stops both.
 * - A calm tour: each layer stays for a few seconds while the depth rail's
 *   thumb fills like a timer, then the pulse drops to the next plane and the
 *   card crossfades to it (old copy leaves toward where it now sits, new copy
 *   arrives from the other side), the counter rolls, and the trace highlight
 *   glides. It holds while the pointer or keyboard focus is on it and while
 *   off-screen, has a pause button, and stops for good once a layer is picked.
 * - The labels beside the stack are a vertical tablist (arrows, Home, End);
 *   planes are clickable and tappable too. Hovering a label only points at
 *   its layer. The selected plane lifts, lights, and its miniature comes
 *   alive. The request trace always shows all six lines; the lines the
 *   request has reached are lit.
 * - "Send a request" plays one run: a pulse travels down the trace line,
 *   layer by layer, and the inspector follows it, then it rests. With reduced
 *   motion nothing travels; the selection steps on a short beat instead.
 * - The stack tilts with the pointer and eases apart while the pointer is
 *   over it or on a sideways drag (touch too). "Pull apart" pins it wider
 *   still, with each layer's name written on its plane.
 * - Every label and panel is in the server HTML; with JS off or reduced
 *   motion it is a still, complete composition. Sizes never change.
 */
export function StackTrace({ layers = STACK_LAYERS, className }: StackTraceProps) {
	const baseId = useId();
	const count = layers.length;
	const [selected, setSelected] = useState(0);
	const [pinned, setPinned] = useState(false);
	/** Mouse over the 3D scene: eases the stack apart. */
	const [hovering, setHovering] = useState(false);
	const [dragging, setDragging] = useState(false);
	const [run, dispatch] = useReducer(runReducer, initialRun);
	const [announcement, setAnnouncement] = useState("");
	/** Mouse over a label: highlights that layer without changing the selection. */
	const [hovered, setHovered] = useState<number | null>(null);
	/** The calm tour; off for good once the visitor picks a layer. */
	const [touring, setTouring] = useState(true);
	/** The first run plays by itself; the tour waits for it, and any choice cancels it. */
	const [autoRun, setAutoRun] = useState<"pending" | "playing" | "off">("pending");
	/** Pointer or keyboard focus inside: the tour holds while someone reads. */
	const [pointerInside, setPointerInside] = useState(false);
	const [focusWithin, setFocusWithin] = useState(false);
	const hydrated = useHydrated();
	const reducedMotion = usePrefersReducedMotion();
	const rootRef = useRef<HTMLDivElement>(null);
	const rigRef = useRef<HTMLDivElement>(null);
	const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);
	const drag = useRef<{ id: number; x: number; y: number; moved: boolean } | null>(null);
	const suppressClick = useRef(false);
	useOffscreenPause(rootRef, count > 0);
	const runVisible = useRunVisibility(rootRef, count > 0);
	const firstView = useFirstView(rootRef, hydrated && autoRun === "pending" && count > 1);

	const last = count - 1;
	const lastLayerName = layers[last]?.name ?? "the last layer";
	const sending = run.status === "running" || run.status === "paused";
	const active = Math.min(sending ? run.layer : selected, Math.max(0, last));
	const runPaused = run.status === "paused" || (sending && !runVisible);
	const autoWaiting = autoRun === "pending" && !reducedMotion;
	const tourOn = hydrated && touring && !sending && !autoWaiting && !reducedMotion && count > 1;
	const stepMs = sending
		? reducedMotion
			? STILL_STEP_MS
			: active === last
				? SEND_LAND_MS
				: SEND_STEP_MS
		: TOUR_MS;
	const moving = (sending && !reducedMotion) || tourOn;
	/** Playing by itself (the opening run, then the tour): the pause button stops both. */
	const autoplaying =
		hydrated && touring && !reducedMotion && count > 1 && (sending ? autoRun === "playing" : true);

	useEffect(() => {
		if (!sending || runPaused || count === 0) return;
		const timer = window.setTimeout(() => {
			if (document.visibilityState === "hidden") return;
			if (active < last) {
				dispatch({ type: "step", last });
			} else {
				setSelected(last);
				dispatch({ type: "finish" });
				// The visitor didn't ask for the opening run, so it plays silently.
				if (autoRun !== "playing") setAnnouncement(`The request reached ${lastLayerName}.`);
				setAutoRun("off");
			}
		}, stepMs);
		return () => window.clearTimeout(timer);
	}, [sending, runPaused, count, active, last, lastLayerName, run.key, stepMs, autoRun]);

	// The opening run: once the stack is first in view, and only while nobody is
	// reading it (pointer or keyboard inside). Under reduced motion nothing plays.
	const holding = pointerInside || focusWithin;
	useEffect(() => {
		if (!firstView || autoRun !== "pending" || reducedMotion || holding || !runVisible) return;
		const timer = window.setTimeout(
			() => {
				setAutoRun("playing");
				dispatch({ type: "send" });
			},
			firstView === "load" ? AUTO_RUN_LOAD_MS : AUTO_RUN_SCROLL_MS,
		);
		return () => window.clearTimeout(timer);
	}, [firstView, autoRun, reducedMotion, holding, runVisible]);

	if (count === 0) return null;

	// A run eases the stack apart so the pulse has room to travel between planes.
	const open = pinned || hovering || dragging || (sending && !reducedMotion);

	const select = (index: number, { focus = false } = {}) => {
		const next = Math.max(0, Math.min(count - 1, index));
		dispatch({ type: "cancel" });
		setAutoRun("off");
		setTouring(false);
		setSelected(next);
		if (focus) tabRefs.current[next]?.focus();
	};

	const advanceTour = () => setSelected((value) => (value + 1) % count);

	const playRequest = () => {
		if (sending) {
			dispatch({ type: "toggle" });
			const layer = layers[active]?.name;
			setAnnouncement(
				run.status === "paused" ? `Tracing again from ${layer}.` : `Paused at ${layer}.`,
			);
			return;
		}
		// The tour waits out the run and picks up again from where it lands.
		setAutoRun("off");
		dispatch({ type: "send" });
		setAnnouncement("Tracing a request through the stack.");
	};

	const onTabKeyDown = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
		// In a narrow container the labels form a two-column grid: Up and Down
		// move by a row there, Left and Right by one label.
		const row = (rootRef.current?.offsetWidth ?? Infinity) <= 480 ? 2 : 1;
		let next: number;
		switch (event.key) {
			case "ArrowDown":
				next = Math.min(count - 1, index + row);
				break;
			case "ArrowRight":
				next = (index + 1) % count;
				break;
			case "ArrowUp":
				next = Math.max(0, index - row);
				break;
			case "ArrowLeft":
				next = (index - 1 + count) % count;
				break;
			case "Home":
				next = 0;
				break;
			case "End":
				next = count - 1;
				break;
			default:
				return;
		}
		event.preventDefault();
		select(next, { focus: true });
	};

	const setRigVar = (name: string, value: number) => {
		rigRef.current?.style.setProperty(name, `${value.toFixed(2)}deg`);
	};

	// Pointer tilt (mouse only): a few degrees, eased by a CSS transition.
	const onRootPointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
		if (reducedMotion || event.pointerType !== "mouse" || drag.current?.moved) return;
		const rect = event.currentTarget.getBoundingClientRect();
		const x = (event.clientX - rect.left) / rect.width - 0.5;
		const y = (event.clientY - rect.top) / rect.height - 0.5;
		setRigVar("--st-tilt-z", x * 10);
		setRigVar("--st-tilt-x", y * -8);
	};
	const resetTilt = () => {
		setRigVar("--st-tilt-z", 0);
		setRigVar("--st-tilt-x", 0);
	};

	// A sideways drag spins the stack and pulls it apart; vertical stays scroll.
	const onScenePointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
		if (reducedMotion || event.button !== 0) return;
		drag.current = { id: event.pointerId, x: event.clientX, y: event.clientY, moved: false };
	};
	const onScenePointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
		const current = drag.current;
		if (!current || current.id !== event.pointerId) return;
		const dx = event.clientX - current.x;
		if (!current.moved) {
			if (Math.abs(dx) < 8 || Math.abs(dx) < Math.abs(event.clientY - current.y)) return;
			current.moved = true;
			event.currentTarget.setPointerCapture(event.pointerId);
			setDragging(true);
		}
		setRigVar("--st-spin", rubberbandSpin(dx * 0.3));
	};
	const endDrag = (event: ReactPointerEvent<HTMLDivElement>) => {
		const current = drag.current;
		if (!current || current.id !== event.pointerId) return;
		drag.current = null;
		if (!current.moved) return;
		suppressClick.current = true;
		window.setTimeout(() => {
			suppressClick.current = false;
		}, 0);
		// The stack springs back quicker than a tour step turns: a slow return
		// reads as the UI disagreeing with the drag.
		const rig = rigRef.current;
		if (rig) {
			rig.style.transitionDuration = "420ms";
			window.setTimeout(() => rig.style.removeProperty("transition-duration"), 420);
		}
		setRigVar("--st-spin", 0);
		setDragging(false);
	};

	const tabId = (index: number) => `${baseId}-tab-${index}`;
	const panelId = (index: number) => `${baseId}-panel-${index}`;

	return (
		<div
			ref={rootRef}
			data-slot="stack-trace"
			data-wisp-target="stack-trace"
			className={cn("st relative min-w-0", className)}
			data-open={open ? "" : undefined}
			data-pinned={pinned ? "" : undefined}
			data-moving={moving ? "" : undefined}
			data-touring={tourOn ? "" : undefined}
			data-hold={tourOn && (pointerInside || focusWithin) ? "" : undefined}
			data-sending={sending && !reducedMotion ? "" : undefined}
			data-run-paused={runPaused ? "" : undefined}
			data-landing={moving && active === last ? "" : undefined}
			data-first={moving && active === 0 ? "" : undefined}
			style={
				{
					"--count": count,
					"--mid": last / 2,
					"--active": active,
					"--to": Math.min(active + 1, last),
					"--step": `${stepMs}ms`,
					"--col": Math.floor(active / 3),
					"--row": active % 3,
				} as CSSProperties
			}
			onPointerEnter={(event) => {
				if (event.pointerType === "mouse") setPointerInside(true);
			}}
			onPointerLeave={() => {
				setPointerInside(false);
				resetTilt();
			}}
			onPointerMove={onRootPointerMove}
			onFocus={(event) => {
				if (event.target instanceof HTMLElement)
					setFocusWithin(event.target.matches(":focus-visible"));
			}}
			onBlur={(event) => {
				if (!event.currentTarget.contains(event.relatedTarget as Node | null))
					setFocusWithin(false);
			}}
		>
			<div className="st-head">
				<p className="mono-label m-0 min-w-0 text-muted-foreground">
					<span className="text-primary-text">Stack trace</span>
					<span className="st-head-sub">
						<span aria-hidden="true"> · </span>
						One request, {count === 6 ? "six" : count} layers
					</span>
				</p>
				<div className="st-actions">
					<button
						type="button"
						className="st-pull st-send"
						data-busy={sending ? "" : undefined}
						onClick={playRequest}
						onKeyDown={(event) => {
							if (sending) onTabKeyDown(event, active);
						}}
					>
						<span className="st-send-labels">
							{Object.entries(RUN_LABELS).map(([status, label]) => (
								<span key={status} aria-hidden={run.status !== status || undefined}>
									<RunGlyph status={status as keyof typeof RUN_LABELS} />
									{label}
								</span>
							))}
						</span>
					</button>
					<button
						type="button"
						className="st-pull"
						aria-pressed={pinned}
						onClick={() => setPinned((value) => !value)}
					>
						<svg viewBox="0 0 16 16" aria-hidden="true" focusable="false">
							<path d="M8 1.8 13.5 5 8 8.2 2.5 5Z" />
							<path d="m2.5 8.4 5.5 3.2 5.5-3.2" opacity="0.7" />
							<path d="m2.5 11.6 5.5 3.2 5.5-3.2" opacity="0.45" />
						</svg>
						<span>Pull apart</span>
					</button>
				</div>
			</div>

			<div className="st-body">
				{/* Decorative 3D scene. The tablist beside it is the real control. */}
				<div
					className="st-scene"
					aria-hidden="true"
					onPointerEnter={(event) => {
						if (!reducedMotion && event.pointerType === "mouse") setHovering(true);
					}}
					onPointerLeave={() => setHovering(false)}
					onPointerDown={onScenePointerDown}
					onPointerMove={onScenePointerMove}
					onPointerUp={endDrag}
					onPointerCancel={endDrag}
				>
					<span className="st-glow" />
					<div ref={rigRef} className="st-rig" data-dragging={dragging ? "" : undefined}>
						{layers.map((layer, index) => (
							<span
								key={`shadow-${layer.id}`}
								className="st-shadow"
								data-active={index === active ? "" : undefined}
								data-floor={index === last ? "" : undefined}
								style={{ "--i": index } as CSSProperties}
							/>
						))}
						<span className="st-wire" />
						<span className="st-wire st-wire-lit" />
						{layers.map((layer, index) => (
							<div
								key={layer.id}
								className="st-plane"
								data-active={index === active ? "" : undefined}
								data-lit={index < active ? "" : undefined}
								data-hover={index === hovered ? "" : undefined}
								style={{ "--i": index } as CSSProperties}
								onClick={() => {
									if (!suppressClick.current) select(index);
								}}
							>
								<span className="st-plane-index">{pad(index + 1)}</span>
								<span className="st-plane-name">{layer.name}</span>
								<svg viewBox="0 0 100 100" className="st-mini" focusable="false">
									<LayerMini id={layer.id} />
								</svg>
							</div>
						))}
						<span key={`dot-${run.key}-${active}-${moving}`} className="st-dot">
							<span className="st-dot-core" />
						</span>
						<span key={`land-${active}`} className="st-land" />
					</div>
				</div>

				<div
					role="tablist"
					aria-orientation="vertical"
					aria-label="Layers of a product"
					className="st-tabs"
				>
					{layers.map((layer, index) => {
						const selected = index === active;
						return (
							<button
								key={layer.id}
								ref={(element) => {
									tabRefs.current[index] = element;
								}}
								type="button"
								role="tab"
								id={tabId(index)}
								aria-selected={selected}
								aria-controls={panelId(index)}
								tabIndex={selected ? 0 : -1}
								className="st-tab"
								data-active={selected ? "" : undefined}
								data-lit={index < active ? "" : undefined}
								style={{ "--i": index } as CSSProperties}
								onClick={() => select(index)}
								data-hover={index === hovered ? "" : undefined}
								onPointerEnter={(event) => {
									// Hover only points at the layer; a click, tap, or key selects it.
									if (event.pointerType === "mouse") setHovered(index);
								}}
								onPointerLeave={() => setHovered(null)}
								onKeyDown={(event) => onTabKeyDown(event, index)}
							>
								<span className="st-tab-lead" aria-hidden="true" />
								<span className="st-tab-index" aria-hidden="true">
									{pad(index + 1)}
								</span>
								<span className="st-tab-name">{layer.name}</span>
							</button>
						);
					})}
				</div>
			</div>

			<div className="st-card">
				<div className="st-card-head">
					<span className="mono-label st-count text-muted-foreground" aria-hidden="true">
						<span className="st-odo text-primary-text">
							<span className="st-odo-strip">
								{layers.map((layer, index) => (
									<span key={layer.id}>{pad(index + 1)}</span>
								))}
							</span>
						</span>
						<span>/ {pad(count)}</span>
					</span>
					{/* Depth rail: one segment per layer; the thumb glides to the selection. */}
					<span className="st-rail" aria-hidden="true">
						{layers.map((layer, index) => (
							<span
								key={layer.id}
								className="st-rail-seg"
								data-lit={index <= active ? "" : undefined}
							/>
						))}
						<span className="st-rail-thumb">
							{tourOn ? (
								<span
									key={`${run.key}-${active}`}
									className="st-rail-fill"
									onAnimationEnd={advanceTour}
								/>
							) : null}
						</span>
					</span>
					{count > 1 ? (
						<button
							type="button"
							className="st-play"
							disabled={hydrated && reducedMotion}
							onClick={() => {
								if (sending) setSelected(active);
								setAutoRun("off");
								if (autoplaying) {
									dispatch({ type: "cancel" });
									setTouring(false);
									return;
								}
								dispatch({ type: "cancel" });
								setPointerInside(false);
								setFocusWithin(false);
								setTouring(true);
							}}
						>
							{autoplaying ? (
								<svg viewBox="0 0 12 12" aria-hidden="true" focusable="false">
									<path
										d="M3.5 2.5v7M8.5 2.5v7"
										stroke="currentColor"
										strokeWidth="1.6"
										strokeLinecap="round"
									/>
								</svg>
							) : (
								<svg viewBox="0 0 12 12" aria-hidden="true" focusable="false">
									<path d="M3.5 2.2v7.6L9.8 6z" fill="currentColor" />
								</svg>
							)}
							<span className="sr-only">
								{autoplaying ? "Pause the layer tour" : "Play the layer tour"}
							</span>
						</button>
					) : null}
				</div>
				<div className="st-panels">
					{layers.map((layer, index) => {
						const selected = index === active;
						return (
							<div
								key={layer.id}
								role="tabpanel"
								id={panelId(index)}
								aria-labelledby={tabId(index)}
								tabIndex={selected ? 0 : -1}
								className="st-panel"
								inert={!selected}
								data-active={selected ? "" : undefined}
								data-pos={index < active ? "before" : index > active ? "after" : undefined}
							>
								<p className="st-panel-title">{layer.name}</p>
								<p className="st-panel-copy">{layer.sentence}</p>
								<ul aria-label={`${layer.name} tools`} className="st-panel-tools">
									{layer.tools.map((tool) => (
										<li key={tool}>
											<Tag>{tool}</Tag>
										</li>
									))}
								</ul>
							</div>
						);
					})}
				</div>
				<ol className="st-log" aria-label="Request trace">
					{layers.map((layer, index) => {
						const trace = traceLineFor(layer.id, layer.name);
						return (
							<li
								key={layer.id}
								className="st-log-line"
								data-lit={index <= active ? "" : undefined}
								data-active={index === active ? "" : undefined}
								data-now={sending && index === active ? "" : undefined}
								aria-current={index === active ? "step" : undefined}
							>
								<span className="st-log-i" aria-hidden="true">
									{pad(index + 1)}
								</span>
								<span className="st-log-k">{trace.verb}</span>{" "}
								<span className="st-log-d">{trace.detail}</span>
							</li>
						);
					})}
				</ol>
				<p className="sr-only" role="status">
					{announcement}
				</p>
			</div>
		</div>
	);
}
