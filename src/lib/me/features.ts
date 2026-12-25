import { EYES, MOUTH, eyeCurves, smooth, type EyeMap, type FaceStitch } from "./likeness";
import { seeded } from "./stitch";

export interface Expression {
	gazeX: number;
	gazeY: number;
	lidLeft: number;
	lidRight: number;
	squint: number;
	open: number;
	wide: number;
	smile: number;
	brow: number;
}

export const AT_REST: Expression = {
	gazeX: 0,
	gazeY: 0,
	lidLeft: 0,
	lidRight: 0,
	squint: 0,
	open: 0,
	wide: 0.5,
	smile: 0.35,
	brow: 0,
};

type Colour = readonly [number, number, number];

const SKIN_LID: Colour = [112, 78, 66];
const SKIN_LID_LIGHT: Colour = [138, 98, 82];
const LASH: Colour = [34, 24, 22];
const WHITE: Colour = [214, 204, 198];
const WHITE_SHADE: Colour = [142, 126, 120];
const IRIS: Colour = [36, 25, 22];
const IRIS_LIGHT: Colour = [68, 46, 36];
const PUPIL: Colour = [16, 12, 13];
const GLINT: Colour = [250, 250, 252];
const LIP_UPPER: Colour = [140, 88, 80];
const LIP_UPPER_DARK: Colour = [112, 70, 62];
const LIP_LOWER: Colour = [196, 134, 126];
const LIP_LOWER_EDGE: Colour = [152, 100, 90];
const LIP_LINE: Colour = [70, 38, 34];
const INSIDE: Colour = [48, 20, 22];
const TONGUE: Colour = [150, 78, 76];
const TEETH: Colour = [240, 234, 224];
const TEETH_SHADE: Colour = [206, 196, 186];

const mix = (a: Colour, b: Colour, t: number): Colour => [
	a[0] + (b[0] - a[0]) * t,
	a[1] + (b[1] - a[1]) * t,
	a[2] + (b[2] - a[2]) * t,
];

const clamp01 = (value: number) => Math.min(1, Math.max(0, value));

const random = seeded(77);
const JITTER = Array.from({ length: 512 }, () => random() - 0.5);
const jitter = (index: number) => JITTER[index & 511]!;

export type Sew = (
	x: number,
	y: number,
	z: number,
	angle: number,
	length: number,
	width: number,
	colour: Colour,
) => void;

const EYE_DEPTH = 98;
const MOUTH_DEPTH = 124;

