import { useState, useSyncExternalStore } from "react";
import type { recordings } from "../../content/remac";

const motion = "(prefers-reduced-motion: reduce)";
function observeMotion(change: () => void) {
	const query = window.matchMedia(motion);
	query.addEventListener("change", change);
	return () => query.removeEventListener("change", change);
}
const reduceMotion = () => window.matchMedia(motion).matches;
const still = () => true;

export function GestureGallery({ clips }: { clips: typeof recordings }) {
	const [selected, setSelected] = useState(0);
	const clip = clips[selected] ?? clips[0];
	const reduced = useSyncExternalStore(observeMotion, reduceMotion, still);
	const [override, setOverride] = useState<boolean>();
	const playing = override ?? !reduced;
	return (
		<figure className="gesture-gallery" aria-label="Remac practice recordings">
			<div className="real">
				<img
					src={`/shelf/gestures/${clip.id}.${playing ? "gif" : "jpg"}`}
					width="328"
					height="712"
					loading="lazy"
					alt={`Remac on iPhone · ${clip.label}`}
				/>
			</div>
			<div className="clip-switch" role="group" aria-label="Gesture examples">
				{clips.map((item, index) => (
					<button
						type="button"
						key={item.id}
						aria-pressed={clip.id === item.id}
						onClick={() => setSelected(index)}
					>
						{item.label}
					</button>
				))}
				<button
					type="button"
					aria-label={playing ? "Stop animation" : "Play animation"}
					onClick={() => setOverride(!playing)}
				>
					<svg viewBox="0 0 20 20" width="16" height="16" fill="currentColor" aria-hidden="true">
						<path d={playing ? "M4 4h12v12H4z" : "M5 2l13 8-13 8z"} />
					</svg>
				</button>
			</div>
			<figcaption aria-live="polite">{clip.description}</figcaption>
		</figure>
	);
}
