import { seeded, stitchBitmap, type Bitmap, type Stitch } from "./stitch";

export const PORTRAIT_SIZE = 800;
export const PORTRAIT_WIDTH = 880;
export const PORTRAIT_SOURCE = "/images/sohel-linkedin-800.webp";

type Point = readonly [number, number];

export const SILHOUETTE: readonly Point[] = [
	[25, 800],
	[36, 740],
	[45, 690],
	[60, 665],
	[90, 648],
	[150, 625],
	[230, 590],
	[275, 570],
	[300, 548],
	[325, 520],
	[325, 480],
	[304, 460],
	[284, 436],
	[271, 405],
	[264, 391],
	[250, 382],
	[236, 345],
	[230, 315],
	[231, 292],
	[242, 280],
	[238, 255],
	[228, 220],
	[218, 200],
	[216, 180],
	[227, 150],
	[247, 120],
	[272, 90],
	[293, 73],
	[322, 57],
	[357, 42],
	[400, 39],
	[440, 39],
	[470, 53],
	[499, 60],
	[527, 79],
	[551, 104],
	[573, 127],
	[582, 152],
	[582, 185],
	[577, 210],
	[576, 240],
	[574, 263],
	[590, 268],
	[599, 287],
	[600, 305],
	[593, 330],
	[582, 350],
	[578, 364],
	[565, 373],
	[550, 369],
	[543, 380],
	[541, 420],
	[540, 468],
	[549, 474],
	[562, 486],
	[602, 528],
	[632, 552],
	[722, 596],
	[800, 632],
	[826, 648],
	[846, 680],
	[858, 730],
	[866, 800],
];

export interface EyeMap {
	outer: Point;
	inner: Point;
	rise: number;
	fall: number;
	iris: Point;
	radius: number;
}

export const EYES: readonly [EyeMap, EyeMap] = [
	{ outer: [285, 275], inner: [346, 268], rise: 12, fall: 8, iris: [319, 268], radius: 12.6 },
	{ outer: [486, 262], inner: [421, 267], rise: 12.5, fall: 7, iris: [456, 260], radius: 12.6 },
];

export const MOUTH = { x: 394, y: 403, slope: -0.085, halfWidth: 60 } as const;

export const NECK_PIVOT = { x: 412, y: 520, z: -50 } as const;

export interface FaceStitch extends Stitch {
	z: number;
	head: number;
	jaw: number;
	brow: number;
	cheek: number;
	order: number;
}

export function insidePolygon(polygon: readonly Point[], x: number, y: number): boolean {
	let inside = false;
	for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
		const [ax, ay] = polygon[i]!;
		const [bx, by] = polygon[j]!;
		if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) inside = !inside;
	}
	return inside;
}

export const smooth = (from: number, to: number, value: number) => {
	const t = Math.min(1, Math.max(0, (value - from) / (to - from)));
	return t * t * (3 - 2 * t);
};

const bump = (x: number, y: number, cx: number, cy: number, rx: number, ry: number) =>
	Math.exp(-(((x - cx) / rx) ** 2) - ((y - cy) / ry) ** 2);

export function eyeCurves(eye: EyeMap, s: number) {
	const x = eye.outer[0] + (eye.inner[0] - eye.outer[0]) * s;
	const y = eye.outer[1] + (eye.inner[1] - eye.outer[1]) * s;
	const arch = Math.sin(Math.PI * Math.min(1, Math.max(0, s)) ** 0.92) ** 0.8;
	return { x, y, upper: y - eye.rise * arch, lower: y + eye.fall * arch };
}

function inEye(x: number, y: number, slack = 0): boolean {
	return EYES.some((eye) => {
		const s = (x - eye.outer[0]) / (eye.inner[0] - eye.outer[0]);
		if (s < 0 || s > 1) return false;
		const { upper, lower } = eyeCurves(eye, s);
		return y > upper - slack && y < lower + slack;
	});
}

const mouthPatch = (x: number, y: number) =>
	((x - MOUTH.x) / 86) ** 2 + ((y - MOUTH.y - (x - MOUTH.x) * MOUTH.slope) / 42) ** 2;

export function mendMouth(bitmap: Bitmap): Bitmap {
	const { width, height } = bitmap;
	const data = new Uint8ClampedArray(bitmap.data);
	const left = MOUTH.x - 90;
	const top = MOUTH.y - 52;
	const cell = 4;
	const columns = Math.ceil(180 / cell);
	const rows = Math.ceil(104 / cell);
	const grid = new Float32Array(columns * rows * 3);
	const open = new Uint8Array(columns * rows);
	for (let r = 0; r < rows; r++) {
		for (let c = 0; c < columns; c++) {
			const x = Math.round(left + c * cell);
			const y = Math.round(top + r * cell);
			const at = (y * width + x) * 4;
			const hole = mouthPatch(x, y) < 1 && r > 0 && r < rows - 1 && c > 0 && c < columns - 1;
			open[r * columns + c] = hole ? 1 : 0;
			for (let k = 0; k < 3; k++)
				grid[(r * columns + c) * 3 + k] = hole ? [168, 122, 98][k]! : data[at + k]!;
		}
	}
	for (let round = 0; round < 320; round++) {
		for (let r = 1; r < rows - 1; r++) {
			for (let c = 1; c < columns - 1; c++) {
				const i = r * columns + c;
				if (!open[i]) continue;
				for (let k = 0; k < 3; k++) {
					grid[i * 3 + k] =
						(grid[(i - 1) * 3 + k]! +
							grid[(i + 1) * 3 + k]! +
							grid[(i - columns) * 3 + k]! +
							grid[(i + columns) * 3 + k]!) /
						4;
				}
			}
		}
	}
	for (let y = Math.floor(top); y < Math.min(height, top + 104); y++) {
		for (let x = Math.floor(left); x < Math.min(width, left + 180); x++) {
			if (mouthPatch(x, y) >= 1) continue;
			const c = Math.min(columns - 2, Math.max(0, (x - left) / cell));
			const r = Math.min(rows - 2, Math.max(0, (y - top) / cell));
			const c0 = Math.floor(c);
			const r0 = Math.floor(r);
			const fc = c - c0;
			const fr = r - r0;
			for (let k = 0; k < 3; k++) {
				const at = (dr: number, dc: number) => grid[((r0 + dr) * columns + c0 + dc) * 3 + k]!;
				data[(y * width + x) * 4 + k] =
					(at(0, 0) * (1 - fc) + at(0, 1) * fc) * (1 - fr) +
					(at(1, 0) * (1 - fc) + at(1, 1) * fc) * fr;
			}
		}
	}
	return { width, height, data };
}

