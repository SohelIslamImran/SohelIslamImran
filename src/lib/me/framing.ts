export interface Framing {
	x: number;
	y: number;
	scale: number;
}

export interface Arrangement {
	portrait: Framing;
	centre: number;
	motif: { x: number; y: number; size: number };
	card: { x: number; y: number; width: number };
	narrow: boolean;
}

const PORTRAIT_CENTRE = 412;

export function arrange(width: number, height: number, showing: boolean, hem = 104): Arrangement {
	const narrow = width < 860 || width < height * 0.95;
	if (narrow) {
		const base = height - hem + 14;
		const scale = showing
			? Math.min((height * 0.47) / 800, (width * 1.05) / 800)
			: Math.min((height * 0.8) / 800, (width * 0.88) / 390);
		const size = Math.min(width * 0.52, height * 0.18);
		const top = 58;
		return {
			portrait: { x: width / 2 - PORTRAIT_CENTRE * scale, y: base - 800 * scale, scale },
			centre: width / 2,
			motif: { x: width / 2, y: top + size / 2, size },
			card: { x: width / 2, y: top + size + 6, width: Math.min(width - 32, 440) },
			narrow,
		};
	}
	const scale = Math.min((height * 0.94) / 800, (width * 0.6) / 880) * (showing ? 0.94 : 1);
	const centre = showing ? width * 0.33 : width / 2;
	const size = Math.min(height * 0.46, width * 0.32);
	const motifX = width * 0.735;
	const motifY = height * 0.09 + size / 2;
	return {
		portrait: { x: centre - PORTRAIT_CENTRE * scale, y: height - 800 * scale, scale },
		centre,
		motif: { x: motifX, y: motifY, size },
		card: { x: motifX, y: motifY + size / 2 + 14, width: Math.min(width * 0.36, 440) },
		narrow,
	};
}
