/** Give repeated values distinct keys without tying unrelated rows to their positions. */
export function withListKeys<T>(items: readonly T[], identify: (item: T) => string) {
	const occurrences = new Map<string, number>();
	return items.map((item) => {
		const id = identify(item);
		const occurrence = occurrences.get(id) ?? 0;
		occurrences.set(id, occurrence + 1);
		return { item, key: JSON.stringify([id, occurrence]) };
	});
}
