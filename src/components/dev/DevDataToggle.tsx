import { useSyncExternalStore } from "react";
import { DEV_DATASETS, type DevDataset } from "../../content/worst-case";

const LABELS: Record<DevDataset, string> = {
	demo: "Demo data",
	worst: "Worst case",
	one: "One",
	empty: "Empty",
	huge: "100 rows",
};

function subscribe() {
	return () => {};
}

function current(): DevDataset {
	const fromUrl = new URL(window.location.href).searchParams.get("data");
	const fromCookie = /(?:^|;\s*)dev-data=([a-z]+)/u.exec(document.cookie)?.[1];
	const value = fromUrl ?? fromCookie ?? "demo";
	return (DEV_DATASETS as readonly string[]).includes(value) ? (value as DevDataset) : "demo";
}

function choose(name: DevDataset) {
	document.cookie = `dev-data=${name}; path=/; SameSite=Lax`;
	const url = new URL(window.location.href);
	if (name === "demo") url.searchParams.delete("data");
	else url.searchParams.set("data", name);
	// A full load drops the router's cached snapshot so every loader sees the new set.
	window.location.assign(url);
}

/** Dev-only stress-data switch. Plain chrome on purpose: not part of the design. */
export default function DevDataToggle() {
	// Null on the server, so the toggle renders only after hydration.
	const active = useSyncExternalStore(subscribe, current, () => null);
	if (!active) return null;
	return (
		<div
			role="radiogroup"
			aria-label="Dataset"
			style={{
				position: "fixed",
				left: "50%",
				top: 8,
				transform: "translateX(-50%)",
				zIndex: 2147483647,
				display: "flex",
				gap: 2,
				padding: 3,
				borderRadius: 999,
				background: "#d4d4d8",
				font: "500 10px/1 system-ui, sans-serif",
				whiteSpace: "nowrap",
				maxWidth: "calc(100vw - 16px)",
				boxShadow: "0 1px 4px rgb(0 0 0 / 0.2)",
			}}
		>
			{DEV_DATASETS.map((name) => (
				<button
					key={name}
					type="button"
					role="radio"
					aria-checked={name === active}
					onClick={() => choose(name)}
					style={{
						border: 0,
						borderRadius: 999,
						padding: "5px 7px",
						cursor: "pointer",
						color: "#18181b",
						background: name === active ? "#fff" : "transparent",
					}}
				>
					{LABELS[name]}
				</button>
			))}
		</div>
	);
}
