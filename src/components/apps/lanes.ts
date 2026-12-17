export type Lane = { id: number; start: number; head: number; end: number; speed: number };

const smallest = 0.012;

export function openLanes(count: number, seconds: number): Lane[] {
	const weights = Array.from({ length: count }, (_, i) => 0.45 + ((i * 7 + 3) % 11) / 11);
	const total = weights.reduce((sum, weight) => sum + weight, 0);
	return weights.map((weight, i) => ({
		id: i,
		start: i / count,
		head: i / count,
		end: (i + 1) / count,
		speed: weight / total / seconds,
	}));
}

const remaining = (lane: Lane) => lane.end - lane.head;
export const active = (lane: Lane) => remaining(lane) > 1e-9;

export function advance(lanes: readonly Lane[], seconds: number): Lane[] {
	const next = lanes.map((lane) => ({
		...lane,
		head: Math.min(lane.end, lane.head + lane.speed * seconds),
	}));
	let id = Math.max(...next.map((lane) => lane.id)) + 1;
	for (const done of next.filter((lane) => lane.speed > 0 && !active(lane))) {
		const slowest = next
			.filter((lane) => active(lane) && remaining(lane) > smallest)
			.sort((a, b) => remaining(b) / b.speed - remaining(a) / a.speed)[0];
		const speed = done.speed;
		done.speed = 0;
		if (!slowest) continue;
		const middle = slowest.head + remaining(slowest) / 2;
		next.push({ id: id++, start: middle, head: middle, end: slowest.end, speed });
		slowest.end = middle;
	}
	return next;
}

export const progress = (lanes: readonly Lane[]) =>
	lanes.reduce((sum, lane) => sum + lane.head - lane.start, 0);

export const throughput = (lanes: readonly Lane[]) =>
	lanes.filter(active).reduce((sum, lane) => sum + lane.speed, 0);
