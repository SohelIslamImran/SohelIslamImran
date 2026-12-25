export interface Bitmap {
	width: number;
	height: number;
	data: Uint8ClampedArray;
}

export interface Stitch {
	x: number;
	y: number;
	angle: number;
	length: number;
	width: number;
	r: number;
	g: number;
	b: number;
}

export interface StitchPlan {
	spacing: (x: number, y: number) => number;
	inside: (x: number, y: number) => boolean;
	grain?: (x: number, y: number) => number;
	threads?: number;
	seed?: number;
	reach?: number;
	cover?: number;
	blur?: number;
}

export function seeded(seed: number): () => number {
	let state = seed >>> 0 || 1;
	return () => {
		state = (state + 0x6d2b79f5) >>> 0;
		let t = state;
		t = Math.imul(t ^ (t >>> 15), t | 1);
		t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
}

function boxBlur(source: Float32Array, width: number, height: number, radius: number) {
	if (radius < 1) return source;
	const across = new Float32Array(source.length);
	const out = new Float32Array(source.length);
	const span = radius * 2 + 1;
	for (let y = 0; y < height; y++) {
		const row = y * width;
		let sum = 0;
		for (let k = -radius; k <= radius; k++) sum += source[row + clampIndex(k, width)]!;
		for (let x = 0; x < width; x++) {
			across[row + x] = sum / span;
			sum +=
				source[row + clampIndex(x + radius + 1, width)]! -
				source[row + clampIndex(x - radius, width)]!;
		}
	}
	for (let x = 0; x < width; x++) {
		let sum = 0;
		for (let k = -radius; k <= radius; k++) sum += across[clampIndex(k, height) * width + x]!;
		for (let y = 0; y < height; y++) {
			out[y * width + x] = sum / span;
			sum +=
				across[clampIndex(y + radius + 1, height) * width + x]! -
				across[clampIndex(y - radius, height) * width + x]!;
		}
	}
	return out;
}

const clampIndex = (value: number, size: number) => Math.min(size - 1, Math.max(0, value));

export interface FlowField {
	angle: Float32Array;
	strength: Float32Array;
}

export function flowField(bitmap: Bitmap, blur = 5): FlowField {
	const { width, height, data } = bitmap;
	const size = width * height;
	const raw = new Float32Array(size);
	for (let i = 0; i < size; i++) {
		raw[i] = data[i * 4]! * 0.3 + data[i * 4 + 1]! * 0.59 + data[i * 4 + 2]! * 0.11;
	}
	const light = boxBlur(raw, width, height, 1);
	const xx = new Float32Array(size);
	const yy = new Float32Array(size);
	const xy = new Float32Array(size);
	for (let y = 1; y < height - 1; y++) {
		for (let x = 1; x < width - 1; x++) {
			const i = y * width + x;
			const gx = light[i + 1]! - light[i - 1]!;
			const gy = light[i + width]! - light[i - width]!;
			xx[i] = gx * gx;
			yy[i] = gy * gy;
			xy[i] = gx * gy;
		}
	}
	const a = boxBlur(boxBlur(xx, width, height, blur), width, height, blur);
	const b = boxBlur(boxBlur(yy, width, height, blur), width, height, blur);
	const c = boxBlur(boxBlur(xy, width, height, blur), width, height, blur);
	const angle = new Float32Array(size);
	const strength = new Float32Array(size);
	for (let i = 0; i < size; i++) {
		const difference = a[i]! - b[i]!;
		const cross = 2 * c[i]!;
		const energy = a[i]! + b[i]!;
		const coherence = Math.hypot(difference, cross) / (energy + 1e-3);
		angle[i] = 0.5 * Math.atan2(cross, difference) + Math.PI / 2;
		strength[i] = coherence * Math.min(1, energy / 40);
	}
	return { angle, strength };
}

export function blendAngle(a: number, b: number, amount: number): number {
	const x = Math.cos(2 * a) * (1 - amount) + Math.cos(2 * b) * amount;
	const y = Math.sin(2 * a) * (1 - amount) + Math.sin(2 * b) * amount;
	return 0.5 * Math.atan2(y, x);
}

export function windThreads(colours: Float32Array, count: number, random: () => number) {
	const total = colours.length / 3;
	const size = Math.min(count, total);
	const spools = new Float32Array(size * 3);
	for (let k = 0; k < size; k++) {
		const from = Math.min(total - 1, Math.floor(((k + random()) / size) * total));
		spools.set(colours.subarray(from * 3, from * 3 + 3), k * 3);
	}
	const step = Math.max(1, Math.floor(total / 6000));
	const sums = new Float64Array(size * 4);
	for (let round = 0; round < 7; round++) {
		sums.fill(0);
		for (let i = 0; i < total; i += step) {
			const k = nearestThread(spools, colours, i);
			sums[k * 4]! += colours[i * 3]!;
			sums[k * 4 + 1]! += colours[i * 3 + 1]!;
			sums[k * 4 + 2]! += colours[i * 3 + 2]!;
			sums[k * 4 + 3]! += 1;
		}
		for (let k = 0; k < size; k++) {
			const n = sums[k * 4 + 3]!;
			if (!n) continue;
			for (let c = 0; c < 3; c++) spools[k * 3 + c] = sums[k * 4 + c]! / n;
		}
	}
	return spools;
}

function nearestThread(spools: Float32Array, colours: Float32Array, index: number): number {
	let best = 0;
	let least = Infinity;
	for (let k = 0; k < spools.length / 3; k++) {
		const r = spools[k * 3]! - colours[index * 3]!;
		const g = spools[k * 3 + 1]! - colours[index * 3 + 1]!;
		const b = spools[k * 3 + 2]! - colours[index * 3 + 2]!;
		const warmth = r - b;
		const distance = r * r * 0.9 + g * g * 1.4 + b * b * 0.7 + warmth * warmth * 2.4;
		if (distance < least) {
			least = distance;
			best = k;
		}
	}
	return best;
}

function scatter(width: number, height: number, plan: StitchPlan, random: () => number): number[] {
	const cell = 2;
	const columns = Math.ceil(width / cell);
	const rows = Math.ceil(height / cell);
	const taken = new Uint8Array(columns * rows);
	const cells = Array.from({ length: columns * rows }, (_, i) => i);
	for (let i = cells.length - 1; i > 0; i--) {
		const j = Math.floor(random() * (i + 1));
		const swap = cells[i]!;
		cells[i] = cells[j]!;
		cells[j] = swap;
	}
	const points: number[] = [];
	for (const at of cells) {
		if (taken[at]) continue;
		const column = at % columns;
		const row = Math.floor(at / columns);
		const x = (column + random()) * cell;
		const y = (row + random()) * cell;
		if (x >= width || y >= height || !plan.inside(x, y)) continue;
		points.push(x, y);
		const radius = plan.spacing(x, y);
		const reach = Math.ceil(radius / cell);
		for (let dy = -reach; dy <= reach; dy++) {
			const r = row + dy;
			if (r < 0 || r >= rows) continue;
			for (let dx = -reach; dx <= reach; dx++) {
				const c = column + dx;
				if (c < 0 || c >= columns) continue;
				if ((dx * dx + dy * dy) * cell * cell <= radius * radius) taken[r * columns + c] = 1;
			}
		}
	}
	return points;
}

export function stitchBitmap(bitmap: Bitmap, plan: StitchPlan): Stitch[] {
	const { width, height, data } = bitmap;
	const random = seeded(plan.seed ?? 7);
	const flow = flowField(bitmap, plan.blur);
	const points = scatter(width, height, plan, random);
	const count = points.length / 2;
	const colours = new Float32Array(count * 3);
	for (let i = 0; i < count; i++) {
		const at = (Math.floor(points[i * 2 + 1]!) * width + Math.floor(points[i * 2]!)) * 4;
		for (let c = 0; c < 3; c++) colours[i * 3 + c] = data[at + c]!;
	}
	const spools = plan.threads ? windThreads(colours, plan.threads, random) : undefined;
	const stitches: Stitch[] = [];
	for (let i = 0; i < count; i++) {
		const x = points[i * 2]!;
		const y = points[i * 2 + 1]!;
		const at = Math.floor(y) * width + Math.floor(x);
		const grain = plan.grain?.(x, y) ?? Math.PI / 2;
		const pull = Math.min(1, flow.strength[at]! * 1.5);
		const spacing = plan.spacing(x, y);
		const from = spools ? nearestThread(spools, colours, i) * 3 : i * 3;
		const wound = spools ?? colours;
		const tint = 1 + (random() - 0.5) * 0.09;
		stitches.push({
			x,
			y,
			angle: blendAngle(grain, flow.angle[at]!, pull) + (random() - 0.5) * 0.22,
			length: spacing * (plan.reach ?? 3) * (0.8 + random() * 0.45),
			width: spacing * (plan.cover ?? 1.05),
			r: Math.min(255, wound[from]! * tint),
			g: Math.min(255, wound[from + 1]! * tint),
			b: Math.min(255, wound[from + 2]! * tint),
		});
	}
	return stitches;
}
