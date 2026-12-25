import { SILHOUETTE, insidePolygon } from "./likeness";
import type { Stitch } from "./stitch";

export interface QuiltField {
	x: number;
	y: number;
	width: number;
	height: number;
	columns: number;
	rows: number;
	distance: Float32Array;
}

export interface ThreadPose extends Stitch {
	quilt: number;
}

export const ROW_GAP = 40;
export const FIRST_ROW = 26;

function distanceToSilhouette(x: number, y: number): number {
	let least = Infinity;
	for (let i = 0; i < SILHOUETTE.length - 1; i++) {
		const [ax, ay] = SILHOUETTE[i]!;
		const [bx, by] = SILHOUETTE[i + 1]!;
		const dx = bx - ax;
		const dy = by - ay;
		const t = Math.min(1, Math.max(0, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy)));
		least = Math.min(least, (x - ax - dx * t) ** 2 + (y - ay - dy * t) ** 2);
	}
	return Math.sqrt(least);
}

function soften(distance: Float32Array, columns: number, rows: number) {
	const before = distance.slice();
	for (let row = 1; row < rows - 1; row++) {
		for (let column = 1; column < columns - 1; column++) {
			const i = row * columns + column;
			const near =
				(before[i - 1]! + before[i + 1]! + before[i - columns]! + before[i + columns]!) / 4;
			const amount = Math.min(0.9, Math.max(0, before[i]! / 90));
			distance[i] = before[i]! + (near - before[i]!) * amount;
		}
	}
}

export function quiltField(): QuiltField {
	const field = { x: -1500, y: -1100, width: 3800, height: 2300, columns: 190, rows: 115 };
	const distance = new Float32Array(field.columns * field.rows);
	for (let row = 0; row < field.rows; row++) {
		for (let column = 0; column < field.columns; column++) {
			const x = field.x + ((column + 0.5) / field.columns) * field.width;
			const y = Math.min(796, field.y + ((row + 0.5) / field.rows) * field.height);
			const inside = insidePolygon(SILHOUETTE, x, y);
			distance[row * field.columns + column] = distanceToSilhouette(x, y) * (inside ? -1 : 1);
		}
	}
	for (let round = 0; round < 3; round++) soften(distance, field.columns, field.rows);
	return { ...field, distance };
}

export function fieldAt(field: QuiltField, x: number, y: number): number {
	const c = Math.min(
		field.columns - 1.001,
		Math.max(0, ((x - field.x) / field.width) * field.columns - 0.5),
	);
	const r = Math.min(
		field.rows - 1.001,
		Math.max(0, ((y - field.y) / field.height) * field.rows - 0.5),
	);
	const c0 = Math.floor(c);
	const r0 = Math.floor(r);
	const at = (row: number, column: number) => field.distance[row * field.columns + column]!;
	const top = at(r0, c0) + (at(r0, c0 + 1) - at(r0, c0)) * (c - c0);
	const bottom = at(r0 + 1, c0) + (at(r0 + 1, c0 + 1) - at(r0 + 1, c0)) * (c - c0);
	return top + (bottom - top) * (r - r0);
}

export type Thread = readonly [number, number, number];

export function quiltRows(field: QuiltField, threads: readonly Thread[], rows = 24): ThreadPose[] {
	const out: ThreadPose[] = [];
	const centre = { x: 400, y: 560 };
	for (let row = 0; row < rows; row++) {
		const level = FIRST_ROW + row * ROW_GAP;
		let last: { x: number; y: number } | undefined;
		let travelled = 0;
		const thread = threads[row % threads.length]!;
		for (let step = 0; step <= 1500; step++) {
			const turn = Math.PI * 0.76 + (step / 1500) * Math.PI * 1.48;
			const cos = Math.cos(turn);
			const sin = Math.sin(turn);
			let far = 1900;
			while (far > 60 && fieldAt(field, centre.x + cos * far, centre.y + sin * far) > level)
				far -= 10;
			let near = far;
			let out_ = far + 10;
			for (let i = 0; i < 6; i++) {
				const middle = (near + out_) / 2;
				if (fieldAt(field, centre.x + cos * middle, centre.y + sin * middle) > level) out_ = middle;
				else near = middle;
			}
			const x = centre.x + cos * near;
			const y = centre.y + sin * near;
			if (last) {
				const length = Math.hypot(x - last.x, y - last.y);
				if (length > 70) travelled = 0;
				else travelled += length;
				if (travelled >= 19) {
					travelled = 0;
					if (y < 830)
						out.push({
							x,
							y,
							angle: Math.atan2(y - last.y, x - last.x),
							length: 11.5,
							width: 3,
							r: thread[0],
							g: thread[1],
							b: thread[2],
							quilt: level,
						});
				}
			}
			last = { x, y };
		}
	}
	return out;
}
