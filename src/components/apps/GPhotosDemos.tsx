import { useEffect, useState, type CSSProperties } from "react";
import type { features, photos as library } from "../../content/gphotos";
import { AppIcon } from "./Shell";
import { arrange, monthMarks, photoStyle } from "./timeline";

type Photos = typeof library;

const badges = { mac: "Only on this Mac", cloud: "Only in Google Photos", both: "Backed up" };

export function PhotoMerge({
	photos,
	months,
	onMac,
	inCloud,
}: {
	photos: Photos;
	months: readonly (readonly [month: string, photos: number])[];
	onMac: readonly number[];
	inCloud: readonly number[];
}) {
	const [merged, setMerged] = useState(false);
	const wide = arrange(onMac, inCloud, merged);
	const narrow = arrange(onMac, inCloud, merged, 2, 3);
	const total = new Set([...onMac, ...inCloud]).size;
	const counts = months.map(([, photos]) => photos);
	const wideMarks = monthMarks(counts);
	const narrowMarks = monthMarks(counts, 2, 3);
	return (
		<div id="demo" className="merge">
			<div className="merge-labels" aria-hidden="true" data-merged={merged || undefined}>
				<span>On this Mac · {onMac.length}</span>
				<span>Google Photos · {inCloud.length}</span>
				<span>Library · {total}</span>
			</div>
			<div
				className="merge-stage"
				data-merged={merged || undefined}
				style={
					{
						"--wide-columns": wide.width,
						"--wide-rows": wide.height,
						"--narrow-columns": narrow.width,
						"--narrow-rows": narrow.height,
					} as CSSProperties
				}
				role="img"
				aria-label={
					merged
						? `One timeline of ${total} photos. Photos in both places appear once.`
						: `${onMac.length} photos on this Mac and ${inCloud.length} in Google Photos.`
				}
			>
				{wide.tiles.map((tile, index) => (
					<div
						key={tile.key}
						className="tile"
						data-where={tile.where}
						data-hidden={tile.merged || undefined}
						title={merged ? badges[tile.where] : undefined}
						style={
							{
								...photoStyle(photos, tile.photo),
								"--wide-x": tile.x,
								"--wide-y": tile.y,
								"--narrow-x": narrow.tiles[index]!.x,
								"--narrow-y": narrow.tiles[index]!.y,
								"--delay": (index % 12) * 28 + "ms",
							} as CSSProperties
						}
					>
						<i />
					</div>
				))}
				{months.map(([month], index) => (
					<span
						key={month}
						className="month"
						aria-hidden="true"
						style={
							{
								"--wide-x": wideMarks[index]?.x,
								"--wide-y": wideMarks[index]?.y,
								"--narrow-x": narrowMarks[index]?.x,
								"--narrow-y": narrowMarks[index]?.y,
								"--delay": 300 + index * 120 + "ms",
							} as CSSProperties
						}
					>
						{month}
					</span>
				))}
			</div>
			<div className="merge-controls">
				<button type="button" aria-pressed={merged} onClick={() => setMerged(!merged)}>
					<span className="switch" aria-hidden="true" />
					{merged ? "One timeline" : "Merge into one timeline"}
				</button>
				<ul className="legend" aria-label="Badges">
					<li data-where="both">Backed up</li>
					<li data-where="mac">Only on Mac</li>
					<li data-where="cloud">Only in the cloud</li>
				</ul>
			</div>
		</div>
	);
}

type File = { id: number; name: string; skip: boolean; age: number };
const settle = 0.9;
const rowsShown = 4;
const upload = 2.4;

function status(file: File) {
	if (file.skip) return { label: "Skipped by a rule", share: 0 };
	if (file.age < settle) return { label: "Waiting for the copy to finish", share: 0 };
	const share = Math.min(1, (file.age - settle) / upload);
	return share < 1
		? { label: "Uploading original · " + Math.floor(share * 100) + "%", share }
		: { label: "In Google Photos", share };
}

