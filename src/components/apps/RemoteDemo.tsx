import { useEffect, useRef, useState } from "react";
import { apps } from "../../content/apps";
import { modes, slides, spaces, type Mode } from "../../content/remac";
import { AppIcon } from "./Shell";
import { prefersReducedMotion } from "./useReducedMotion";

const example = "Send the next draft to Maya.";
type ScreenState = { mode: Mode; clicks: number; note: string; slide: number; space: number };
const initial: ScreenState = { mode: "pad", clicks: 0, note: "", slide: 0, space: 0 };

function WindowContent({ mode, slide, space, note, clicks }: ScreenState) {
	if (mode === "slides")
		return (
			<>
				<b>{slides[slide]}</b>
				<small>0{slide + 1} / 03</small>
			</>
		);
	if (mode === "spaces") {
		if (spaces[space] === "Terminal")
			return (
				<>
					<b>~/studio</b>
					<code>
						$ bun run build
						<br />✓ Ready to preview
					</code>
				</>
			);
		if (spaces[space] === "Photos") return <b>Golden hour</b>;
		return (
			<>
				<b>Project notes</b>
				<span>Review the latest build.</span>
			</>
		);
	}
	return (
		<>
			<b>Hello from Remac</b>
			{mode === "type" ? (
				<span className="live-text">{note}</span>
			) : (
				<>
					<span>Move the pointer. Tap to click.</span>
					<small>
						Clicks　<span data-count>{clicks}</span>
					</small>
				</>
			)}
		</>
	);
}
function Desktop({ mode, clicks, note, slide, space }: ScreenState) {
	const app = mode === "slides" ? "Keynote" : mode === "spaces" ? spaces[space] : "Notes";
	return (
		<div className="desktop" aria-hidden="true">
			<div className="menu">
				<b>{app}</b>　File　 Edit　 View　 Window
			</div>
			<div className="note" data-scene={app} data-slide={slide}>
				<div className="lights">
					<i />
					<i />
					<i />
				</div>
				<WindowContent mode={mode} clicks={clicks} note={note} slide={slide} space={space} />
			</div>
			<div className="little-dock">
				{apps.map((app) => (
					<AppIcon key={app.id} id={app.id} />
				))}
			</div>
			{mode === "pad" && (
				<svg className="pointer" viewBox="0 0 20 26">
					<path
						d="M2 2v20l5-5 4 8 4-2-4-8h8Z"
						stroke="white"
						strokeWidth="1.6"
						strokeLinejoin="round"
						fill="#14111d"
					/>
				</svg>
			)}
		</div>
	);
}

