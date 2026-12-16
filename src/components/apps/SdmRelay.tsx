import { useEffect, useRef, useState, type CSSProperties } from "react";
import { apps } from "../../content/apps";
import type { SampleLink } from "../../content/sdm";
import { AppIcon } from "./Shell";
import { active, advance, openLanes, progress, throughput, type Lane } from "./lanes";

type Phase = "reading" | "found" | "running" | "paused" | "done";
const seconds = 7;
const announcements: Record<Phase, string> = {
	reading: "Reading the link",
	found: "Versions found",
	running: "Downloading",
	paused: "Paused",
	done: "Finished and verified",
};

function format(megabytes: number) {
	return megabytes >= 1000 ? (megabytes / 1000).toFixed(2) + " GB" : Math.round(megabytes) + " MB";
}

function Art({ link, done }: { link: SampleLink; done: boolean }) {
	const [deep, glow, light] = link.art;
	return (
		<div
			className="sdm-art"
			data-done={done || undefined}
			style={{ "--deep": deep, "--glow": glow, "--light": light } as CSSProperties}
		>
			<i />
		</div>
	);
}

function Streams({ count, running }: { count: number; running: boolean }) {
	return (
		<svg className="sdm-streams" data-running={running || undefined} viewBox="0 0 200 90">
			{Array.from({ length: count }, (_, i) => {
				const x = 10 + (180 * i) / Math.max(1, count - 1);
				return (
					<path key={i} d={`M${x} 0C${x} 45 100 40 100 90`} style={{ "--i": i } as CSSProperties} />
				);
			})}
		</svg>
	);
}

function Home({ done, onReturn }: { done: boolean; onReturn: () => void }) {
	return (
		<div className="relay-home">
			<div className="relay-apps" aria-hidden="true">
				{apps.map((app) => (
					<AppIcon key={app.id} id={app.id} />
				))}
				{Array.from({ length: 8 }, (_, i) => (
					<i key={i} />
				))}
			</div>
			<p>{done ? "It finished while you were away." : "You left. SDM keeps going."}</p>
			<button type="button" onClick={onReturn}>
				Open SDM
			</button>
		</div>
	);
}

function Transfer({
	link,
	size,
	lanes,
	phase,
	onToggle,
	onAgain,
	onLeave,
}: {
	link: SampleLink;
	size: number;
	lanes: readonly Lane[];
	phase: Phase;
	onToggle: () => void;
	onAgain: () => void;
	onLeave: () => void;
}) {
	const share = progress(lanes);
	const rate = throughput(lanes) * size;
	const left = rate ? ((1 - share) * size) / rate : 0;
	const done = phase === "done";
	return (
		<>
			<div className="relay-bar" aria-hidden="true">
				{lanes.map((lane) => (
					<i
						key={lane.id}
						data-active={active(lane) || undefined}
						style={{
							left: lane.start * 100 + "%",
							width: (lane.head - lane.start) * 100 + "%",
						}}
					/>
				))}
			</div>
			<div className="relay-stats">
				<span>
					<b>{Math.floor(share * 100)}%</b> of {format(size)}
				</span>
				<span>
					{done
						? "Verified · saved to Library"
						: `${lanes.filter(active).length} ${link.peers} · ${rate.toFixed(1)} MB/s · ${left.toFixed(1)} s`}
				</span>
			</div>
			<div className="relay-actions">
				<button type="button" onClick={done ? onAgain : onToggle}>
					{done ? "Download again" : phase === "running" ? "Pause" : "Resume"}
				</button>
				{!done && (
					<button type="button" className="leave" onClick={onLeave}>
						Leave the app
					</button>
				)}
			</div>
		</>
	);
}

function Found({ link, onPick }: { link: SampleLink; onPick: (index: number) => void }) {
	return (
		<>
			<div className="relay-versions" role="group" aria-label="Choose a version">
				{link.versions.map((item, index) => (
					<button key={item.label} type="button" onClick={() => onPick(index)}>
						<b>{item.label}</b>
						<span>{format(item.size)}</span>
					</button>
				))}
			</div>
			<p className="relay-hint">Pick a version to start. Nothing leaves this page.</p>
		</>
	);
}

