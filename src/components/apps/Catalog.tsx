import { Link, useRouterState } from "@tanstack/react-router";
import type { apps as catalog, experiments as projects } from "../../content/apps";
import { AppIcon, Arrow, Masthead } from "./Shell";
import { Landscape } from "./Landscape";

export function Catalog({
	apps,
	experiments,
}: {
	apps: typeof catalog;
	experiments: typeof projects;
}) {
	const hash = useRouterState({ select: (state) => state.location.hash });
	const selected = apps.find((app) => app.id === hash) ?? apps[0];
	return (
		<main>
			<section className="gallery">
				<Landscape />
				<Masthead />
				<div className="intro">
					<h1>
						My apps<span>.</span>
					</h1>
					<p>Personal tools I build for the devices I use every day.</p>
				</div>
				<nav className="dock" aria-label="Choose an app">
					{apps.map((app, index) => (
						<Link
							key={app.id}
							to="/apps"
							hash={app.id}
							replace
							resetScroll={false}
							hashScrollIntoView={false}
							data-app={app.id}
							aria-current={selected === app ? "true" : undefined}
							activeOptions={{ includeHash: true }}
							onKeyDown={(event) => {
								const step = event.key === "ArrowRight" ? 1 : event.key === "ArrowLeft" ? -1 : 0;
								if (!step) return;
								event.preventDefault();
								const next =
									event.currentTarget.parentElement?.querySelectorAll("a")[
										(index + step + apps.length) % apps.length
									];
								next?.focus();
								next?.click();
							}}
						>
							<AppIcon id={app.id} />
							<span>{app.name}</span>
						</Link>
					))}
				</nav>
				<div id="selection" aria-live="polite">
					{apps.map((app) => (
						<article key={app.id} id={app.id} hidden={app !== selected}>
							<div className="app-name">
								{app.name} <span>·</span> {app.devices}
							</div>
							<h2>{app.line}</h2>
							<p>{app.about}</p>
							{app.id === "remac" ? (
								<Link className="action" to={app.link}>
									{app.action} <Arrow direction="forward" />
								</Link>
							) : (
								<a className="action" href={app.link}>
									{app.action}
									<Arrow />
								</a>
							)}
						</article>
					))}
				</div>
			</section>
			<section className="experiments" id="experiments">
				<h2>Experiments</h2>
				{experiments.map((project) => (
					<a key={project.slug} href={"https://github.com/SohelIslamImran/" + project.slug}>
						<strong>{project.name}</strong>
						<span>{project.description}</span>
						<Arrow />
					</a>
				))}
			</section>
		</main>
	);
}