function spacingAt(x: number, y: number): number {
	const eyes = Math.max(bump(x, y, 316, 266, 52, 30), bump(x, y, 454, 258, 52, 30));
	const nose = bump(x, y, 392, 330, 46, 36);
	const mouth = bump(x, y, 394, 405, 80, 44);
	const face = Math.max(eyes, nose * 0.8, mouth * 0.7);
	const base = y > 500 ? 5.6 : y < 215 ? 4.2 : 4;
	return base - face * 1.5;
}

function depthAt(x: number, y: number, skin: boolean): number {
	const skull = 1 - ((x - 402) / 205) ** 2 - ((y - 285) / 265) ** 2;
	const nose = bump(x, y, 386, 325, 30, 40) * 26 + bump(x, y, 382, 270, 20, 50) * 10;
	const ears = bump(x, y, 588, 320, 36, 80) * 34 + bump(x, y, 236, 330, 32, 80) * 34;
	const head = Math.sqrt(Math.max(0, skull)) * 128 + nose - ears;
	return y > 460 && !skin ? 14 : head;
}

const isSkin = (r: number, b: number) => r > b + 18;

export function widenPortrait(source: Bitmap): Bitmap {
	const { height } = source;
	const width = PORTRAIT_WIDTH;
	const data = new Uint8ClampedArray(width * height * 4);
	const last = source.width - 6;
	for (let y = 0; y < height; y++) {
		for (let x = 0; x < width; x++) {
			const from =
				(Math.max(y, x > last ? 650 : 0) * source.width + (x > last ? last * 2 - x : x)) * 4;
			const to = (y * width + x) * 4;
			for (let k = 0; k < 4; k++) data[to + k] = source.data[from + k]!;
		}
	}
	return { width, height, data };
}

const EDGE = 4;
const withinEdge = (x: number, y: number) =>
	insidePolygon(SILHOUETTE, x - EDGE, y) &&
	insidePolygon(SILHOUETTE, x + EDGE, y) &&
	insidePolygon(SILHOUETTE, x, y - EDGE);

export function stitchPortrait(source: Bitmap): FaceStitch[] {
	const bitmap = widenPortrait(mendMouth(source));
	const random = seeded(41);
	const grain = (x: number, y: number) => {
		if (y > 470) return x < 400 ? 0.62 : Math.PI - 0.62;
		return Math.PI / 2 - ((x - 398) / 180) * 0.75;
	};
	const layer = (seed: number, scale: number, cover: number) =>
		stitchBitmap(bitmap, {
			seed,
			threads: 48,
			reach: 2.9,
			cover,
			blur: 4,
			grain,
			spacing: (x, y) => spacingAt(x, y) * scale,
			inside: (x, y) => withinEdge(x, y) && !inEye(x, y, -1),
		});
	const under = (stitch: Stitch) => ({
		...stitch,
		length: stitch.length * 0.8,
		r: stitch.r * 0.84,
		g: stitch.g * 0.82,
		b: stitch.b * 0.82,
	});
	const ground = layer(3, 2.6, 2.6).map(under);
	const padding = layer(5, 1.7, 1.95).map(under);
	return [...ground, ...padding, ...layer(19, 1, 1.12)].map((stitch) => {
		const { x, y, r, b } = stitch;
		const skin = isSkin(r, b);
		const head = y < 462 ? 1 : skin ? 1 - smooth(480, 610, y) : 0;
		const inFace = head * smooth(270, 330, x) * (1 - smooth(490, 545, x));
		const nearFace = Math.hypot((x - 398) / 0.9, y - 320) / 520;
		return {
			...stitch,
			z: depthAt(x, y, skin) * (y > 460 ? 1 - smooth(460, 600, y) * 0.9 : 1),
			head,
			jaw: inFace * smooth(402, 450, y) * (1 - smooth(500, 575, y)),
			brow: Math.min(1, bump(x, y, 312, 230, 40, 14) + bump(x, y, 462, 222, 44, 13)),
			cheek: Math.min(1, bump(x, y, 296, 345, 42, 40) + bump(x, y, 484, 335, 42, 40)),
			order: Math.min(1, nearFace * 0.85 + random() * 0.15),
		};
	});
}
