import { useRef, type PointerEvent as ReactPointerEvent, type RefObject } from "react";

const SHEET_EASE = "cubic-bezier(0.32, 0.72, 0, 1)";
const SNAP_BACK_MS = 280;
const SLOP_PX = 6;
const DISMISS_FRACTION = 0.4;
const DISMISS_VELOCITY = 0.5;

function rubberband(overshoot: number, size = 80, constant = 0.55): number {
	return (overshoot * size * constant) / (size + constant * Math.abs(overshoot));
}

function currentTranslateY(element: HTMLElement): number {
	const value = getComputedStyle(element).translate;
	if (!value || value === "none") return 0;
	const [, y = "0px"] = value.split(" ");
	return Number.parseFloat(y) || 0;
}

export function useSheetDrag({
	sheetRef,
	backdropRef,
	onDismiss,
}: {
	sheetRef: RefObject<HTMLElement | null>;
	backdropRef: RefObject<HTMLElement | null>;
	onDismiss: () => void;
}) {
	const drag = useRef<{
		id: number;
		startY: number;
		base: number;
		active: boolean;
		samples: { t: number; y: number }[];
	} | null>(null);

	const place = (offset: number) => {
		const sheet = sheetRef.current;
		if (!sheet) return;
		const y = offset < 0 ? rubberband(offset) : offset;
		sheet.style.translate = `0 ${y}px`;
		const backdrop = backdropRef.current;
		if (backdrop) {
			const progress = Math.min(1, Math.max(0, y / sheet.offsetHeight));
			backdrop.style.opacity = String(1 - progress);
		}
	};

	const onPointerDown = (event: ReactPointerEvent<HTMLElement>) => {
		if (event.button !== 0 || !window.matchMedia("(max-width: 47.999rem)").matches) return;
		if ((event.target as Element).closest("input, button, a, [role=option]")) return;
		const sheet = sheetRef.current;
		if (!sheet) return;
		drag.current = {
			id: event.pointerId,
			startY: event.clientY,
			base: currentTranslateY(sheet),
			active: false,
			samples: [{ t: event.timeStamp, y: event.clientY }],
		};
	};

	const onPointerMove = (event: ReactPointerEvent<HTMLElement>) => {
		const current = drag.current;
		const sheet = sheetRef.current;
		if (!current || current.id !== event.pointerId || !sheet) return;
		const dy = event.clientY - current.startY;
		if (!current.active) {
			if (Math.abs(dy) < SLOP_PX) return;
			current.active = true;
			event.currentTarget.setPointerCapture(event.pointerId);
			sheet.style.transition = "none";
			if (backdropRef.current) backdropRef.current.style.transition = "none";
		}
		current.samples.push({ t: event.timeStamp, y: event.clientY });
		if (current.samples.length > 5) current.samples.shift();
		place(current.base + dy);
	};

	const onPointerEnd = (event: ReactPointerEvent<HTMLElement>) => {
		const current = drag.current;
		const sheet = sheetRef.current;
		if (!current || current.id !== event.pointerId) return;
		drag.current = null;
		if (!current.active || !sheet) return;
		const first = current.samples[0];
		const last = current.samples.at(-1);
		const velocity =
			first && last && last.t > first.t ? (last.y - first.y) / (last.t - first.t) : 0;
		const offset = current.base + event.clientY - current.startY;
		const backdrop = backdropRef.current;
		if (
			offset > sheet.offsetHeight * DISMISS_FRACTION ||
			(velocity > DISMISS_VELOCITY && offset > 0)
		) {
			if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
				sheet.style.transition = `translate ${SNAP_BACK_MS}ms ${SHEET_EASE}`;
				if (backdrop) backdrop.style.transition = `opacity ${SNAP_BACK_MS}ms ${SHEET_EASE}`;
				sheet.style.translate = "0 100%";
				if (backdrop) backdrop.style.opacity = "0";
			}
			onDismiss();
			return;
		}
		sheet.style.transition = `translate ${SNAP_BACK_MS}ms ${SHEET_EASE}`;
		if (backdrop) backdrop.style.transition = `opacity ${SNAP_BACK_MS}ms ${SHEET_EASE}`;
		sheet.style.translate = "0 0";
		if (backdrop) backdrop.style.opacity = "1";
		window.setTimeout(() => {
			sheet.style.removeProperty("transition");
			sheet.style.removeProperty("translate");
			backdrop?.style.removeProperty("transition");
			backdrop?.style.removeProperty("opacity");
		}, SNAP_BACK_MS);
	};

	return {
		onPointerDown,
		onPointerMove,
		onPointerUp: onPointerEnd,
		onPointerCancel: onPointerEnd,
	};
}
