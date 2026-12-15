import { Link } from "@tanstack/react-router";
import type { AppId } from "../../content/apps";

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
export function Masthead({ detail = false }: { detail?: boolean }) {
	return (
		<header>
			{detail ? (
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
				{detail ? (
					<>
						<a href="#demo">Demo</a>
						<a href="#features">Features</a>
						<a href="#setup">Setup</a>
					</>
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
export function AppsFooter() {
	return (
		<footer>
			<a href={portfolio}>
				Sohel Islam Imran <Arrow />
			</a>
			<a href="mailto:sohelislamimran@gmail.com">
				Get in touch <Arrow />
			</a>
		</footer>
	);
}
