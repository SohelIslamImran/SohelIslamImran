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

function rubberbandSpin(raw: number): number {
	const free = 30;
	const give = 20;
	const over = Math.abs(raw) - free;
	if (over <= 0) return raw;
	return Math.sign(raw) * (free + (over * give * 0.55) / (give + 0.55 * over));
}

const TOUR_MS = 4500;
const SEND_STEP_MS = 760;
const AUTO_STEP_MS = 1700;
const SEND_LAND_MS = 1500;
const STILL_STEP_MS = 260;
const AUTO_RUN_IDLE_MS = 4000;
const AUTO_RUN_NUDGED_MS = 350;

export function StackTrace({ layers = STACK_LAYERS, className }: StackTraceProps) {
	const baseId = useId();
	const count = layers.length;
	const [selected, setSelected] = useState(0);
	const [pinned, setPinned] = useState(false);
	const [hovering, setHovering] = useState(false);
	const [dragging, setDragging] = useState(false);
	const [run, dispatch] = useReducer(runReducer, initialRun);
	const [announcement, setAnnouncement] = useState("");
	const [hovered, setHovered] = useState<number | null>(null);
	const [touring, setTouring] = useState(true);
	const [autoRun, setAutoRun] = useState<"pending" | "playing" | "off">("pending");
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
				: autoRun === "playing"
					? AUTO_STEP_MS
					: SEND_STEP_MS
		: TOUR_MS;
	const moving = (sending && !reducedMotion) || tourOn;
	const autoplaying =
		hydrated &&
		touring &&
		!reducedMotion &&
		count > 1 &&
		(sending ? autoRun === "playing" : !autoWaiting);

	useEffect(() => {
		if (!sending || runPaused || count === 0) return;
		const timer = window.setTimeout(() => {
			if (document.visibilityState === "hidden") return;
			if (active < last) {
				dispatch({ type: "step", last });
			} else {
				setSelected(autoRun === "playing" ? 0 : last);
				dispatch({ type: "finish" });
				if (autoRun !== "playing") setAnnouncement(`The request reached ${lastLayerName}.`);
				else setTouring(false);
				setAutoRun("off");
			}
		}, stepMs);
		return () => window.clearTimeout(timer);
	}, [sending, runPaused, count, active, last, lastLayerName, run.key, stepMs, autoRun]);

	const holding = pointerInside || focusWithin;
	const [nudged, setNudged] = useState(false);
	useEffect(() => {
		if (nudged || autoRun !== "pending") return;
		const nudge = () => setNudged(true);
		const options = { once: true, passive: true } as const;
		window.addEventListener("pointermove", nudge, options);
		window.addEventListener("scroll", nudge, options);
		window.addEventListener("keydown", nudge, options);
		return () => {
			window.removeEventListener("pointermove", nudge);
			window.removeEventListener("scroll", nudge);
			window.removeEventListener("keydown", nudge);
		};
	}, [nudged, autoRun]);
	useEffect(() => {
		if (!firstView || autoRun !== "pending" || reducedMotion || holding || !runVisible) return;
		const timer = window.setTimeout(
			() => {
				setAutoRun("playing");
				dispatch({ type: "send" });
			},
			nudged || firstView === "scroll" ? AUTO_RUN_NUDGED_MS : AUTO_RUN_IDLE_MS,
		);
		return () => window.clearTimeout(timer);
	}, [firstView, autoRun, reducedMotion, holding, runVisible, nudged]);

	if (count === 0) return null;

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
		setAutoRun("off");
		dispatch({ type: "send" });
		setAnnouncement("Tracing a request through the stack.");
	};

	const onTabKeyDown = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
		const column = (rootRef.current?.offsetWidth ?? Infinity) <= 480 ? Math.ceil(count / 2) : 0;
		let next: number;
		switch (event.key) {
			case "ArrowDown":
				next = Math.min(count - 1, index + 1);
				break;
			case "ArrowRight":
				next = column ? Math.min(count - 1, index + column) : (index + 1) % count;
				break;
			case "ArrowUp":
				next = Math.max(0, index - 1);
				break;
			case "ArrowLeft":
				next = column ? Math.max(0, index - column) : (index - 1 + count) % count;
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
									if (event.pointerType === "mouse") setHovered(index);
								}}
								onPointerLeave={() => setHovered(null)}
								onKeyDown={(event) => onTabKeyDown(event, index)}
							>
								<span className="st-tab-lead" aria-hidden="true" />
								<span className="st-tab-name">{layer.name}</span>
							</button>
						);
					})}
				</div>
			</div>

			<div className="st-card">
				<div className="st-card-head">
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
									›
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
