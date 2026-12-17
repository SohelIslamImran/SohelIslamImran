import { useState } from "react";
import type { recordings } from "../../content/remac";
import { useReducedMotion } from "./useReducedMotion";

export function GestureGallery({ clips }: { clips: typeof recordings }) {
	const [selected, setSelected] = useState(0);
	const clip = clips[selected] ?? clips[0];
	const reduced = useReducedMotion();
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
					aria-label={playing ? "Pause animation" : "Play animation"}
					onClick={() => setOverride(!playing)}
				>
					<svg viewBox="0 0 20 20" width="16" height="16" fill="currentColor" aria-hidden="true">
						<path d={playing ? "M5 4h3.5v12H5zm6.5 0H15v12h-3.5z" : "M6 3.5l11 6.5-11 6.5z"} />
					</svg>
				</button>
			</div>
			<figcaption aria-live="polite">{clip.description}</figcaption>
		</figure>
	);
}
