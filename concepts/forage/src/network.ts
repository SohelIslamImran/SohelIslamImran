import { netSize } from "./sim";

export type Site = { x: number; y: number; r: number };

export type Network = { connected: boolean[]; edges: [number, number][]; cells: number };

const N = netSize;
const steps = [1, -1, N, -N];

function discs(sites: Site[]) {
	const owner = new Int16Array(N * N).fill(-1);
	sites.forEach((s, i) => {
		const r = Math.max(1.5, s.r);
		for (let y = Math.floor(s.y - r); y <= Math.ceil(s.y + r); y++) {
			for (let x = Math.floor(s.x - r); x <= Math.ceil(s.x + r); x++) {
				if (x < 0 || y < 0 || x >= N || y >= N) continue;
				if ((x - s.x) ** 2 + (y - s.y) ** 2 <= r * r && owner[y * N + x] === -1) owner[y * N + x] = i;
			}
		}
	});
	return owner;
}

function open(pixels: Uint8Array, threshold: number, disc: Int16Array, cell: number) {
	return disc[cell]! >= 0 || pixels[cell * 4]! >= threshold;
}

function neighbours(cell: number) {
	const x = cell % N;
	return steps.filter((d) => {
		const n = cell + d;
		if (n < 0 || n >= N * N) return false;
		if (d === 1 && x === N - 1) return false;
		if (d === -1 && x === 0) return false;
		return true;
	});
}

export function analyse(pixels: Uint8Array, sites: Site[], origin: number, threshold: number): Network {
	const disc = discs(sites);
	const owner = new Int16Array(N * N).fill(-1);
	const queue = new Int32Array(N * N);
	let head = 0;
	let tail = 0;
	for (let c = 0; c < N * N; c++) {
		if (disc[c]! >= 0) {
			owner[c] = disc[c]!;
			queue[tail++] = c;
		}
	}
	const parent = sites.map((_, i) => i);
	const find = (i: number): number => (parent[i] === i ? i : (parent[i] = find(parent[i]!)));
	const seen = new Set<number>();
	const edges: [number, number][] = [];
	let cells = 0;
	while (head < tail) {
		const c = queue[head++]!;
		const a = owner[c]!;
		for (const d of neighbours(c)) {
			const n = c + d;
			if (!open(pixels, threshold, disc, n)) continue;
			const b = owner[n]!;
			if (b === -1) {
				owner[n] = a;
				queue[tail++] = n;
				cells++;
			} else if (b !== a) {
				const key = Math.min(a, b) * 64 + Math.max(a, b);
				if (!seen.has(key)) {
					seen.add(key);
					edges.push([Math.min(a, b), Math.max(a, b)]);
					parent[find(a)] = find(b);
				}
			}
		}
	}
	const root = find(origin);
	return { connected: sites.map((_, i) => find(i) === root), edges, cells };
}

export function route(pixels: Uint8Array, sites: Site[], from: number, to: number, threshold: number): Uint8Array | null {
	const disc = discs(sites);
	const prev = new Int32Array(N * N).fill(-2);
	const queue = new Int32Array(N * N);
	let head = 0;
	let tail = 0;
	for (let c = 0; c < N * N; c++) {
		if (disc[c] === from) {
			prev[c] = -1;
			queue[tail++] = c;
		}
	}
	let end = -1;
	while (head < tail && end < 0) {
		const c = queue[head++]!;
		for (const d of neighbours(c)) {
			const n = c + d;
			if (prev[n] !== -2 || !open(pixels, threshold, disc, n)) continue;
			prev[n] = c;
			if (disc[n] === to) {
				end = n;
				break;
			}
			queue[tail++] = n;
		}
	}
	if (end < 0) return null;
	const path: number[] = [];
	for (let c = end; c >= 0; c = prev[c]!) path.push(c);
	path.reverse();
	const out = new Uint8Array(N * N * 2);
	path.forEach((c, i) => {
		const along = Math.round((i / Math.max(1, path.length - 1)) * 255);
		for (let dy = -1; dy <= 1; dy++) {
			for (let dx = -1; dx <= 1; dx++) {
				const x = (c % N) + dx;
				const y = Math.floor(c / N) + dy;
				if (x < 0 || y < 0 || x >= N || y >= N) continue;
				const k = (y * N + x) * 2;
				const strength = dx === 0 && dy === 0 ? 255 : 150;
				if (strength >= out[k]!) {
					out[k] = strength;
					out[k + 1] = along;
				}
			}
		}
	});
	return out;
}
