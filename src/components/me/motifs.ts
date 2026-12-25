import { LAND_DOTS, HOME, REMOTE_TEAMS, project } from "../home/remote-map";
import type { Exhibit, MotifName } from "../../lib/me/exhibits";
import { stitchBitmap, type Stitch } from "../../lib/me/stitch";

export const MOTIF_SIZE = 440;

const RED = "#c2452f";
const INDIGO = "#34509f";
const MUSTARD = "#dd9f33";
const GREEN = "#3a8566";
const CREAM = "#eadcc3";
const PINK = "#d97f8b";
const SKY = "#5f9fce";
const DEEP = "#24356f";

type Ink = CanvasRenderingContext2D;

function box(ctx: Ink, x: number, y: number, w: number, h: number, r: number, fill: string) {
	ctx.fillStyle = fill;
	ctx.beginPath();
	ctx.roundRect(x, y, w, h, r);
	ctx.fill();
}

function disc(ctx: Ink, x: number, y: number, r: number, fill: string, squash = 1) {
	ctx.fillStyle = fill;
	ctx.beginPath();
	ctx.ellipse(x, y, r, r * squash, 0, 0, Math.PI * 2);
	ctx.fill();
}

function shape(ctx: Ink, fill: string, points: readonly (readonly [number, number])[]) {
	ctx.fillStyle = fill;
	ctx.beginPath();
	points.forEach(([x, y], index) => (index ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
	ctx.closePath();
	ctx.fill();
}

function stroke(ctx: Ink, colour: string, width: number, draw: () => void) {
	ctx.strokeStyle = colour;
	ctx.lineWidth = width;
	ctx.lineCap = "round";
	ctx.lineJoin = "round";
	ctx.beginPath();
	draw();
	ctx.stroke();
}

const arrow = (ctx: Ink, x: number, y: number, size: number, up: boolean, fill: string) => {
	const s = up ? -1 : 1;
	shape(ctx, fill, [
		[x - size * 0.28, y - size * s],
		[x + size * 0.28, y - size * s],
		[x + size * 0.28, y],
		[x + size * 0.75, y],
		[x, y + size * s],
		[x - size * 0.75, y],
		[x - size * 0.28, y],
	]);
};

function words(
	ctx: Ink,
	text: string,
	x: number,
	y: number,
	width: number,
	size: number,
	fill: string,
) {
	ctx.textAlign = "center";
	ctx.textBaseline = "middle";
	ctx.font = `italic 700 ${size}px Georgia, serif`;
	const fit = Math.min(1, width / ctx.measureText(text).width);
	ctx.font = `italic 700 ${size * fit}px Georgia, serif`;
	ctx.fillStyle = fill;
	ctx.fillText(text, x, y);
}

const PATCHES = [RED, INDIGO, MUSTARD, GREEN, PINK, SKY];

const DRAW: Record<Exclude<MotifName, "world">, (ctx: Ink, word: string) => void> = {
	phones(ctx) {
		for (const [x, tone, up] of [
			[62, INDIGO, false],
			[236, RED, true],
		] as const) {
			box(ctx, x, 60, 148, 310, 30, tone);
			box(ctx, x + 15, 86, 118, 246, 12, CREAM);
			disc(ctx, x + 74, 351, 9, CREAM);
			disc(ctx, x + 74, 176, 45, MUSTARD);
			arrow(ctx, x + 74, 178, 30, up, tone);
			box(ctx, x + 34, 250, 80, 15, 7, tone);
			box(ctx, x + 34, 280, 80, 26, 13, GREEN);
		}
	},
	talk(ctx) {
		box(ctx, 40, 70, 240, 158, 46, INDIGO);
		shape(ctx, INDIGO, [
			[84, 210],
			[156, 210],
			[78, 274],
		]);
		box(ctx, 162, 190, 240, 158, 46, MUSTARD);
		shape(ctx, MUSTARD, [
			[290, 330],
			[362, 330],
			[366, 396],
		]);
		for (const x of [102, 160, 218]) disc(ctx, x, 142, 15, CREAM);
		for (const x of [224, 282, 340]) disc(ctx, x, 270, 15, RED);
	},
	ticket(ctx) {
		ctx.save();
		ctx.translate(220, 215);
		ctx.rotate(-0.2);
		box(ctx, -186, -98, 372, 196, 20, RED);
		stroke(ctx, CREAM, 8, () => {
			for (let y = -78; y < 90; y += 30) {
				ctx.moveTo(84, y);
				ctx.lineTo(84, y + 12);
			}
		});
		shape(
			ctx,
			MUSTARD,
			Array.from({ length: 10 }, (_, i) => {
				const r = i % 2 ? 29 : 66;
				const turn = (i / 10) * Math.PI * 2 - Math.PI / 2;
				return [-58 + Math.cos(turn) * r, Math.sin(turn) * r] as const;
			}),
		);
		for (let i = 0; i < 5; i++) box(ctx, 112, -62 + i * 27, 46, 14, 5, CREAM);
		ctx.globalCompositeOperation = "destination-out";
		disc(ctx, -188, 0, 26, "#000");
		disc(ctx, 188, 0, 26, "#000");
		ctx.restore();
	},
	drop(ctx) {
		ctx.fillStyle = SKY;
		ctx.beginPath();
		ctx.moveTo(220, 34);
		ctx.bezierCurveTo(262, 130, 352, 178, 352, 272);
		ctx.bezierCurveTo(352, 354, 292, 398, 220, 398);
		ctx.bezierCurveTo(148, 398, 88, 354, 88, 272);
		ctx.bezierCurveTo(88, 178, 178, 130, 220, 34);
		ctx.fill();
		disc(ctx, 272, 196, 22, CREAM, 1.5);
		disc(ctx, 176, 266, 17, DEEP, 1.4);
		disc(ctx, 258, 266, 17, DEEP, 1.4);
		stroke(ctx, DEEP, 10, () => ctx.arc(217, 300, 26, 0.3, Math.PI - 0.3));
		disc(ctx, 142, 306, 16, PINK, 0.7);
		disc(ctx, 296, 306, 16, PINK, 0.7);
	},
	moon(ctx) {
		disc(ctx, 200, 216, 164, MUSTARD);
		ctx.globalCompositeOperation = "destination-out";
		disc(ctx, 266, 180, 138, "#000");
		ctx.globalCompositeOperation = "source-over";
		disc(ctx, 290, 226, 72, GREEN);
		disc(ctx, 290, 226, 52, CREAM);
		shape(
			ctx,
			GREEN,
			Array.from({ length: 16 }, (_, i) => {
				const r = i % 2 ? 18 : 36;
				const turn = (i / 16) * Math.PI * 2;
				return [290 + Math.cos(turn) * r, 226 + Math.sin(turn) * r] as const;
			}),
		);
	},
	download(ctx) {
		[RED, MUSTARD, GREEN, SKY].forEach((tone, i) => box(ctx, 132 + i * 45, 46, 38, 176, 6, tone));
		shape(ctx, INDIGO, [
			[72, 206],
			[368, 206],
			[220, 338],
		]);
		box(ctx, 60, 358, 320, 40, 18, INDIGO);
	},
	photos(ctx) {
		for (const [turn, tone] of [
			[-0.2, MUSTARD],
			[0.16, RED],
			[0, CREAM],
		] as const) {
			ctx.save();
			ctx.translate(220, 220);
			ctx.rotate(turn);
			box(ctx, -150, -130, 300, 260, 14, tone);
			ctx.restore();
		}
		box(ctx, 92, 112, 256, 184, 6, SKY);
		disc(ctx, 292, 158, 26, MUSTARD);
		shape(ctx, GREEN, [
			[92, 296],
			[92, 262],
			[176, 170],
			[266, 296],
		]);
		shape(ctx, DEEP, [
			[206, 296],
			[284, 212],
			[348, 272],
			[348, 296],
		]);
	},
	ghost(ctx) {
		ctx.fillStyle = INDIGO;
		ctx.beginPath();
		ctx.moveTo(76, 386);
		ctx.lineTo(76, 200);
		ctx.bezierCurveTo(76, 8, 364, 8, 364, 200);
		ctx.lineTo(364, 386);
		for (let i = 0; i < 3; i++) {
			const x = 364 - i * 96;
			ctx.quadraticCurveTo(x - 24, 330, x - 48, 372);
			ctx.quadraticCurveTo(x - 72, 410, x - 96, 372);
		}
		ctx.fill();
		stroke(ctx, CREAM, 22, () => {
			ctx.moveTo(140, 168);
			ctx.lineTo(180, 198);
			ctx.lineTo(140, 228);
			ctx.moveTo(224, 232);
			ctx.lineTo(292, 232);
		});
	},
	patch(ctx, word) {
		box(ctx, 62, 62, 316, 316, 40, GREEN);
		box(ctx, 88, 88, 264, 264, 26, CREAM);
		words(ctx, word.slice(0, 1).toUpperCase(), 216, 228, 220, 230, RED);
	},
	quilt(ctx) {
		PATCHES.forEach((tone, i) => {
			const x = 28 + (i % 3) * 132;
			const y = 86 + Math.floor(i / 3) * 132;
			box(ctx, x, y, 122, 122, 10, tone);
			const middle = [x + 61, y + 61] as const;
			if (i === 0)
				shape(ctx, CREAM, [
					[x + 61, y + 22],
					[x + 100, y + 61],
					[x + 61, y + 100],
					[x + 22, y + 61],
				]);
			if (i === 1) disc(ctx, ...middle, 34, CREAM);
			if (i === 2) arrow(ctx, ...middle, 36, false, RED);
			if (i === 3) {
				disc(ctx, ...middle, 34, MUSTARD);
				disc(ctx, x + 76, y + 50, 30, GREEN);
			}
			if (i === 4) box(ctx, x + 28, y + 36, 66, 50, 8, INDIGO);
			if (i === 5) {
				disc(ctx, x + 44, y + 58, 11, DEEP);
				disc(ctx, x + 80, y + 58, 11, DEEP);
			}
		});
	},
	steps(ctx) {
		[SKY, GREEN, MUSTARD, PINK, RED].forEach((tone, i) => {
			const height = 66 + i * 62;
			box(ctx, 34 + i * 76, 396 - height, 68, height, 8, tone);
		});
		stroke(ctx, INDIGO, 9, () => {
			ctx.moveTo(372, 86);
			ctx.lineTo(372, 22);
		});
		shape(ctx, INDIGO, [
			[372, 20],
			[430, 40],
			[372, 60],
		]);
	},
	computer(ctx) {
		box(ctx, 58, 48, 324, 244, 24, MUSTARD);
		box(ctx, 84, 74, 272, 180, 12, DEEP);
		stroke(ctx, CREAM, 13, () => {
			ctx.moveTo(114, 116);
			ctx.lineTo(142, 138);
			ctx.lineTo(114, 160);
			ctx.moveTo(172, 162);
			ctx.lineTo(222, 162);
		});
		box(ctx, 114, 194, 134, 14, 7, SKY);
		box(ctx, 114, 220, 84, 14, 7, PINK);
		box(ctx, 178, 290, 84, 38, 4, RED);
		box(ctx, 66, 330, 308, 58, 16, RED);
		for (let i = 0; i < 7; i++) box(ctx, 88 + i * 39, 348, 26, 20, 5, CREAM);
	},
	envelope(ctx) {
		box(ctx, 36, 96, 368, 252, 18, CREAM);
		shape(ctx, RED, [
			[46, 98],
			[394, 98],
			[220, 246],
		]);
		stroke(ctx, INDIGO, 9, () => {
			ctx.moveTo(48, 336);
			ctx.lineTo(172, 214);
			ctx.moveTo(392, 336);
			ctx.lineTo(268, 214);
		});
		ctx.fillStyle = MUSTARD;
		ctx.beginPath();
		ctx.moveTo(220, 292);
		ctx.bezierCurveTo(140, 234, 178, 176, 220, 214);
		ctx.bezierCurveTo(262, 176, 300, 234, 220, 292);
		ctx.fill();
	},
	paper(ctx) {
		box(ctx, 88, 30, 264, 372, 12, CREAM);
		disc(ctx, 140, 88, 30, INDIGO);
		box(ctx, 188, 66, 130, 18, 8, RED);
		box(ctx, 188, 98, 92, 13, 6, MUSTARD);
		for (let i = 0; i < 6; i++)
			box(ctx, 114, 148 + i * 38, i % 3 === 2 ? 130 : 208, 15, 7, i % 3 ? SKY : INDIGO);
	},
	spools(ctx) {
		[RED, INDIGO, GREEN].forEach((tone, i) => {
			const x = 34 + i * 128;
			box(ctx, x, 108, 116, 34, 12, MUSTARD);
			box(ctx, x + 14, 138, 88, 168, 4, tone);
			box(ctx, x, 302, 116, 34, 12, MUSTARD);
		});
		stroke(ctx, RED, 7, () => {
			ctx.moveTo(48, 300);
			ctx.bezierCurveTo(60, 440, 240, 330, 400, 396);
		});
	},
	quote(ctx) {
		[70, 232].forEach((x, i) => {
			const tone = i ? MUSTARD : RED;
			disc(ctx, x + 66, 250, 68, tone);
			ctx.fillStyle = tone;
			ctx.beginPath();
			ctx.moveTo(x - 2, 250);
			ctx.bezierCurveTo(x - 4, 150, x + 40, 96, x + 116, 86);
			ctx.bezierCurveTo(x + 84, 124, x + 72, 152, x + 70, 184);
			ctx.lineTo(x + 40, 260);
			ctx.fill();
		});
	},
	name(ctx, word) {
		words(ctx, word, 220, 196, 400, 190, RED);
		stroke(ctx, INDIGO, 9, () => {
			ctx.moveTo(70, 306);
			ctx.bezierCurveTo(150, 340, 240, 274, 372, 308);
		});
		disc(ctx, 220, 352, 11, MUSTARD);
		disc(ctx, 186, 348, 7, GREEN);
		disc(ctx, 254, 348, 7, GREEN);
	},
};

const LEANING: Partial<Record<MotifName, number>> = {
	name: 0.5,
	spools: 0.08,
	quote: -0.7,
	ghost: 1.2,
	steps: 0,
	moon: -0.8,
};

const rgb = (hex: string): [number, number, number] => [
	Number.parseInt(hex.slice(1, 3), 16),
	Number.parseInt(hex.slice(3, 5), 16),
	Number.parseInt(hex.slice(5, 7), 16),
];

function worldMotif(): Stitch[] {
	const zoom = MOTIF_SIZE / 1060;
	const place = (x: number, y: number) => ({ x: (x - 180) * zoom, y: (y - 40) * zoom + 150 });
	const stitches: Stitch[] = [];
	const add = (x: number, y: number, angle: number, length: number, width: number, hex: string) => {
		const [r, g, b] = rgb(hex);
		stitches.push({ x, y, angle, length, width, r, g, b });
	};
	for (const dot of LAND_DOTS) {
		const { x, y } = place(dot.x, dot.y);
		if (x < 0 || x > MOTIF_SIZE || dot.lat < -38) continue;
		add(x, y, 0.8, 5.4, 2.4, GREEN);
	}
	const from = project(HOME);
	const home = place(from.x, from.y);
	const knot = (x: number, y: number, hex: string) => {
		for (let i = 0; i < 6; i++) add(x, y, (i / 6) * Math.PI, 15, 4, hex);
	};
	for (const team of REMOTE_TEAMS) {
		const there = project(team);
		const end = place(there.x, there.y);
		const lift = Math.hypot(end.x - home.x, end.y - home.y) * 0.42;
		const at = (t: number) => ({
			x: home.x + (end.x - home.x) * t,
			y: home.y + (end.y - home.y) * t - Math.sin(t * Math.PI) * lift,
		});
		const count = Math.round(lift / 4) + 8;
		for (let i = 0; i < count; i++) {
			const a = at(i / count);
			const b = at((i + 1) / count);
			add((a.x + b.x) / 2, (a.y + b.y) / 2, Math.atan2(b.y - a.y, b.x - a.x), 8, 3.6, RED);
		}
		knot(end.x, end.y, MUSTARD);
	}
	knot(home.x, home.y, RED);
	return stitches;
}

export function sewMotif({ motif, word = "" }: Pick<Exhibit, "motif" | "word">): Stitch[] {
	if (motif === "world") return worldMotif();
	const canvas = document.createElement("canvas");
	canvas.width = MOTIF_SIZE;
	canvas.height = MOTIF_SIZE;
	const ctx = canvas.getContext("2d", { willReadFrequently: true });
	if (!ctx) return [];
	DRAW[motif](ctx, word);
	const bitmap = ctx.getImageData(0, 0, MOTIF_SIZE, MOTIF_SIZE);
	const lean = LEANING[motif] ?? 0.75;
	const inside = (x: number, y: number) =>
		bitmap.data[(Math.floor(y) * MOTIF_SIZE + Math.floor(x)) * 4 + 3]! > 200;
	const plan = { reach: 2.7, blur: 2, grain: () => lean, inside };
	const fine = motif === "name" ? 4.6 : 6.2;
	const under = stitchBitmap(bitmap, { ...plan, seed: 5, spacing: () => fine * 1.7, cover: 1.7 });
	const over = stitchBitmap(bitmap, { ...plan, seed: 23, spacing: () => fine, cover: 1.3 });
	const stitches = [
		...under.map((stitch) => ({
			...stitch,
			length: stitch.length * 0.7,
			r: stitch.r * 0.8,
			g: stitch.g * 0.8,
			b: stitch.b * 0.82,
		})),
		...over,
	];
	const drop = MOTIF_SIZE - 14 - Math.max(...stitches.map((stitch) => stitch.y));
	return stitches.map((stitch) => ({ ...stitch, y: stitch.y + drop }));
}