export function RemoteDemo() {
	const [scene, set] = useState(initial);
	const [playing, play] = useState(false);
	const stage = useRef<HTMLDivElement>(null);
	const point = useRef({ x: 32, y: 64 });
	const drag = useRef<{ x: number; y: number; left: number; top: number; moved: boolean } | null>(
		null,
	);
	const mode = scene.mode;
	function move(x: number, y: number) {
		const next = { x: Math.min(96, Math.max(0, x)), y: Math.min(92, Math.max(0, y)) };
		point.current = next;
		stage.current?.style.setProperty("--x", next.x + "%");
		stage.current?.style.setProperty("--y", next.y + "%");
	}
	function click() {
		set((s) => ({ ...s, clicks: s.clicks + 1 }));
		if (!prefersReducedMotion())
			stage.current
				?.querySelectorAll(".pointer")
				.forEach((el) =>
					el.animate([{ scale: 1 }, { scale: 0.55 }, { scale: 1 }], { duration: 210 }),
				);
	}
	useEffect(() => {
		if (!playing) return;
		const reduced = prefersReducedMotion();
		const start = performance.now();
		let frame = 0;
		let previous = "";
		function tick(now: number) {
			const elapsed = (now - start) / 1000;
			if (elapsed >= 15) {
				play(false);
				return;
			}
			const step = Math.floor(elapsed / 3.75);
			const next = modes[step].id;
			const time = elapsed % 3.75;
			if (next === "pad") {
				const f = reduced ? 1 : (1 - Math.cos(Math.PI * Math.min(1, time / 2.1))) / 2;
				move(32 + 34 * f, 64 - 22 * f);
			}
			const scene = {
				mode: next,
				clicks: elapsed > 2.2 ? 1 : 0,
				note:
					step === 0
						? ""
						: example.slice(0, step > 1 || reduced ? example.length : Math.floor(time * 10)),
				slide: step === 2 ? Math.floor(time / 1.25) : 0,
				space: step === 3 ? Math.floor(time / 1.25) : 0,
			};
			const key = [next, scene.clicks, scene.note, scene.slide, scene.space].join("/");
			if (key !== previous) {
				set(scene);
				previous = key;
			}
			frame = requestAnimationFrame(tick);
		}
		frame = requestAnimationFrame(tick);
		return () => cancelAnimationFrame(frame);
	}, [playing]);
	function choose(mode: Mode) {
		play(false);
		set((s) => ({ ...s, mode }));
	}
	function changeSlide(direction: number) {
		play(false);
		set((s) => ({ ...s, slide: (s.slide + direction + slides.length) % slides.length }));
	}
	return (
		<div id="demo" className="studio">
			<div className="demo" ref={stage} role="group" aria-label="Interactive Mac and phone demo">
				<div className="laptop">
					<div className="lid">
						<Desktop {...scene} />
					</div>
					<div className="base" />
				</div>
				<div className="phone">
					<div className="island" />
					<Desktop {...scene} />
					<div className="keys" aria-hidden="true">
						⌘C　 ⌘V　 ⌘Z　 ⌘A
					</div>
					{mode === "pad" ? (
						<button
							className="pad"
							type="button"
							aria-label="Demo trackpad. Use arrow keys to move the pointer and press Enter to click."
							onPointerDown={(e) => {
								if (!e.isPrimary) return;
								play(false);
								e.currentTarget.setPointerCapture(e.pointerId);
								drag.current = {
									x: point.current.x,
									y: point.current.y,
									left: e.clientX,
									top: e.clientY,
									moved: false,
								};
							}}
							onPointerMove={(e) => {
								const start = drag.current;
								if (!start || !e.currentTarget.hasPointerCapture(e.pointerId)) return;
								const dx = e.clientX - start.left,
									dy = e.clientY - start.top;
								if (Math.hypot(dx, dy) > 3) start.moved = true;
								if (start.moved)
									move(
										start.x + (dx * 145) / e.currentTarget.clientWidth,
										start.y + (dy * 145) / e.currentTarget.clientHeight,
									);
							}}
							onPointerCancel={() => {
								drag.current = null;
							}}
							onKeyDown={(e) => {
								const step = {
									ArrowUp: [0, -6],
									ArrowDown: [0, 6],
									ArrowLeft: [-6, 0],
									ArrowRight: [6, 0],
								}[e.key];
								if (!step) return;
								e.preventDefault();
								play(false);
								move(point.current.x + step[0], point.current.y + step[1]);
							}}
							onClick={(e) => {
								if (drag.current?.moved && e.detail) return;
								play(false);
								click();
							}}
						>
							<svg
								aria-hidden="true"
								viewBox="0 0 24 24"
								fill="none"
								stroke="currentColor"
								strokeWidth="1.5"
							>
								<path d="M8 12V5a1.6 1.6 0 0 1 3.2 0v6-8a1.6 1.6 0 0 1 3.2 0v8-6a1.6 1.6 0 0 1 3.2 0v7-3a1.6 1.6 0 0 1 3.2 0v6a7 7 0 0 1-7 7h-1c-3 0-4.4-.9-6-3L2 12q0-3 3-1l3 3" />
							</svg>
							<span>Try me</span>
						</button>
					) : (
						<div className="demo-keys" aria-hidden="true">
							{mode === "type" ? (
								["QWERTYUIOP", "ASDFGHJKL", "ZXCVBNM"].map((row) => (
									<div key={row}>
										{Array.from(row, (letter) => (
											<span key={letter}>{letter}</span>
										))}
									</div>
								))
							) : mode === "spaces" ? (
								spaces.map((name, i) => (
									<span key={name} data-active={i === scene.space}>
										{name}
									</span>
								))
							) : (
								<>
									<b>0{scene.slide + 1}</b>
									<div>
										<span>←</span>
										<span>→</span>
									</div>
								</>
							)}
						</div>
					)}
					<div className="homebar" />
				</div>
			</div>
			<div className="mode-picker" role="group" aria-label="Demo mode">
				{modes.map((m) => (
					<button
						key={m.id}
						type="button"
						aria-pressed={mode === m.id}
						onClick={() => choose(m.id)}
					>
						{m.title}
					</button>
				))}
			</div>
			<div className="demo-input">
				{mode === "type" ? (
					<input
						aria-label="Type a sample note"
						autoComplete="off"
						value={scene.note}
						maxLength={40}
						placeholder="Type a sample note…"
						onChange={(e) => {
							play(false);
							const note = e.target.value;
							set((s) => ({ ...s, note }));
						}}
					/>
				) : mode === "slides" ? (
					<>
						<button type="button" onClick={() => changeSlide(-1)}>
							← Back
						</button>
						<output>
							{scene.slide + 1} / {slides.length}
						</output>
						<button type="button" onClick={() => changeSlide(1)}>
							Next →
						</button>
					</>
				) : mode === "spaces" ? (
					spaces.map((name, index) => (
						<button
							type="button"
							key={name}
							aria-pressed={scene.space === index}
							onClick={() => {
								play(false);
								set((s) => ({ ...s, space: index }));
							}}
						>
							{name}
						</button>
					))
				) : (
					<span>{modes[0].hint}</span>
				)}
			</div>
			<button type="button" className="tour" aria-pressed={playing} onClick={() => play(!playing)}>
				{playing ? "Ⅱ　Stop tour" : "▶　Play 15s tour"}
			</button>
			<output className="sr">Clicks {scene.clicks}</output>
		</div>
	);
}
