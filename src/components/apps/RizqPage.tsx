import "@/styles/apps/rizq.css";
import { useState } from "react";
import type * as content from "../../content/rizq";
import { Arrow, Availability, Facts, Masthead, MoreApps, Wordmark } from "./Shell";
import { monthPhases, moonPath } from "./moon";
import { RizqMoon } from "./RizqMoon";

export function RizqPage({ budget, days, purchases, bills, features, questions }: typeof content) {
	const [day, setDay] = useState(4);
	return (
		<main className="rizq">
			<section className="rz-hero">
				<div className="stars" aria-hidden="true" />
				<Masthead
					sections={[
						["demo", "Demo"],
						["features", "Features"],
						["faq", "Questions"],
					]}
				/>
				<div className="hero">
					<div className="copy">
						<Wordmark id="rizq" name="Rizq" />
						<h1>
							Spend by
							<br />
							the moon<span>.</span>
						</h1>
						<p>
							Log a purchase, see what’s left and know which bill comes next. The month’s budget
							wanes like the moon, so you can tell at a glance.
						</p>
						<a className="action" href="#demo">
							Try the moon <Arrow direction="forward" />
						</a>
						<Facts items={["Personal build", "iPhone and web", "Entries on device"]} />
					</div>
					<RizqMoon
						budget={budget}
						days={days}
						purchases={purchases}
						bills={bills}
						day={day}
						onDay={setDay}
					/>
				</div>
			</section>
			<section className="rz-month" aria-labelledby="month">
				<p className="eyebrow">The month at a glance</p>
				<h2 id="month">Thirty nights, one budget.</h2>
				<p>
					Spend evenly and the moon wanes a little each night. A bill takes its bite on the day it’s
					due.
				</p>
				<ol>
					{monthPhases(budget, days, bills).map(({ day: night, share, bill }) => (
						<li
							key={night}
							data-bill={bill ? true : undefined}
							aria-current={night === day ? "date" : undefined}
						>
							<svg viewBox="-12 -12 24 24" aria-hidden="true">
								<circle r="10" />
								<path d={moonPath(share, 10)} />
							</svg>
							<span>{night}</span>
							{bill && <small>{bill}</small>}
						</li>
					))}
				</ol>
			</section>
			<section id="features" className="rz-features">
				<p className="eyebrow">Quietly useful</p>
				<h2>Less to look at. More to keep.</h2>
				<ol>
					{features.map(([title, text], index) => (
						<li key={title}>
							<svg viewBox="-12 -12 24 24" aria-hidden="true">
								<circle r="10" />
								<path d={moonPath((index + 1) / features.length, 10)} />
							</svg>
							<strong>{title}</strong>
							<p>{text}</p>
						</li>
					))}
				</ol>
			</section>
			<Availability name="Rizq" questions={questions} />
			<MoreApps current="rizq" />
		</main>
	);
}
