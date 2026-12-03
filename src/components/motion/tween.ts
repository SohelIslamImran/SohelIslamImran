/**
 * Evaluates the CSS `cubic-bezier(x1, y1, x2, y2)` timing function at `x`:
 * Newton steps solve the curve's x(t) = x, with bisection as the fallback.
 */
export function cubicBezier(x1: number, y1: number, x2: number, y2: number) {
	const curve = (a: number, b: number, t: number) =>
		((1 - 3 * b + 3 * a) * t + (3 * b - 6 * a)) * t * t + 3 * a * t;
	const slope = (a: number, b: number, t: number) =>
		3 * (1 - 3 * b + 3 * a) * t * t + 2 * (3 * b - 6 * a) * t + 3 * a;
	return (x: number) => {
		if (x <= 0) return 0;
		if (x >= 1) return 1;
		let t = x;
		for (let step = 0; step < 8; step++) {
			const error = curve(x1, x2, t) - x;
			if (Math.abs(error) < 1e-6) return curve(y1, y2, t);
			const derivative = slope(x1, x2, t);
			if (Math.abs(derivative) < 1e-6) break;
			t -= error / derivative;
		}
		let low = 0;
		let high = 1;
		t = x;
		while (high - low > 1e-6) {
			if (curve(x1, x2, t) < x) low = t;
			else high = t;
			t = (low + high) / 2;
		}
		return curve(y1, y2, t);
	};
}

const easeOut = cubicBezier(0.22, 1, 0.36, 1);

/** Tweens from 0 to `to` on an ease-out curve over `duration` seconds; returns a stop function. */
export function tween(
	to: number,
	duration: number,
	onUpdate: (value: number) => void,
	onComplete: () => void,
) {
	let frame = 0;
	let start: number | undefined;
	const tick = (time: number) => {
		start ??= time;
		const progress = Math.min(1, (time - start) / (duration * 1000));
		onUpdate(to * easeOut(progress));
		if (progress < 1) frame = requestAnimationFrame(tick);
		else onComplete();
	};
	frame = requestAnimationFrame(tick);
	return () => cancelAnimationFrame(frame);
}
