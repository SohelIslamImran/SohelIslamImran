import type { CSSProperties } from "react";
import type { WispSize } from "../../lib/wisp/settings";
import "../../styles/wisp-seed.css";

/**
 * Wisp before it is Wisp: a sleeping ember, drawn with the page itself (no
 * script, no canvas), at the spot where Wisp will appear. It wakes as Wisp
 * really loads. Each milestone the loader reaches (`Wisp.tsx`) gives it more
 * energy: it glows brighter, rises, draws in specks of light, then dreams
 * (eyes closed), then stirs (eyes half open). When the companion has drawn
 * its first frame, the ember blooms and hands over to the real Wisp, which
 * finishes waking up in the same place.
 *
 * Levels: 0 painted with the page · 1 the page is interactive · 2 the page has
 * finished loading · 3 Wisp's settings arrived · 4 Wisp's code arrived.
 * Styles: `styles/wisp-seed.css` (in the page's CSS, so it paints at once).
 */

export type SeedState = "waking" | "awake" | "gone";

const SCALE: Record<WispSize, number> = { small: 0.84, medium: 1, large: 1.16 };

export function WispSeed({
	level,
	state,
	size,
	onPoke,
}: {
	level: number;
	state: SeedState;
	size: WispSize;
	onPoke: () => void;
}) {
	return (
		<div
			className="wisp-seed"
			data-level={level}
			data-state={state}
			style={{ "--wisp-seed-scale": SCALE[size] } as CSSProperties}
			aria-hidden="true"
			// A poke wakes it sooner: Wisp starts loading at once instead of waiting for an idle moment.
			onPointerDown={(event) => {
				onPoke();
				if (!matchMedia("(prefers-reduced-motion: reduce)").matches) {
					event.currentTarget.animate(
						[{ scale: "1" }, { scale: "1.3" }, { scale: "0.92" }, { scale: "1" }],
						{ duration: 520, easing: "ease-out" },
					);
				}
			}}
		>
			<span className="wisp-seed__halo" />
			<span className="wisp-seed__motes">
				<i />
				<i />
				<i />
				<i />
				<i />
				<i />
			</span>
			<span className="wisp-seed__body">
				<span className="wisp-seed__core" />
				<span className="wisp-seed__eyes">
					<i />
					<i />
				</span>
			</span>
		</div>
	);
}
