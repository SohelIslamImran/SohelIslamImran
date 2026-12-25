export interface Framing {
	x: number;
	y: number;
	scale: number;
}

export interface Arrangement {
	portrait: Framing;
	centre: number;
	card: { x: number; y: number; width: number };
	narrow: boolean;
}

export function arrange(width: number, height: number, showing: boolean): Arrangement {
	const narrow = width < 860 || width < height * 0.95;
	if (narrow) {
		const scale = Math.min(height * (showing ? 1.3 : 1.75), width * 3.5);
		return {
			portrait: { x: width / 2, y: height * (showing ? 0.52 : 0.4), scale },
			centre: width / 2,
			card: { x: width / 2, y: 74, width: Math.min(width - 32, 440) },
			narrow,
		};
	}
	const scale = Math.min(height * 2.1, width * 1.5) * (showing ? 0.96 : 1);
	const centre = showing ? width * 0.33 : width / 2;
	return {
		portrait: { x: centre, y: height * 0.43, scale },
		centre,
		card: { x: width * 0.735, y: height * 0.2, width: Math.min(width * 0.36, 460) },
		narrow,
	};
}
