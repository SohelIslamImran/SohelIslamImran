import { insertItem } from "../draft/paths";
import { MAX_COLLECTION_ITEMS } from "../../../lib/validation";

export interface PendingRemoval<T> {
	id: number;
	row: T;
	label: string;
	context: readonly T[];
	slot: number;
}

export interface RemovalRules<T> {
	max: number;
	same: (a: T, b: T) => boolean;
	match: (a: T, b: T) => boolean;
}

export interface KeyedRow<T> {
	key: number;
	value: T;
	allowDuplicate?: boolean;
}

export function keyRows<T>(values: readonly T[], keys: readonly number[]): KeyedRow<T>[] {
	return values.map((value, index) => ({ value, key: keys[index]! }));
}

export const sameRowKey = <T>(a: KeyedRow<T>, b: KeyedRow<T>) => a.key === b.key;

export function sameRow(a: unknown, b: unknown): boolean {
	return Object.is(a, b) || sameRowId(a, b);
}

const DEFAULT_RULES: RemovalRules<unknown> = {
	max: MAX_COLLECTION_ITEMS,
	same: sameRow,
	match: sameRow,
};

export function removalRules<T>(rules: Partial<RemovalRules<T>> = {}): RemovalRules<T> {
	return { ...(DEFAULT_RULES as RemovalRules<T>), ...rules };
}

function locate<T>(rows: readonly T[], item: T, near: number, match: RemovalRules<T>["match"]) {
	let found = -1;
	rows.forEach((row, index) => {
		if (match(row, item) && (found < 0 || Math.abs(index - near) < Math.abs(found - near)))
			found = index;
	});
	return found;
}

export function restoreIndex<T>(
	rows: readonly T[],
	removal: Pick<PendingRemoval<T>, "context" | "slot">,
	match: RemovalRules<T>["match"],
): number {
	const { context, slot } = removal;
	for (let index = slot - 1; index >= 0; index--) {
		const found = locate(rows, context[index]!, index, match);
		if (found >= 0) return found + 1;
	}
	for (let index = slot + 1; index < context.length; index++) {
		const found = locate(rows, context[index]!, index, match);
		if (found >= 0) return found;
	}
	return rows.length;
}

export function createRemoval<T>(
	before: readonly T[],
	index: number,
	label: string,
	pending: readonly PendingRemoval<T>[],
	match: RemovalRules<T>["match"],
	id: number,
): PendingRemoval<T> {
	const context = before.slice();
	let slot = index;
	for (const earlier of pending) {
		if (locate(context, earlier.row, earlier.slot, match) >= 0) continue;
		const at = restoreIndex(context, earlier, match);
		context.splice(at, 0, earlier.row);
		if (at <= slot) slot++;
	}
	return { id, row: before[index]!, label, context, slot };
}

export function restoreRemoval<T>(
	rows: readonly T[],
	removal: PendingRemoval<T>,
	rules: RemovalRules<T>,
): { rows: T[]; index: number } | null {
	if (rows.length >= rules.max || rows.some((row) => rules.same(row, removal.row))) return null;
	const index = restoreIndex(rows, removal, rules.match);
	return { rows: insertItem(rows, index, removal.row), index };
}

export function restoreAll<T>(
	rows: readonly T[],
	removals: readonly PendingRemoval<T>[],
	rules: RemovalRules<T>,
): T[] | null {
	let current = rows.slice();
	for (const removal of removals.slice().reverse()) {
		const restored = restoreRemoval(current, removal, rules);
		if (!restored) return null;
		current = restored.rows;
	}
	return current;
}

export function replacedDraft(
	previous: { draft: unknown },
	next: { draft: unknown; saved: unknown },
): boolean {
	return next.draft !== previous.draft && next.draft === next.saved;
}

function sameRowId(a: unknown, b: unknown): boolean {
	const id = rowId(a);
	return id !== undefined && rowId(b) === id;
}

export const sameTag = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();
export const sameValue = (a: unknown, b: unknown) => a === b;
export const neverSame = () => false;

export function reorderOffset(event: {
	target: EventTarget | null;
	currentTarget: Element;
	defaultPrevented: boolean;
	altKey: boolean;
	key: string;
}): -1 | 1 | undefined {
	const { target, currentTarget, defaultPrevented, altKey, key } = event;
	if (defaultPrevented || !altKey || (key !== "ArrowUp" && key !== "ArrowDown")) return;
	if (!(target instanceof Element) || target.closest("input, textarea, select, [contenteditable]"))
		return;
	const control = target.closest("[data-row-handle], [data-row-reorder]");
	if (control?.closest(".cms-sortable-row") !== currentTarget) return;
	return key === "ArrowUp" ? -1 : 1;
}

export function rowId(row: unknown): string | undefined {
	if (row && typeof row === "object" && "id" in row && typeof row.id === "string") return row.id;
	return undefined;
}

export function newRowId(): string {
	return crypto.randomUUID();
}

export function duplicateRow<T extends object>(row: T): T {
	return rowId(row) ? { ...structuredClone(row), id: newRowId() } : structuredClone(row);
}

export function moveAnnouncement(
	label: string,
	from: number,
	to: number,
	total: number,
): string | null {
	if (from === to || from < 0 || to < 0 || from >= total || to >= total) return null;
	const name = label.trim() || `Item ${to + 1}`;
	return `Moved ${name} to position ${to + 1} of ${total}.`;
}
