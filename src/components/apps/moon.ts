export function moonPath(lit: number, radius: number) {
	const share = Math.min(1, Math.max(0, lit));
	const bulge = Math.abs(2 * share - 1) * radius;
	return `M0 ${-radius}A${radius} ${radius} 0 0 0 0 ${radius}A${bulge} ${radius} 0 0 ${share > 0.5 ? 0 : 1} 0 ${-radius}Z`;
}

export function orbitPoint(day: number, days: number, radius: number) {
	const angle = (day / days) * 2 * Math.PI - Math.PI / 2;
	return { x: Math.cos(angle) * radius, y: Math.sin(angle) * radius };
}

export function monthPhases(
	budget: number,
	days: number,
	bills: readonly { label: string; day: number; amount: number }[],
) {
	const due = new Map(bills.map((bill) => [bill.day, bill]));
	const daily = (budget - bills.reduce((sum, bill) => sum + bill.amount, 0)) / days;
	let left = budget;
	return Array.from({ length: days }, (_, index) => {
		const day = index + 1;
		const bill = due.get(day);
		left -= daily + (bill?.amount ?? 0);
		return { day, share: Math.max(0, left / budget), bill: bill?.label };
	});
}
