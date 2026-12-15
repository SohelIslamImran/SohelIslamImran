import { useEffect, useRef, useState, type CSSProperties } from "react";
import type { SampleLink } from "../../content/sdm";
import { active, advance, openLanes, progress, throughput, type Lane } from "./lanes";

type Phase = "idle" | "reading" | "found" | "running" | "paused" | "done";
const seconds = 7;
const announcements: Record<Phase, string> = {
	idle: "",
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

export function SdmRelay({ links }: { links: readonly SampleLink[] }) {
	const [linkIndex, setLinkIndex] = useState<number>();
	const [version, setVersion] = useState(0);
	const [phase, setPhase] = useState<Phase>("idle");
	const [lanes, setLanes] = useState<Lane[]>([]);
	const [away, setAway] = useState(false);
	const current = useRef<Lane[]>([]);
	const link = linkIndex === undefined ? undefined : links[linkIndex];
	const size = link?.versions[version]?.size ?? 0;
	const share = progress(lanes);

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

	function copy(index: number) {
		setLinkIndex(index);
		setVersion(0);
		setLanes([]);
		setAway(false);
		setPhase("reading");
	}
	function start(index: number) {
		if (!link) return;
		setVersion(index);
		current.current = openLanes(link.lanes, seconds);
		setLanes(current.current);
		setPhase("running");
	}

	const connections = lanes.filter(active).length;
	const rate = throughput(lanes) * size;
	const left = rate ? ((1 - share) * size) / rate : 0;
	const downloading = phase === "running" || phase === "paused";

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
					<div className="relay-home">
						<div className="relay-apps" aria-hidden="true">
							{Array.from({ length: 12 }, (_, i) => (
								<i key={i} />
							))}
						</div>
						<p>
							{phase === "done" ? "It finished while you were away." : "You left. SDM keeps going."}
						</p>
						<button type="button" onClick={() => setAway(false)}>
							Open SDM
						</button>
					</div>
				) : !link ? (
					<div className="relay-empty">
						<Streams count={3} running={false} />
						<p>Choose a sample link above. Nothing leaves this page.</p>
					</div>
				) : (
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
							<div className="relay-versions" role="group" aria-label="Choose a version">
								{link.versions.map((item, index) => (
									<button key={item.label} type="button" onClick={() => start(index)}>
										<b>{item.label}</b>
										<span>{format(item.size)}</span>
									</button>
								))}
							</div>
						) : phase === "reading" ? (
							<div className="relay-scan" aria-hidden="true" />
						) : (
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
									{phase === "done" ? (
										<span>Verified · saved to Library</span>
									) : (
										<span>
											{connections} {link.peers} · {rate.toFixed(1)} MB/s · {left.toFixed(1)} s
										</span>
									)}
								</div>
								<div className="relay-actions">
									{phase === "done" ? (
										<button type="button" onClick={() => setPhase("found")}>
											Download again
										</button>
									) : (
										<button
											type="button"
											onClick={() => setPhase(phase === "running" ? "paused" : "running")}
										>
											{phase === "running" ? "Pause" : "Resume"}
										</button>
									)}
									{downloading && (
										<button type="button" className="leave" onClick={() => setAway(true)}>
											Leave the app
										</button>
									)}
								</div>
							</>
						)}
					</div>
				)}
			</div>
			<output className="sr">{announcements[phase]}</output>
		</div>
	);
}