function sewEye(eye: EyeMap, side: 0 | 1, face: Expression, sew: Sew) {
	const lid = clamp01(side === 0 ? face.lidLeft : face.lidRight);
	const tilt = Math.atan2(eye.inner[1] - eye.outer[1], eye.inner[0] - eye.outer[0]);
	const curves = (s: number) => {
		const { x, upper, lower } = eyeCurves(eye, s);
		const raised = lower - (lower - upper) * 0.28 * face.squint;
		return { x, crease: upper, upper: upper + (raised - upper) * lid, lower: raised };
	};
	const irisX = eye.iris[0] + face.gazeX * 11;
	const irisY = eye.iris[1] + face.gazeY * 6;
	const sAt = (x: number) => (x - eye.outer[0]) / (eye.inner[0] - eye.outer[0]);
	let n = side * 131;

	if (lid < 0.97) {
		for (let row = 0; row < 7; row++) {
			const t = (row + 0.5) / 7;
			for (let i = 0; i < 13; i++) {
				const s = 0.05 + (0.9 * (i + 0.5 + jitter(n++) * 0.5)) / 13;
				const at = curves(s);
				const height = at.lower - at.upper;
				if (height < 1) continue;
				const shade = clamp01((1 - t) * 0.75 + Math.abs(s - 0.5) * 0.9);
				sew(
					at.x,
					at.upper + height * t,
					EYE_DEPTH,
					tilt + jitter(n++) * 0.3,
					9,
					Math.min(3.4, height / 5 + 0.8),
					mix(WHITE, WHITE_SHADE, shade),
				);
			}
		}
		const clipped = (x: number, y: number) => {
			const s = sAt(x);
			if (s <= 0.02 || s >= 0.98) return false;
			const at = curves(s);
			return y > at.upper - 0.6 && y < at.lower + 0.4;
		};
		for (let ring = 0; ring < 3; ring++) {
			const radius = eye.radius * [0.88, 0.62, 0.36][ring]!;
			const count = [26, 18, 10][ring]!;
			for (let i = 0; i < count; i++) {
				const turn = (i / count) * Math.PI * 2 + ring;
				const x = irisX + Math.cos(turn) * radius;
				const y = irisY + Math.sin(turn) * radius;
				if (!clipped(x, y)) continue;
				const colour =
					ring === 2 ? PUPIL : mix(IRIS, IRIS_LIGHT, clamp01(Math.sin(turn) * 0.7 + 0.1));
				sew(x, y, EYE_DEPTH + 2, turn, 6.4, 2.9, ring === 0 ? mix(colour, LASH, 0.45) : colour);
			}
		}
		for (let i = 0; i < 4; i++) {
			const y = irisY - 2.4 + i * 1.7;
			if (clipped(irisX, y)) sew(irisX, y, EYE_DEPTH + 2, 0, 7, 2.6, PUPIL);
		}
		const glintX = irisX - 3.6 - face.gazeX * 2;
		const glintY = irisY - 4 - face.gazeY;
		if (clipped(glintX, glintY - 1)) {
			sew(glintX, glintY, EYE_DEPTH + 4, 0.5, 5.4, 2.8, GLINT);
			sew(glintX + 7, glintY + 7, EYE_DEPTH + 4, 0.5, 2.6, 1.4, mix(GLINT, IRIS_LIGHT, 0.5));
		}
	}

	if (lid > 0.03 || face.squint > 0.03) {
		for (let row = 0; row < 7; row++) {
			const t = (row + 0.5) / 7;
			for (let i = 0; i < 13; i++) {
				const s = 0.04 + (0.92 * (i + 0.5 + jitter(n++) * 0.6)) / 13;
				const at = curves(s);
				const height = at.upper - at.crease;
				if (height < 0.8) continue;
				sew(
					at.x,
					at.crease + height * t,
					EYE_DEPTH + 5,
					tilt + (s - 0.5) * 0.5,
					9,
					Math.min(4, height / 5 + 1),
					mix(SKIN_LID_LIGHT, SKIN_LID, clamp01(Math.abs(t - 0.45) * 1.8 + jitter(n++) * 0.3)),
				);
			}
		}
	}

	for (let i = 0; i < 19; i++) {
		const s = (i + 0.5) / 19;
		const here = curves(s);
		const next = curves(Math.min(1, s + 0.05));
		const slope = Math.atan2(next.upper - here.upper, next.x - here.x);
		const weight = 0.55 + Math.sin(Math.PI * s) * 0.6;
		sew(here.x, here.upper - 0.6, EYE_DEPTH + 6, slope, 7, 3.4 * weight + 0.5, LASH);
	}
	for (let i = 0; i < 13; i++) {
		const s = (i + 0.7) / 13.4;
		const here = curves(s);
		const next = curves(Math.min(1, s + 0.05));
		const slope = Math.atan2(next.lower - here.lower, next.x - here.x);
		sew(here.x, here.lower + 0.8, EYE_DEPTH + 5, slope, 6.4, 1.7, mix(LASH, SKIN_LID, 0.55));
	}
}

