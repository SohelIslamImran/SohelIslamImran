/**
 * Wisp's colours come from the site's accent, so it belongs to whatever theme
 * and accent the visitor picked. Each mood is a pair of hues placed around the
 * accent hue (with a few warm exceptions such as pride's gold and shyness's
 * blush), so moods stay readable while every accent gets its own Wisp.
 */

export type Rgb = [number, number, number];

export type PaletteKey =
	| "rest"
	| "listening"
	| "hearing"
	| "thinking"
	| "speaking"
	| "happy"
	| "laugh"
	| "curious"
	| "surprised"
	| "proud"
	| "shy"
	| "sleepy"
	| "sad";

export interface Palette {
	a: Rgb;
	b: Rgb;
}

/** [hue offset from accent | absolute hue as a string, saturation, lightness] */
type Stop = [number | `${number}`, number, number];

const MOODS: Record<PaletteKey, [Stop, Stop]> = {
	// At rest (most of the time) a close, analogous pair: 40° keeps every accent
	// in its own family (55° turned tangerine chartreuse and mint teal-blue).
	rest: [
		[0, 0.85, 0.62],
		[40, 0.78, 0.66],
	],
	listening: [
		[-25, 0.9, 0.62],
		[15, 0.85, 0.6],
	],
	hearing: [
		[-45, 0.9, 0.6],
		[0, 0.9, 0.62],
	],
	thinking: [
		[40, 0.8, 0.6],
		[95, 0.75, 0.62],
	],
	speaking: [
		[20, 0.88, 0.66],
		[55, 0.85, 0.7],
	],
	happy: [
		[35, 0.9, 0.7],
		["45", 0.95, 0.7],
	],
	laugh: [
		[60, 0.95, 0.72],
		["48", 0.95, 0.7],
	],
	curious: [
		[-60, 0.8, 0.62],
		[30, 0.75, 0.66],
	],
	surprised: [
		["50", 0.95, 0.66],
		[50, 0.9, 0.66],
	],
	proud: [
		[0, 0.9, 0.62],
		["42", 0.95, 0.62],
	],
	shy: [
		["340", 0.85, 0.76],
		[40, 0.7, 0.74],
	],
	sleepy: [
		[20, 0.3, 0.45],
		[40, 0.25, 0.35],
	],
	sad: [
		[-10, 0.35, 0.55],
		["220", 0.3, 0.6],
	],
};

export function hexToRgb(hex: string): Rgb {
	const value = hex.replace("#", "");
	const full =
		value.length === 3
			? value
					.split("")
					.map((c) => c + c)
					.join("")
			: value.slice(0, 6);
	const n = Number.parseInt(full, 16);
	return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}

/** Hue of an RGB colour in degrees (0 for greys). */
export function hueOf([r, g, b]: Rgb): number {
	const max = Math.max(r, g, b);
	const min = Math.min(r, g, b);
	const d = max - min;
	if (d < 1e-6) return 0;
	let h: number;
	if (max === r) h = ((g - b) / d) % 6;
	else if (max === g) h = (b - r) / d + 2;
	else h = (r - g) / d + 4;
	return (h * 60 + 360) % 360;
}

export function hslToRgb(h: number, s: number, l: number): Rgb {
	const hue = ((h % 360) + 360) % 360;
	const c = (1 - Math.abs(2 * l - 1)) * s;
	const x = c * (1 - Math.abs(((hue / 60) % 2) - 1));
	const m = l - c / 2;
	const [r, g, b] =
		hue < 60
			? [c, x, 0]
			: hue < 120
				? [x, c, 0]
				: hue < 180
					? [0, c, x]
					: hue < 240
						? [0, x, c]
						: hue < 300
							? [x, 0, c]
							: [c, 0, x];
	return [r + m, g + m, b + m];
}

function stopColor(accentHue: number, [hue, s, l]: Stop): Rgb {
	const h = typeof hue === "string" ? Number(hue) : accentHue + hue;
	return hslToRgb(h, s, l);
}

/** All mood palettes for one accent colour. */
export function palettesFor(accent: Rgb): Record<PaletteKey, Palette> {
	const hue = hueOf(accent);
	const out = {} as Record<PaletteKey, Palette>;
	for (const key of Object.keys(MOODS) as PaletteKey[]) {
		const [a, b] = MOODS[key];
		out[key] = { a: stopColor(hue, a), b: stopColor(hue, b) };
	}
	return out;
}