function useTransfer() {
	const [phase, setPhase] = useState<Phase>("found");
	const [lanes, setLanes] = useState<Lane[]>([]);
	const current = useRef<Lane[]>([]);

	useEffect(() => {
		if (phase !== "reading") return;
		const timer = setTimeout(() => setPhase("found"), 700);
		return () => clearTimeout(timer);
	}, [phase]);

	useEffect(() => {
		if (phase !== "running") return;
		let last = performance.now();
		let frame = requestAnimationFrame(function tick(now) {
			current.current = advance(current.current, Math.min(0.05, (now - last) / 1000));
			last = now;
			setLanes(current.current);
			if (current.current.some(active)) frame = requestAnimationFrame(tick);
			else setPhase("done");
		});
		return () => cancelAnimationFrame(frame);
	}, [phase]);

	return {
		phase,
		lanes,
		setPhase,
		read() {
			setLanes([]);
			setPhase("reading");
		},
		start(count: number) {
			current.current = openLanes(count, seconds);
			setLanes(current.current);
			setPhase("running");
		},
	};
}

function Body({
	link,
	version,
	transfer,
	onPick,
	onLeave,
}: {
	link: SampleLink;
	version: number;
	transfer: ReturnType<typeof useTransfer>;
	onPick: (index: number) => void;
	onLeave: () => void;
}) {
	const { phase, lanes } = transfer;
	return (
		<div className="relay-body">
			<div className="relay-url">
				<code>{link.url}</code>
			</div>
			<div className="relay-item">
				<div className="relay-lens">
					<Streams count={Math.min(link.lanes, 8)} running={phase === "running"} />
					<Art link={link} done={phase === "done"} />
				</div>
				<div>
					<strong>{phase === "reading" ? "Reading the link…" : link.title}</strong>
					<span>{phase === "reading" ? "Looking for versions" : link.kind}</span>
				</div>
			</div>
			{phase === "found" ? (
				<Found
					link={link}
					onPick={(index) => {
						onPick(index);
						transfer.start(link.lanes);
					}}
				/>
			) : phase === "reading" ? (
				<div className="relay-scan" aria-hidden="true" />
			) : (
				<Transfer
					link={link}
					size={link.versions[version]?.size ?? 0}
					lanes={lanes}
					phase={phase}
					onToggle={() => transfer.setPhase(phase === "running" ? "paused" : "running")}
					onAgain={() => transfer.setPhase("found")}
					onLeave={onLeave}
				/>
			)}
		</div>
	);
}

export function SdmRelay({ links }: { links: readonly SampleLink[] }) {
	const [linkIndex, setLinkIndex] = useState(0);
	const [version, setVersion] = useState(0);
	const [away, setAway] = useState(false);
	const transfer = useTransfer();
	const { phase, lanes } = transfer;
	const link = links[linkIndex]!;
	const share = progress(lanes);

	function copy(index: number) {
		setLinkIndex(index);
		setVersion(0);
		setAway(false);
		transfer.read();
	}

	return (
		<div id="demo" className="relay">
			<div className="relay-copy" role="group" aria-label="Copy a sample link">
				<span>Copy a link</span>
				{links.map((item, index) => (
					<button
						key={item.id}
						type="button"
						aria-pressed={index === linkIndex}
						onClick={() => copy(index)}
					>
						{item.label}
					</button>
				))}
			</div>
			<div
				className="relay-pane"
				data-phase={phase}
				data-away={away || undefined}
				style={{ "--p": share } as CSSProperties}
			>
				<div className="sdm-island" data-open={away || undefined}>
					{away && (
						<>
							<span className="ring" aria-hidden="true" />
							<b>{phase === "done" ? "Done" : Math.floor(share * 100) + "%"}</b>
						</>
					)}
				</div>
				{away ? (
					<Home done={phase === "done"} onReturn={() => setAway(false)} />
				) : (
					<Body
						link={link}
						version={version}
						transfer={transfer}
						onPick={setVersion}
						onLeave={() => setAway(true)}
					/>
				)}
			</div>
			<output className="sr">{announcements[phase]}</output>
		</div>
	);
}
