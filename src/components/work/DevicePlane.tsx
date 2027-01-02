import "./screens.css";
import type { CSSProperties } from "react";
import type { PosterDevice } from "./screens";

type Vars = CSSProperties & Record<`--${string}`, string | number>;

export function DevicePlane({
	plane,
	devices,
	priority,
}: {
	plane: PosterDevice["plane"];
	devices: readonly PosterDevice[];
	priority: boolean;
}) {
	return (
		<div data-plane={plane}>
			{devices
				.filter((device) => device.plane === plane)
				.map((device) => (
					<div
						key={device.src}
						className="dv-place"
						style={{ "--x": device.x, "--y": device.y, "--w": device.w } as Vars}
					>
						<div
							className={device.bob === undefined ? undefined : "wp-bob"}
							style={device.bob ? { animationDelay: `${device.bob * -2.4}s` } : undefined}
						>
							<div className="dv" data-device={device.device}>
								<img
									src={device.src}
									alt=""
									width={device.width}
									height={device.height}
									loading={priority ? "eager" : "lazy"}
									decoding="async"
									draggable={false}
								/>
							</div>
						</div>
					</div>
				))}
		</div>
	);
}