function sewMouth(face: Expression, sew: Sew) {
	const open = clamp01(face.open);
	const smile = face.smile;
	const half = MOUTH.halfWidth + smile * 9 + (face.wide - 0.5) * 24 * (0.35 + open) - open * 5;
	const cos = Math.cos(MOUTH.slope);
	const sin = Math.sin(MOUTH.slope);
	const grin = smooth(0.62, 1, smile);
	const gap = open * 31 + grin * 13;
	const lift = 3 + open * 4 + grin * 5;
	const place = (s: number, y: number) => {
		const x = s * half;
		return { x: MOUTH.x + x * cos - y * sin, y: MOUTH.y + x * sin + y * cos };
	};
	const edge = (s: number) => Math.max(0, 1 - s * s);
	const corner = (s: number) => -smile * 11 * Math.abs(s) ** 1.9 + smile * 3;
	const upperInner = (s: number) => corner(s) - (lift - 3) * edge(s) ** 0.6 + 0.8 * Math.cos(s * 9);
	const lowerInner = (s: number) => corner(s) + (gap - (lift - 3)) * edge(s) ** 0.62;
	const cupid = (s: number) =>
		1 - 0.2 * Math.exp(-((s / 0.1) ** 2)) + 0.1 * Math.exp(-(((Math.abs(s) - 0.2) / 0.14) ** 2));
	const round = 1 + (0.5 - face.wide) * 0.5 * open;
	const upperOuter = (s: number) =>
		upperInner(s) - (12.5 - smile * 2.4) * round * cupid(s) * edge(s) ** 0.75;
	const lowerOuter = (s: number) =>
		lowerInner(s) + (17.5 - smile * 2.6 - open * 2) * round * edge(s) ** 0.8;
	const z = (s: number) => MOUTH_DEPTH - s * s * 22;
	let n = 300;

	const inner = (s: number) => lowerInner(s) - upperInner(s);
	if (gap > 1) {
		for (let row = 0; row < 7; row++) {
			const t = (row + 0.5) / 7;
			for (let i = 0; i < 17; i++) {
				const s = -0.94 + (1.88 * (i + 0.5)) / 17;
				const height = inner(s);
				if (height < 1.4) continue;
				const at = place(s, upperInner(s) + height * t);
				const tongue =
					smooth(0.62, 1, t) * smooth(0.75, 0.2, Math.abs(s)) * smooth(0.25, 0.6, open);
				sew(at.x, at.y, z(s) - 8, MOUTH.slope, 10, height / 6 + 1, mix(INSIDE, TONGUE, tongue));
			}
		}
		for (let i = 0; i < 24; i++) {
			const s = -0.78 + (1.56 * (i + 0.5)) / 24;
			const height = Math.min(inner(s) * (0.55 + grin * 0.4), 14 - Math.abs(s) * 3);
			if (height < 2) continue;
			const at = place(s, upperInner(s) + height / 2);
			const shade = clamp01(Math.abs(s) * 0.95 + (i % 3 === 0 ? 0.35 : 0));
			sew(at.x, at.y, z(s) - 5, Math.PI / 2, height + 1.5, 4.6, mix(TEETH, TEETH_SHADE, shade));
		}
	}

	for (let row = 0; row < 3; row++) {
		for (let i = 0; i < 30; i++) {
			const s = -0.98 + (1.96 * (i + 0.5 + jitter(n++) * 0.4)) / 30;
			const top = upperOuter(s);
			const height = upperInner(s) - top;
			const at = place(s, top + (height * (row + 0.5)) / 3);
			const colour = mix(
				LIP_UPPER,
				LIP_UPPER_DARK,
				clamp01(row * 0.3 + Math.abs(s) * 0.5 + jitter(n++) * 0.5),
			);
			sew(at.x, at.y, z(s), Math.PI / 2 - s * 0.7, height / 2.2 + 1.6, 4.3, colour);
		}
	}
	for (let row = 0; row < 4; row++) {
		for (let i = 0; i < 28; i++) {
			const s = -0.95 + (1.9 * (i + 0.5 + jitter(n++) * 0.4)) / 28;
			const top = lowerInner(s);
			const height = lowerOuter(s) - top;
			const t = (row + 0.5) / 4;
			const at = place(s, top + height * t);
			const colour = mix(
				LIP_LOWER,
				LIP_LOWER_EDGE,
				clamp01(Math.abs(t - 0.45) * 1.3 + s * s * 0.8 + jitter(n++) * 0.35),
			);
			sew(at.x, at.y, z(s) + 1, Math.PI / 2 + s * 0.7, height / 2.8 + 1.8, 4.4, colour);
		}
	}
	for (let i = 0; i < 26; i++) {
		const s = -0.97 + (1.94 * (i + 0.5)) / 26;
		const next = s + 0.05;
		const slope = MOUTH.slope + Math.atan2(upperInner(next) - upperInner(s), 0.05 * half);
		const at = place(s, upperInner(s) + 0.4);
		const ends = smooth(0.7, 1, Math.abs(s));
		sew(
			at.x,
			at.y,
			z(s) + 2,
			slope,
			6.4,
			(2 + ends * 1.2) * (1 - grin * (1 - ends) * 0.6),
			LIP_LINE,
		);
	}
}

export function sewFeatures(face: Expression, sew: Sew) {
	sewEye(EYES[0], 0, face, sew);
	sewEye(EYES[1], 1, face, sew);
	sewMouth(face, sew);
}

export const FEATURE_LIMIT = 1400;

export function featureStitches(face: Expression): FaceStitch[] {
	const out: FaceStitch[] = [];
	sewFeatures(face, (x, y, z, angle, length, width, [r, g, b]) =>
		out.push({
			x,
			y,
			z,
			angle,
			length,
			width,
			r,
			g,
			b,
			head: 1,
			jaw: 0,
			brow: 0,
			cheek: 0,
			order: 0,
		}),
	);
	return out;
}
