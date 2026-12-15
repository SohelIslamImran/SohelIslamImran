import "@/styles/apps/rizq.css";
import type * as content from "../../content/rizq";
import { contact } from "../../content/apps";
import { Arrow, Masthead, MoreApps, Questions, Wordmark } from "./Shell";
import { RizqMoon } from "./RizqMoon";

export function RizqPage({ budget, days, purchases, bills, features, questions }: typeof content) {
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
						<small>Personal build　·　iPhone and web　·　Entries stay on your device</small>
					</div>
					<RizqMoon budget={budget} days={days} purchases={purchases} bills={bills} />
				</div>
			</section>
			<section id="features" className="rz-features">
				<p className="eyebrow">Quietly useful</p>
				<h2>Less to look at. More to keep.</h2>
				<ol>
					{features.map(([title, text]) => (
						<li key={title}>
							<strong>{title}</strong>
							<p>{text}</p>
						</li>
					))}
				</ol>
			</section>
			<section className="setup">
				<p className="eyebrow">Availability</p>
				<h2>Want to try it?</h2>
				<p>Rizq isn’t public yet. Ask and I’ll tell you where the build is.</p>
				<a className="action" href={contact + "?subject=Rizq"}>
					Ask about Rizq <Arrow />
				</a>
				<Questions items={questions} />
			</section>
			<MoreApps current="rizq" />
		</main>
	);
}
