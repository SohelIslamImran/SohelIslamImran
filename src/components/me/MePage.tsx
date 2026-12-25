import { useEffect, useRef, useState, useSyncExternalStore, type SubmitEvent } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import type { PortfolioContent } from "../../types/content";
import type { Exhibit } from "../../lib/me/exhibits";
import { PORTRAIT_SOURCE } from "../../lib/me/likeness";
import { CopyButton } from "../motion/CopyButton";
import { useHydrated } from "../motion/hooks";
import type { MeStage, StageSnapshot } from "./stage";
import "../../styles/me.css";

const QUIET: StageSnapshot = {
	phase: "closed",
	line: "",
	word: -1,
	visitorLine: "",
	consent: false,
	micOn: false,
	canUseMic: false,
	muted: false,
	exhibit: undefined,
	seen: [],
	sewn: false,
	drawn: true,
	ready: false,
};
const still = () => () => {};
const quiet = () => QUIET;

const OPENERS = ["What do you do?", "Show me your work", "How did you start?"];

function MicIcon({ on }: { on: boolean }) {
	return (
		<svg viewBox="0 0 20 20" aria-hidden="true">
			{on ? (
				<path d="M5 8v4M8.3 5v10M11.7 7v6M15 8.6v2.8" />
			) : (
				<path d="M10 2.8a2.6 2.6 0 0 1 2.6 2.6v4a2.6 2.6 0 0 1-5.2 0v-4A2.6 2.6 0 0 1 10 2.8ZM4.8 9.2a5.2 5.2 0 0 0 10.4 0M10 14.4v2.8" />
			)}
		</svg>
	);
}

function Label({ snapshot }: { snapshot: StageSnapshot }) {
	const { line, word, phase, visitorLine } = snapshot;
	const thinking = phase === "thinking";
	const words = line.split(/\s+/).filter(Boolean);
	return (
		<div className="me-label-place">
			{visitorLine && (thinking || phase === "hearing") ? (
				<p className="me-heard">{visitorLine}</p>
			) : null}
			{line || thinking ? (
				<div className="me-label" data-thinking={thinking || undefined}>
					<p className="sr-only" aria-live="polite">
						{thinking ? "" : line}
					</p>
					{thinking ? (
						<span className="me-basting" aria-hidden="true" />
					) : (
						<p aria-hidden="true" key={line}>
							{words.map((text, index) => (
								<span
									key={`${index}-${text}`}
									data-said={index <= word || undefined}
									data-now={(phase === "speaking" && index === word) || undefined}
								>
									{text}{" "}
								</span>
							))}
						</p>
					)}
				</div>
			) : null}
		</div>
	);
}

function Card({
	exhibit,
	onClose,
	onAsk,
}: {
	exhibit: Exhibit;
	onClose: () => void;
	onAsk: (text: string) => void;
}) {
	return (
		<section className="me-card" aria-label={exhibit.title} key={exhibit.id}>
			<button
				type="button"
				className="me-close"
				onClick={onClose}
				aria-label={`Close ${exhibit.title}`}
			>
				<svg viewBox="0 0 20 20" aria-hidden="true">
					<path d="m5.5 5.5 9 9m0-9-9 9" />
				</svg>
			</button>
			<h2>{exhibit.title}</h2>
			{exhibit.meta ? <p className="me-meta">{exhibit.meta}</p> : null}
			{exhibit.text ? <p className="me-text">{exhibit.text}</p> : null}
			{exhibit.items ? (
				<ul data-ask={exhibit.items.some((item) => item.ask) || undefined}>
					{exhibit.items.map(({ label, note, ask }) => (
						<li key={`${label}${note}`}>
							{ask ? (
								<button type="button" onClick={() => onAsk(ask)}>
									{label}
								</button>
							) : (
								<>
									<span>{label}</span>
									{note ? <small>{note}</small> : null}
								</>
							)}
						</li>
					))}
				</ul>
			) : null}
			{exhibit.links.length ? (
				<div className="me-links">
					{exhibit.links.map(({ label, href, external }) => (
						<a
							key={href}
							href={href}
							{...(external &&
								!href.startsWith("mailto:") && { target: "_blank", rel: "noopener noreferrer" })}
						>
							{label}
						</a>
					))}
					{exhibit.copy ? (
						<CopyButton value={exhibit.copy} label="Copy" variant="ghost" size="sm" />
					) : null}
				</div>
			) : null}
		</section>
	);
}

