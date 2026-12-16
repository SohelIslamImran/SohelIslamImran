import { Link } from "@tanstack/react-router";
import type { CSSProperties } from "react";
import type { App, AppId } from "../../content/apps";
import { photos } from "../../content/gphotos";
import { moonPath } from "./moon";
import { AppIcon, Arrow } from "./Shell";
import { photoStyle } from "./timeline";

function Motif({ id }: { id: AppId }) {
	if (id === "remac")
		return (
			<div className="world-screen">
				<svg viewBox="0 0 20 26" aria-hidden="true">
					<path d="M2 2v20l5-5 4 8 4-2-4-8h8Z" />
				</svg>
			</div>
		);
	if (id === "sdm")
		return (
			<div className="world-lanes">
				{Array.from({ length: 6 }, (_, i) => (
					<i key={i} style={{ "--i": i } as CSSProperties} />
				))}
			</div>
		);
	if (id === "gphotos")
		return (
			<div className="world-photos">
				{Array.from({ length: 9 }, (_, i) => (
					<i key={i} style={photoStyle(photos, i * 2 + 1)} />
				))}
			</div>
		);
	return (
		<svg className="world-moon" viewBox="-60 -60 120 120" aria-hidden="true">
			<circle className="world-orbit" r="52" />
			<circle className="world-shadow" r="34" />
			<path d={moonPath(0.68, 34)} />
			<circle className="world-bill" cx="36.8" cy="-36.8" r="5" />
			<circle className="world-bill" cx="-52" cy="0" r="5" />
		</svg>
	);
}

export function AppWorlds({ apps }: { apps: readonly App[] }) {
	return (
		<section className="worlds" aria-labelledby="worlds">
			<h2 id="worlds">Four apps, four worlds.</h2>
			<p>Each one has its own page and a demo you can play with.</p>
			<div>
				{apps.map((app) => (
					<Link key={app.id} to={app.link} className="world" data-world={app.id}>
						<Motif id={app.id} />
						<span className="world-name">
							<AppIcon id={app.id} />
							<strong>{app.name}</strong>
							<Arrow direction="forward" />
						</span>
						<span className="world-line">{app.line}</span>
					</Link>
				))}
			</div>
		</section>
	);
}
