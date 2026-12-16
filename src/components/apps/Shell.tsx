import { Link } from "@tanstack/react-router";
import { apps, contact, type AppId } from "../../content/apps";

const portfolio = "https://sohelislamimran.com";
export function Arrow({ direction = "out" }: { direction?: "back" | "forward" | "out" }) {
	const paths = {
		out: "M5 19 19 5M6 5h13v13",
		forward: "M5 12h14m-6-6 6 6-6 6",
		back: "m14 5-7 7 7 7",
	};
	return (
		<svg
			aria-hidden="true"
			viewBox="0 0 24 24"
			width="20"
			height="20"
			fill="none"
			stroke="currentColor"
			strokeWidth="1.8"
			strokeLinecap="round"
			strokeLinejoin="round"
		>
			<path d={paths[direction]} />
		</svg>
	);
}
export function AppIcon({ id }: { id: AppId }) {
	return (
		<img className={"icon " + id} width="128" height="128" src={"/shelf/" + id + ".png"} alt="" />
	);
}
export function Wordmark({ id, name }: { id: AppId; name: string }) {
	return (
		<div className="wordmark">
			<AppIcon id={id} />
			{name}
		</div>
	);
}
export function Facts({ items }: { items: readonly string[] }) {
	return (
		<ul className="facts">
			{items.map((item) => (
				<li key={item}>{item}</li>
			))}
		</ul>
	);
}
export function Masthead({
	sections,
}: {
	sections?: readonly (readonly [id: string, label: string])[];
}) {
	return (
		<header className={sections && "detail"}>
			{sections ? (
				<Link className="author" to="/apps">
					<Arrow direction="back" />
					All apps
				</Link>
			) : (
				<a className="author" href={portfolio}>
					<img alt="" src="/images/sohel-linkedin-400.webp" width="36" height="36" />
					Sohel Islam Imran
				</a>
			)}
			<nav aria-label="Main">
				{sections ? (
					sections.map(([id, label]) => (
						<a key={id} href={"#" + id}>
							{label}
						</a>
					))
				) : (
					<a href="#experiments">Experiments</a>
				)}
				<a className="out" href={portfolio}>
					Portfolio <Arrow />
				</a>
			</nav>
		</header>
	);
}
export function Questions({
	items,
	label,
}: {
	items: readonly (readonly [question: string, answer: string])[];
	label?: boolean;
}) {
	return (
		<>
			<h2 id="faq" className={label ? "eyebrow" : undefined}>
				Questions
			</h2>
			{items.map(([title, answer]) => (
				<details key={title}>
					<summary>{title}</summary>
					<p>{answer}</p>
				</details>
			))}
		</>
	);
}
export function Availability({
	name,
	questions,
}: {
	name: string;
	questions: readonly (readonly [question: string, answer: string])[];
}) {
	return (
		<section className="setup availability">
			<div>
				<p className="eyebrow">Availability</p>
				<h2>Want to try it?</h2>
				<p>{name} isn’t public yet. Ask and I’ll tell you where the build is.</p>
				<a className="action" href={contact + "?subject=" + name}>
					Ask about {name} <Arrow />
				</a>
			</div>
			<div>
				<Questions items={questions} label />
			</div>
		</section>
	);
}
export function MoreApps({ current }: { current: AppId }) {
	return (
		<nav className="more-apps" aria-label="More apps">
			<h2>More apps</h2>
			{apps
				.filter((app) => app.id !== current)
				.map((app) => (
					<Link key={app.id} to={app.link}>
						<AppIcon id={app.id} />
						<strong>{app.name}</strong>
						<span>{app.line}</span>
						<Arrow direction="forward" />
					</Link>
				))}
		</nav>
	);
}
export function AppsFooter() {
	return (
		<footer>
			<a href={portfolio}>
				Sohel Islam Imran <Arrow />
			</a>
			<a href={contact}>
				Get in touch <Arrow />
			</a>
		</footer>
	);
}