export function FolderBackup({
	photos,
	exports,
	skipped,
	rules,
}: {
	photos: Photos;
	exports: readonly string[];
	skipped: readonly string[];
	rules: readonly string[];
}) {
	const [files, setFiles] = useState<File[]>([]);
	const busy = files.some((file) => !file.skip && file.age < settle + upload);
	useEffect(() => {
		if (!busy) return;
		const timer = setInterval(
			() => setFiles((list) => list.map((file) => ({ ...file, age: file.age + 0.1 }))),
			100,
		);
		return () => clearInterval(timer);
	}, [busy]);
	const photosAdded = files.filter((file) => !file.skip).length;
	const skips = files.length - photosAdded;
	function add(skip: boolean) {
		const names = skip ? skipped : exports;
		const name = names[(skip ? skips : photosAdded) % names.length]!;
		setFiles((list) =>
			[{ id: (list[0]?.id ?? -1) + 1, name, skip, age: 0 }, ...list].slice(0, rowsShown),
		);
	}
	const done = files.filter((file) => status(file).share === 1).length;
	const uploading = photosAdded - done;
	return (
		<div className="backup">
			<div className="backup-head">
				<span className="folder" aria-hidden="true" />
				<div>
					<strong>~/Pictures/Exports</strong>
					<span>Watched folder · skips {rules.join(" and ")}</span>
				</div>
			</div>
			<div className="backup-actions">
				<button type="button" onClick={() => add(false)}>
					Export a photo
				</button>
				<button type="button" onClick={() => add(true)}>
					Save a temporary file
				</button>
			</div>
			<ol>
				{files.map((file) => {
					const { label, share } = status(file);
					return (
						<li
							key={file.id}
							data-skip={file.skip || undefined}
							data-done={share === 1 || undefined}
						>
							<span
								className="thumb"
								style={file.skip ? undefined : photoStyle(photos, file.id * 5 + 3)}
								aria-hidden="true"
							/>
							<span>
								<b>{file.name}</b>
								<small>{label}</small>
							</span>
							<span
								className="progress"
								style={{ "--share": share } as CSSProperties}
								aria-hidden="true"
							/>
						</li>
					);
				})}
				{files.length === 0 && (
					<li className="backup-empty">New files in the folder appear here</li>
				)}
			</ol>
			<p className="backup-count" aria-live="polite">
				{uploading > 0 && `${uploading} uploading · `}
				{done} backed up · {skips} skipped
			</p>
		</div>
	);
}

function Thumbs({ photos, from, count }: { photos: Photos; from: number; count: number }) {
	return (
		<span className="art-thumbs">
			{Array.from({ length: count }, (_, index) => (
				<i key={index} style={photoStyle(photos, from + index)} />
			))}
		</span>
	);
}

export function FeatureArt({
	title,
	photos,
}: {
	title: (typeof features)[number][0];
	photos: Photos;
}) {
	if (title === "One Library")
		return (
			<span className="feature-art art-library" aria-hidden="true">
				<Thumbs photos={photos} from={2} count={3} />
				<b data-where="both" />
			</span>
		);
	if (title === "Search on device")
		return (
			<span className="feature-art art-search" aria-hidden="true">
				<svg viewBox="0 0 24 24">
					<circle cx="10.5" cy="10.5" r="6" />
					<path d="m15 15 5 5" />
				</svg>
				Sunsets by the sea
			</span>
		);
	if (title === "Originals, not copies")
		return (
			<span className="feature-art art-formats" aria-hidden="true">
				<Thumbs photos={photos} from={9} count={1} />
				<span>RAW</span>
				<span>Live</span>
				<span>Burst</span>
			</span>
		);
	if (title === "Free up space safely")
		return (
			<span className="feature-art art-space" aria-hidden="true">
				<i />
				<b data-where="both" />
				Verified first
			</span>
		);
	if (title === "Always in view")
		return (
			<span className="feature-art art-activity" aria-hidden="true">
				<AppIcon id="gphotos" />
				Backing up
				<i />
			</span>
		);
	return (
		<span className="feature-art art-siri" aria-hidden="true">
			<i />
			<span>Show photos from last summer</span>
		</span>
	);
}
