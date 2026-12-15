export function moonPath(lit: number, radius: number) {
	const share = Math.min(1, Math.max(0, lit));
	const bulge = Math.abs(2 * share - 1) * radius;
	return `M0 ${-radius}A${radius} ${radius} 0 0 0 0 ${radius}A${bulge} ${radius} 0 0 ${share > 0.5 ? 0 : 1} 0 ${-radius}Z`;
}

export function orbitPoint(day: number, days: number, radius: number) {
	const angle = (day / days) * 2 * Math.PI - Math.PI / 2;
	return { x: Math.cos(angle) * radius, y: Math.sin(angle) * radius };
}
