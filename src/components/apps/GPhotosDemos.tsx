import { useEffect, useState, type CSSProperties } from "react";
import type { photos as library } from "../../content/gphotos";
import { arrange, columns, photoStyle } from "./timeline";

type Photos = typeof library;

const badges = { mac: "Only on this Mac", cloud: "Only in Google Photos", both: "Backed up" };

export function PhotoMerge({
	photos,
	onMac,
	inCloud,
}: {
	photos: Photos;
	onMac: readonly number[];
	inCloud: readonly number[];
}) {
	const [merged, setMerged] = useState(false);
	const { tiles, height } = arrange(onMac, inCloud, merged);
	const total = new Set([...onMac, ...inCloud]).size;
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
				style={{ "--columns": columns, "--rows": height } as CSSProperties}
				role="img"
				aria-label={
					merged
						? `One timeline of ${total} photos. Photos in both places appear once.`
						: `${onMac.length} photos on this Mac and ${inCloud.length} in Google Photos.`
				}
			>
				{tiles.map((tile, index) => (
					<div
						key={tile.key}
						className="tile"
						data-where={tile.where}
						data-hidden={tile.merged || undefined}
						title={merged ? badges[tile.where] : undefined}
						style={
							{
								...photoStyle(photos, tile.photo),
								"--x": tile.x,
								"--y": tile.y,
								"--delay": (index % 12) * 28 + "ms",
							} as CSSProperties
						}
					>
						<i />
					</div>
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
				{Array.from({ length: rowsShown - files.length }, (_, index) => (
					<li key={"empty-" + index} className="backup-empty" aria-hidden="true">
						{index === 0 && files.length === 0 && "New files in the folder appear here"}
					</li>
				))}
			</ol>
			<p className="backup-count" aria-live="polite">
				{uploading > 0 && `${uploading} uploading · `}
				{done} backed up · {skips} skipped
			</p>
		</div>
	);
}
