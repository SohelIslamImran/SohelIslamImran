export function tabStep(key: string, index: number, count: number, columns: number): number | null {
	const rows = columns > 1 ? Math.ceil(count / columns) : 0;
	switch (key) {
		case "ArrowDown":
			return Math.min(count - 1, index + 1);
		case "ArrowUp":
			return Math.max(0, index - 1);
		case "ArrowRight":
			if (!rows) return (index + 1) % count;
			return index + rows < count ? index + rows : index;
		case "ArrowLeft":
			if (!rows) return (index - 1 + count) % count;
			return index - rows >= 0 ? index - rows : index;
		case "Home":
			return 0;
		case "End":
			return count - 1;
		default:
			return null;
	}
}
