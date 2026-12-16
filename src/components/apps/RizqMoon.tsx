import { useState, type CSSProperties } from "react";
import type * as content from "../../content/rizq";
import { moonPath, orbitPoint } from "./moon";

const radius = 96;
const ring = 138;
const money = (value: number) => value.toFixed(2);

export function RizqMoon({
	budget,
	days,
	purchases,
	bills,
	day,
	onDay,
}: Pick<typeof content, "budget" | "days" | "purchases" | "bills"> & {
	day: number;
	onDay: (day: number) => void;
}) {
	const [entries, setEntries] = useState<{ id: number; label: string; amount: number }[]>([]);
	const paid = bills.filter((bill) => bill.day <= day);
	const spent =
		entries.reduce((sum, entry) => sum + entry.amount, 0) +
		paid.reduce((sum, bill) => sum + bill.amount, 0);
	const left = budget - spent;
	const share = left / budget;
	const next = bills.find((bill) => bill.day > day);
	const label = orbitPoint(day, days, ring + 34);
	const turn = (day / days) * 360 - 90;
	function log(label: string, amount: number) {
		setEntries((list) => [{ id: (list[0]?.id ?? 0) + 1, label, amount }, ...list].slice(0, 3));
	}
	return (
		<div id="demo" className="moon" data-low={share < 0.2 || undefined}>
			<svg className="moon-sky" viewBox="-180 -180 360 360" aria-hidden="true">
				<defs>
					<radialGradient id="rizq-glow">
						<stop offset="0.55" stopColor="#f6efdf" stopOpacity="0.35" />
						<stop offset="1" stopColor="#f6efdf" stopOpacity="0" />
					</radialGradient>
				</defs>
				<circle r={radius * 1.7} fill="url(#rizq-glow)" opacity={Math.max(0.15, share)} />
				<circle className="orbit-line" r={ring} />
				<circle className="moon-shadow" r={radius} />
				<path className="moon-lit" d={moonPath(share, radius)} />
				{bills.map((bill) => {
					const point = orbitPoint(bill.day, days, ring);
					return (
						<g
							key={bill.label}
							className="bill"
							data-paid={bill.day <= day || undefined}
							transform={`translate(${point.x} ${point.y})`}
						>
							<circle r="9" />
							<text y="-16">{bill.label}</text>
						</g>
					);
				})}
				<g className="today">
					<line
						x1={ring - 12}
						x2={ring + 14}
						style={{ transform: `rotate(${turn}deg)` } as CSSProperties}
					/>
					<text style={{ transform: `translate(${label.x}px, ${label.y + 4}px)` } as CSSProperties}>
						Today
					</text>
				</g>
			</svg>
			<div className="moon-readout" aria-live="polite">
				<b>{money(Math.max(0, left))}</b>
				<span>{left < 0 ? "over by " + money(-left) : "left of " + money(budget)}</span>
				<small>
					Day {day} ·{" "}
					{next ? `${next.label} in ${next.day - day} days` : "No more bills this month"}
				</small>
			</div>
			<label className="moon-day">
				<span>Move through the month</span>
				<input
					type="range"
					min="1"
					max={days}
					value={day}
					onChange={(event) => onDay(Number(event.target.value))}
				/>
			</label>
			<div className="moon-log" role="group" aria-label="Log a purchase">
				{purchases.map((item) => (
					<button key={item.label} type="button" onClick={() => log(item.label, item.amount)}>
						{item.label} <span>{money(item.amount)}</span>
					</button>
				))}
			</div>
			<ul className="moon-entries" aria-label="Logged purchases">
				{entries.length === 0 && <li className="hint">Tap a purchase to log it.</li>}
				{entries.map((entry) => (
					<li key={entry.id}>
						<span>{entry.label}</span>
						<span>−{money(entry.amount)}</span>
						<button
							type="button"
							aria-label={"Remove " + entry.label}
							onClick={() => setEntries((list) => list.filter((item) => item.id !== entry.id))}
						>
							×
						</button>
					</li>
				))}
			</ul>
		</div>
	);
}
