import "@/styles/apps/gphotos.css";
import type { CSSProperties } from "react";
import type * as content from "../../content/gphotos";
import { AppIcon, Arrow, Masthead, MoreApps, Questions, Wordmark } from "./Shell";
import { FolderBackup, PhotoMerge } from "./GPhotosDemos";
import { photoStyle } from "./timeline";

const orbit = 12;

export function GPhotosPage({
	releases,
	source,
	photos,
	onMac,
	inCloud,
	exports,
	skipped,
	rules,
	features,
	steps,
	questions,
}: typeof content) {
	return (
		<main className="gphotos">
			<section className="gp-hero">
				<Masthead
					sections={[
						["demo", "Demo"],
						["features", "Features"],
						["setup", "Setup"],
					]}
				/>
				<div className="hero">
					<div className="copy">
						<Wordmark id="gphotos" name="GPhotos" />
						<h1>
							Every photo,
							<br />
							one timeline<span>.</span>
						</h1>
						<p>
							Browse the photos on your Mac and in Google Photos together. A photo in both places
							appears once, with a badge that says where it lives.
						</p>
						<div className="gp-actions">
							<a className="action" href={releases}>
								Download for Mac <Arrow />
							</a>
							<a className="ghost" href={source}>
								Source on GitHub
							</a>
						</div>
						<small>Free　·　macOS 27 and iOS 27　·　Not affiliated with Google</small>
					</div>
					<div className="orbit" aria-hidden="true">
						<div className="orbit-ring">
							{Array.from({ length: orbit }, (_, index) => (
								<span
									key={index}
									style={{ ...photoStyle(photos, index * 3), "--i": index } as CSSProperties}
								/>
							))}
						</div>
						<div className="orbit-core">
							<AppIcon id="gphotos" />
						</div>
					</div>
				</div>
			</section>
			<section className="gp-merge">
				<p className="eyebrow">Two libraries, one view</p>
				<h2>Watch them become one.</h2>
				<PhotoMerge photos={photos} onMac={onMac} inCloud={inCloud} />
			</section>
			<section className="gp-backup">
				<div>
					<p className="eyebrow">Watched folders</p>
					<h2>Drop it in a folder. It’s backed up.</h2>
					<p>
						GPhotos notices new files as they land, waits until they finish copying and uploads the
						original. Skip rules keep drafts and temporary files out.
					</p>
				</div>
				<FolderBackup photos={photos} exports={exports} skipped={skipped} rules={rules} />
			</section>
			<section id="features" className="gp-features">
				<p className="eyebrow">Features</p>
				<h2>Made for the whole library.</h2>
				<dl>
					{features.map(([title, text], index) => (
						<div key={title}>
							<dt>
								<span className="feature-stack" aria-hidden="true">
									{[0, 1, 2].map((offset) => (
										<i key={offset} style={photoStyle(photos, index * 3 + offset)} />
									))}
								</span>
								{title}
							</dt>
							<dd>{text}</dd>
						</div>
					))}
				</dl>
			</section>
			<section className="setup" id="setup">
				<p className="eyebrow">Getting started</p>
				<h2>Up and running in minutes.</h2>
				<ol>
					{steps.map(([title, body]) => (
						<li key={title}>
							<strong>{title}</strong>
							{body}
						</li>
					))}
				</ol>
				<Questions items={questions} />
			</section>
			<MoreApps current="gphotos" />
		</main>
	);
}