export function MePage({ content }: { content: PortfolioContent }) {
	const root = useRef<HTMLElement>(null);
	const canvas = useRef<HTMLCanvasElement>(null);
	const field = useRef<HTMLInputElement>(null);
	const [stage, setStage] = useState<MeStage | null>(null);
	const [text, setText] = useState("");
	const [asked, setAsked] = useState(false);
	const hydrated = useHydrated();
	const navigate = useNavigate();
	const snapshot = useSyncExternalStore(
		stage?.subscribe ?? still,
		stage?.getSnapshot ?? quiet,
		quiet,
	);

	useEffect(() => {
		let made: MeStage | undefined;
		let gone = false;
		void import("./stage").then(({ MeStage }) => {
			if (gone || !canvas.current || !root.current) return;
			made = new MeStage({
				canvas: canvas.current,
				root: root.current,
				content,
				navigate: (href) => void navigate({ href }),
			});
			setStage(made);
			void made.start();
		});
		return () => {
			gone = true;
			made?.dispose();
		};
	}, [content, navigate]);

	const ask = (question: string) => {
		if (!question.trim() || !stage) return;
		setAsked(true);
		setText("");
		void stage.ask(question);
	};
	const submit = (event: SubmitEvent<HTMLFormElement>) => {
		event.preventDefault();
		if (text.trim()) ask(text);
	};

	const { exhibit, seen, phase, micOn, consent, muted, drawn, sewn } = snapshot;
	const speaking = phase === "speaking" || phase === "thinking";
	const first = content.identity.name.split(" ")[0] || "Sohel";
	const placeholder =
		phase === "hearing"
			? "I'm listening…"
			: phase === "listening"
				? "Go ahead, I'm listening"
				: "Ask me anything";
	const others = seen.filter((item) => item.id !== exhibit?.id);

	return (
		<main
			ref={root}
			id="main-content"
			tabIndex={-1}
			className="me"
			data-page="me"
			data-drawn={drawn && hydrated ? "" : undefined}
			data-sewn={sewn || undefined}
			data-showing={exhibit ? "" : undefined}
		>
			<img className="me-photo" src={PORTRAIT_SOURCE} width={800} height={800} alt="" />
			<canvas ref={canvas} aria-hidden="true" />
			<header>
				<Link to="/" className="me-tag">
					<h1>{content.identity.name}</h1>
					<span>{content.identity.role}</span>
				</Link>
				<button
					type="button"
					className="me-round"
					onClick={() => stage?.setMuted(!muted)}
					aria-pressed={!muted}
					aria-label="Sound"
				>
					<svg viewBox="0 0 20 20" aria-hidden="true">
						<path d="M3.5 8v4h2.8l3.7 3V5L6.3 8Z" />
						<path
							d={
								muted
									? "m13 8 4 4m0-4-4 4"
									: "M13 7.6a3.4 3.4 0 0 1 0 4.8M15.2 5.6a6.2 6.2 0 0 1 0 8.8"
							}
						/>
					</svg>
				</button>
			</header>
			{exhibit && stage ? (
				<Card exhibit={exhibit} onClose={() => stage.show(undefined)} onAsk={ask} />
			) : null}
			<Label snapshot={snapshot} />
			<div className="me-hem" data-me-hem="">
				{sewn && !asked && !exhibit ? (
					<div className="me-patches" data-openers="">
						{OPENERS.map((question) => (
							<button key={question} type="button" onClick={() => ask(question)}>
								{question}
							</button>
						))}
					</div>
				) : others.length && stage ? (
					<div className="me-patches" role="group" aria-label="Things we talked about">
						{others.map((item) => (
							<button key={item.id} type="button" onClick={() => stage.show(item)}>
								{item.id.startsWith("me-name") ? item.word : item.title}
							</button>
						))}
					</div>
				) : null}
				<form onSubmit={submit} data-listening={micOn || undefined}>
					<input
						ref={field}
						value={text}
						onChange={(event) => {
							setText(event.target.value);
							stage?.typing(event.target.value.length);
						}}
						onFocus={() => stage?.prepare()}
						placeholder={placeholder}
						aria-label={`Talk to ${first}`}
						maxLength={500}
						enterKeyHint="send"
						autoComplete="off"
					/>
					{text.trim() ? (
						<button type="submit" className="me-send" aria-label="Send">
							<svg viewBox="0 0 20 20" aria-hidden="true">
								<path d="M10 16V4.5M5 9.3l5-4.8 5 4.8" />
							</svg>
						</button>
					) : speaking && !micOn ? (
						<button
							type="button"
							className="me-send"
							onClick={() => stage?.stop()}
							aria-label="Stop"
						>
							<svg viewBox="0 0 20 20" aria-hidden="true">
								<path d="M6.5 6.5h7v7h-7Z" fill="currentColor" />
							</svg>
						</button>
					) : snapshot.canUseMic ? (
						<button
							type="button"
							className="me-send"
							data-on={micOn || undefined}
							onClick={() => void stage?.mic()}
							aria-pressed={micOn}
							aria-label={
								consent ? "Allow the microphone and talk" : micOn ? "Stop listening" : "Talk"
							}
						>
							<MicIcon on={micOn} />
						</button>
					) : null}
				</form>
				<p className="me-note">An AI likeness of me. It can get things wrong.</p>
			</div>
			<noscript>
				<p className="me-noscript">
					This page needs JavaScript to talk. You can still <a href="/">see my work</a> or{" "}
					<a href={`mailto:${content.identity.email}`}>email me</a>.
				</p>
			</noscript>
		</main>
	);
}
