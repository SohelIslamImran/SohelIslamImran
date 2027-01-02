import "./screens.css";
import {
	useEffect,
	useId,
	useRef,
	useState,
	useSyncExternalStore,
	type KeyboardEvent,
} from "react";
import { tabStep } from "../home/tab-step";
import { cn } from "../../lib/utils";
import type { ScreenSet } from "./screens";

const STACKED = "(min-width: 1024px)";

function watchStacked(changed: () => void) {
	const query = window.matchMedia(STACKED);
	query.addEventListener("change", changed);
	return () => query.removeEventListener("change", changed);
}

const isStacked = () => window.matchMedia(STACKED).matches;
const notStacked = () => false;

export function ScreenTour({ title, set }: { title: string; set: ScreenSet }) {
	if (!set.onPhone) return <Tour title={title} set={set} />;
	return (
		<>
			<Tour title={title} set={set} className="max-sm:hidden!" />
			<Tour title={title} set={set.onPhone} className="sm:hidden!" />
		</>
	);
}

function Tour({
	title,
	set,
	className,
}: {
	title: string;
	set: NonNullable<ScreenSet["onPhone"]>;
	className?: string;
}) {
	const id = useId();
	const wide = useSyncExternalStore(watchStacked, isStacked, notStacked);
	const [active, setActive] = useState(0);
	const tabs = useRef<(HTMLButtonElement | null)[]>([]);
	const current = set.screens[active] ?? set.screens[0];
	const moved = useRef(false);

	useEffect(() => {
		if (!moved.current) return;
		tabs.current[active]?.scrollIntoView({ block: "nearest", inline: "center" });
	}, [active]);

	if (!current) return null;

	const select = (index: number) => {
		moved.current = true;
		setActive(index);
	};

	const onKeyDown = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
		const next = tabStep(event.key, index, set.screens.length, 1);
		if (next === null) return;
		event.preventDefault();
		select(next);
		tabs.current[next]?.focus({ preventScroll: true });
	};

	return (
		<div className={cn("tour", className)} data-device={set.device}>
			<div
				role="tablist"
				aria-label={title}
				aria-orientation={wide && set.device === "phone" ? "vertical" : undefined}
				className="tour-tabs"
			>
				{set.screens.map((screen, index) => (
					<button
						key={screen.id}
						ref={(element) => {
							tabs.current[index] = element;
						}}
						type="button"
						role="tab"
						id={`${id}-tab-${screen.id}`}
						aria-selected={index === active}
						aria-controls={`${id}-panel`}
						tabIndex={index === active ? 0 : -1}
						className="tour-tab"
						onClick={() => select(index)}
						onKeyDown={(event) => onKeyDown(event, index)}
					>
						{screen.tab}
					</button>
				))}
			</div>
			<div
				role="tabpanel"
				id={`${id}-panel`}
				aria-labelledby={`${id}-tab-${current.id}`}
				tabIndex={0}
				className="tour-panel"
			>
				<div className="tour-words">
					<p key={current.id} className="tour-text">
						{current.text}
					</p>
					<p className="tour-note">{set.note}</p>
				</div>
				<div className="tour-stage">
					<div className="dv" data-device={set.device}>
						{set.screens.map((screen, index) => (
							<img
								key={screen.id}
								src={screen.src}
								alt={index === active ? screen.alt : ""}
								aria-hidden={index === active ? undefined : true}
								data-active={index === active ? "" : undefined}
								data-side={index < active ? "before" : undefined}
								width={screen.width}
								height={screen.height}
								loading="lazy"
								decoding="async"
								draggable={false}
							/>
						))}
					</div>
				</div>
			</div>
		</div>
	);
}
