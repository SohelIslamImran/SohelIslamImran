import { useState } from "react";
import { AppIcon, Arrow, Masthead } from "./Shell";
import { RemoteDemo } from "./RemoteDemo";
import type * as content from "../../content/remac";

function WatchDemo() {
	const [slide, setSlide] = useState(1);
	return (
		<section className="wrist">
			<div className="wrist-copy">
				<p className="eyebrow">Apple Watch</p>
				<h2>
					One tap.
					<br />
					Next slide.
				</h2>
				<p>
					Advance your presentation, pause a song or check a snapshot of the screen. Keep Remac open
					on your unlocked iPhone.
				</p>
			</div>
			<div className="watch">
				<div className="watch-face">
					<div className="watch-title">
						<AppIcon id="remac" />
						Remac
					</div>
					<output aria-label="Slide">
						0{slide} <span>/ 05</span>
					</output>
					<div>
						<button
							type="button"
							aria-label="Previous slide"
							disabled={slide === 1}
							onClick={() => setSlide(slide - 1)}
						>
							‹
						</button>
						<button
							type="button"
							aria-label="Next slide"
							disabled={slide === 5}
							onClick={() => setSlide(slide + 1)}
						>
							›
						</button>
					</div>
				</div>
			</div>
		</section>
	);
}
export function RemacPage({
	features,
	steps,
	questions,
}: {
	features: typeof content.features;
	steps: typeof content.steps;
	questions: typeof content.questions;
}) {
	return (
		<main>
			<section className="showcase">
				<Masthead detail />
				<div className="hero">
					<div className="copy">
						<div className="wordmark">
							<AppIcon id="remac" />
							Remac
						</div>
						<h1>
							Your Mac,
							<br />
							within reach<span>.</span>
						</h1>
						<p>
							See your desktop, move the pointer and type from your iPhone or iPad. Connect directly
							over Wi-Fi or your own VPN.
						</p>
						<a className="action" href="#setup">
							How to connect <Arrow direction="forward" />
						</a>
						<small>Personal build　·　iOS 26+ and macOS 26+</small>
					</div>
					<RemoteDemo />
				</div>
			</section>
			<section id="features" className="controls">
				<div className="real">
					<img
						alt="Remac’s practice desktop and trackpad on iPhone"
						width="440"
						height="956"
						loading="lazy"
						src="/shelf/remote.png"
					/>
				</div>
				<div>
					<p className="eyebrow">The controls</p>
					<h2>
						Keep your Mac
						<br />
						under your thumb.
					</h2>
					{features.map(([title, text], i) => (
						<details name="features" key={title} open={i === 0}>
							<summary>{title}</summary>
							<p>{text}</p>
						</details>
					))}
				</div>
			</section>
			<WatchDemo />
			<section className="setup" id="setup">
				<p className="eyebrow">Getting started</p>
				<h2>Pair once. Reconnect in a tap.</h2>
				<p>These steps are for devices with the personal build installed.</p>
				<ol>
					{steps.map(([title, body]) => (
						<li key={title}>
							<strong>{title}</strong>
							{body}
						</li>
					))}
				</ol>
				<h2 id="faq">Questions</h2>
				{questions.map(([title, answer]) => (
					<details key={title}>
						<summary>{title}</summary>
						<p>{answer}</p>
					</details>
				))}
			</section>
		</main>
	);
}
