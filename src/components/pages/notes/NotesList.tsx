import { PortfolioImage } from "../../PortfolioImage";
import { mediaHref } from "../../../lib/media";
import type { MediaAsset, TravelEntryContent } from "../../../types/content";

function coordinate(value: number | undefined, positive: string, negative: string) {
	if (typeof value !== "number" || !Number.isFinite(value)) return "";
	return `${Math.abs(value).toFixed(2)}°${value >= 0 ? positive : negative}`;
}

/**
 * Published notes as a logbook: a trace line runs from the origin down
 * through every entry. Each note is a sheet with its place, season and (when
 * given) coordinates; the reflection gets its own pull-quote. All fields are
 * optional and trimmed, so CMS gaps never leave empty chrome.
 */
export function NotesList({
	eyebrow,
	title,
	intro,
	origin,
	entries,
	assets,
}: {
	eyebrow: string;
	title: string;
	intro: string;
	origin: string;
	entries: TravelEntryContent[];
	assets: Map<string, MediaAsset>;
}) {
	const nodeClass =
		"absolute left-0 size-[15px] rounded-full border-[1.5px] border-primary-line bg-paper shadow-[0_0_0_5px_color-mix(in_srgb,var(--theme-accent)_10%,transparent)]";

	return (
		<>
			<header className="pb-[clamp(56px,8vw,104px)]">
				<p className="mono-label m-0 flex flex-wrap items-center gap-x-3 gap-y-1">
					<span className="text-primary-text">{eyebrow}</span>
					<span className="text-muted-foreground">
						{entries.length} {entries.length === 1 ? "note" : "notes"}
					</span>
				</p>
				<h1 className="mt-6 mb-0 max-w-[16ch] text-display [overflow-wrap:anywhere]">{title}</h1>
				<p className="mt-7 mb-0 max-w-[52ch] text-lead text-ink-soft [overflow-wrap:anywhere]">
					{intro}
				</p>
			</header>

			<section
				className="relative before:absolute before:top-2 before:bottom-0 before:left-[7px] before:w-px before:bg-[linear-gradient(180deg,var(--theme-accent-line),var(--theme-line)_30%,transparent)] before:content-['']"
				aria-labelledby="field-notes-list-title"
			>
				<h2 id="field-notes-list-title" className="sr-only">
					Public field notes
				</h2>
				{origin ? (
					<p className="relative m-0 flex min-h-4 flex-wrap items-center gap-x-3.5 gap-y-1.5 pl-[30px] min-[900px]:pl-10">
						<span className={`${nodeClass} top-1/2 -translate-y-1/2`} aria-hidden="true" />
						<span className="mono-label text-muted-foreground">Origin</span>
						<span className="text-foreground">{origin}</span>
					</p>
				) : null}
				<ol className="m-0 mt-10 grid list-none gap-[clamp(32px,5vw,56px)] p-0">
					{entries.map((entry, index) => {
						const place = entry.place?.trim() || "Untitled field note";
						const season = entry.season?.trim() || "";
						const region = entry.region?.trim() || "";
						const summary = entry.summary?.trim() || "";
						const reflection = entry.reflection?.trim() || "";
						const key = entry.id || `field-note-${index}`;
						const titleId = `field-note-${index}-title`;
						const coords = [
							coordinate(entry.latitude, "N", "S"),
							coordinate(entry.longitude, "E", "W"),
						]
							.filter(Boolean)
							.join(" ");
						const media = (entry.mediaIds ?? [])
							.map((id) => assets.get(id))
							.filter((asset): asset is MediaAsset => Boolean(asset));
						return (
							<li key={key} className="relative min-w-0 pl-[30px] min-[900px]:pl-10">
								<span className={`${nodeClass} top-9`} aria-hidden="true" />
								<article
									className="grid gap-x-[clamp(24px,4vw,48px)] gap-y-5 rounded-card border border-line bg-surface-solid p-[clamp(24px,4vw,44px)] shadow-raised min-[900px]:grid-cols-[170px_minmax(0,1fr)]"
									aria-labelledby={titleId}
								>
									<div className="flex flex-wrap gap-x-4 gap-y-1.5 min-[900px]:flex-col min-[900px]:pt-2.5">
										<span className="mono-label text-primary-text" data-numeric="">
											N° {String(index + 1).padStart(3, "0")}
										</span>
										{season ? (
											<span className="mono-label text-muted-foreground">{season}</span>
										) : null}
										{coords ? (
											<span className="mono-label text-muted-foreground">{coords}</span>
										) : null}
									</div>
									<div className="min-w-0">
										<h3 id={titleId} className="m-0 text-title [overflow-wrap:anywhere]">
											{place}
										</h3>
										{region ? (
											<p className="mt-2 mb-0 text-small text-muted-foreground [overflow-wrap:anywhere]">
												{region}
											</p>
										) : null}
										{media.length > 0 ? (
											<div
												className="mt-6 grid grid-cols-[repeat(auto-fit,minmax(min(100%,180px),1fr))] gap-2 [&>*]:aspect-[4/3] [&>*]:overflow-hidden [&>*]:rounded-inner data-[count=1]:[&>*]:aspect-video"
												data-count={Math.min(media.length, 3)}
											>
												{media.map((asset, assetIndex) => (
													<PortfolioImage
														key={asset.id || `${key}-${assetIndex}`}
														src={mediaHref(asset)}
														alt={asset.alt?.trim() || place}
														width={asset.width ?? 1200}
														height={asset.height ?? 800}
														className="block h-full w-full object-cover"
													/>
												))}
											</div>
										) : null}
										{summary ? (
											<p className="mt-[22px] mb-0 max-w-[62ch] text-[clamp(1.0625rem,0.35vw+0.98rem,1.1875rem)] leading-[1.7] text-ink-soft">
												{summary}
											</p>
										) : null}
										{reflection ? (
											<figure className="mt-6 mr-0 mb-0 ml-0 border-l-2 border-primary pl-5">
												<figcaption className="mono-label text-primary-text">Reflection</figcaption>
												<blockquote className="m-0">
													<p className="mt-2 mb-0 max-w-[52ch] text-[clamp(1.125rem,1.6vw,1.3rem)] leading-[1.4] font-semibold tracking-[-0.015em] text-foreground">
														{reflection}
													</p>
												</blockquote>
											</figure>
										) : null}
									</div>
								</article>
							</li>
						);
					})}
				</ol>
			</section>
		</>
	);
}
