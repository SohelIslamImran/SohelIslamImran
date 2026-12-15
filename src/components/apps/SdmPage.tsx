import "@/styles/apps/sdm.css";
import type * as content from "../../content/sdm";
import { contact } from "../../content/apps";
import { Arrow, Masthead, MoreApps, Questions, Wordmark } from "./Shell";
import { SdmRelay } from "./SdmRelay";

export function SdmPage({
	links,
	ways,
	afterLeaving,
	features,
	questions,
}: {
	links: typeof content.links;
	ways: typeof content.ways;
	afterLeaving: typeof content.afterLeaving;
	features: typeof content.features;
	questions: typeof content.questions;
}) {
	return (
		<main className="sdm">
			<section className="sdm-hero">
				<div className="sdm-floor" aria-hidden="true" />
				<Masthead
					sections={[
						["demo", "Demo"],
						["ways", "Ways in"],
						["features", "Features"],
					]}
				/>
				<div className="hero">
					<div className="copy">
						<Wordmark id="sdm" name="SDM" />
						<h1>
							Copy a link.
							<br />
							Walk away<span>.</span>
						</h1>
						<p>
							SDM works out what a link is, offers the versions it found and downloads over as many
							connections as the server allows. It keeps going after you leave.
						</p>
						<a className="action" href="#demo">
							Try a download <Arrow direction="forward" />
						</a>
						<small>Personal build　·　iPhone, iPad and Mac</small>
					</div>
					<SdmRelay links={links} />
				</div>
			</section>
			<section id="ways" className="sdm-ways">
				<p className="eyebrow">Ways in</p>
				<h2>One press from anywhere.</h2>
				<ol>
					{ways.map(([title, text], index) => (
						<li key={title}>
							<span aria-hidden="true">{String(index + 1).padStart(2, "0")}</span>
							<strong>{title}</strong>
							<p>{text}</p>
						</li>
					))}
				</ol>
			</section>
			<section className="sdm-away">
				<div>
					<p className="eyebrow">After you leave</p>
					<h2>
						Gone from the screen.
						<br />
						Still downloading.
					</h2>
				</div>
				<ol>
					{afterLeaving.map(([moment, outcome]) => (
						<li key={moment}>
							<strong>{moment}</strong>
							<p>{outcome}</p>
						</li>
					))}
				</ol>
			</section>
			<section id="features" className="sdm-features">
				<p className="eyebrow">Inside</p>
				<h2>Built for the long ones.</h2>
				<dl>
					{features.map(([title, text]) => (
						<div key={title}>
							<dt>{title}</dt>
							<dd>{text}</dd>
						</div>
					))}
				</dl>
			</section>
			<section className="setup">
				<p className="eyebrow">Availability</p>
				<h2>Want to try it?</h2>
				<p>SDM isn’t public yet. Ask and I’ll tell you where the build is.</p>
				<a className="action" href={contact + "?subject=SDM"}>
					Ask about SDM <Arrow />
				</a>
				<Questions items={questions} />
			</section>
			<MoreApps current="sdm" />
		</main>
	);
}
