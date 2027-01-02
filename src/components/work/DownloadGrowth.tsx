import "./download-growth.css";
import type { DownloadYear } from "./downloads";

const number = new Intl.NumberFormat("en-US");

export function DownloadGrowth({ years }: { years: readonly DownloadYear[] }) {
	const most = Math.max(...years.map((year) => year.count));
	return (
		<ul className="growth">
			{years.map((year) => (
				<li key={year.year} className="growth-row">
					<span className="growth-year">
						{year.year}
						{year.note ? <span className="growth-note"> {year.note}</span> : null}
					</span>
					<a className="growth-count" href={year.href}>
						{number.format(year.count)}
						<span className="sr-only"> npm downloads, see the source</span>
					</a>
					<span aria-hidden="true" className="growth-track">
						<span
							className="growth-bar"
							style={{ width: `max(4px, ${(year.count / most) * 100}%)` }}
						/>
					</span>
				</li>
			))}
		</ul>
	);
}
