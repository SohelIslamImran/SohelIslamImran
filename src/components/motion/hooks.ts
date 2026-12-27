import { useEffect, useEffectEvent, useSyncExternalStore, type RefObject } from "react";

const noopSubscribe = () => () => {};

export function useHydrated(): boolean {
	return useSyncExternalStore(
		noopSubscribe,
		() => true,
		() => false,
	);
}

export function useMediaQuery(query: string, serverValue = false): boolean {
	return useSyncExternalStore(
		(onChange) => {
			const list = window.matchMedia(query);
			list.addEventListener("change", onChange);
			return () => list.removeEventListener("change", onChange);
		},
		() => window.matchMedia(query).matches,
		() => serverValue,
	);
}

export function usePrefersReducedMotion(): boolean {
	return useMediaQuery("(prefers-reduced-motion: reduce)");
}

export function usePointerFine(): boolean {
	return useMediaQuery("(hover: hover) and (pointer: fine)");
}

export function prefersReducedMotion(): boolean {
	return (
		typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches
	);
}

export function isInViewport(element: Element, bottomInset = 0): boolean {
	const rect = element.getBoundingClientRect();
	const height = window.innerHeight || document.documentElement.clientHeight;
	return rect.top < height - bottomInset && rect.bottom > 0;
}

export function useOffscreenPause(ref: RefObject<HTMLElement | null>, enabled = true, share = 0) {
	useEffect(() => {
		const element = ref.current;
		if (!element || !enabled || typeof IntersectionObserver === "undefined") return;
		let visible = false;
		const apply = () => {
			if (visible && document.visibilityState === "visible") element.removeAttribute("data-paused");
			else element.setAttribute("data-paused", "");
		};
		const observer = new IntersectionObserver(
			([entry]) => {
				visible = entry ? entry.isIntersecting && entry.intersectionRatio >= share - 0.01 : true;
				apply();
			},
			share > 0 ? { threshold: [0, share, 1] } : { rootMargin: "-12% 0px" },
		);
		apply();
		observer.observe(element);
		document.addEventListener("visibilitychange", apply);
		return () => {
			observer.disconnect();
			document.removeEventListener("visibilitychange", apply);
			element.removeAttribute("data-paused");
		};
	}, [ref, enabled, share]);
}

export function useEnterViewportOnce(
	ref: RefObject<Element | null>,
	onEnter: (wasVisibleOnMount: boolean) => void | (() => void),
	options: { rootMargin?: string; threshold?: number } = {},
) {
	const { rootMargin = "0px 0px -8% 0px", threshold = 0.01 } = options;
	const enter = useEffectEvent(onEnter);
	useEffect(() => {
		const element = ref.current;
		if (!element) return;
		if (typeof IntersectionObserver === "undefined") {
			const cleanup = enter(true);
			return typeof cleanup === "function" ? cleanup : undefined;
		}
		let cleanup: void | (() => void);
		const visibleOnMount = isInViewport(element);
		if (visibleOnMount) {
			cleanup = enter(true);
			return typeof cleanup === "function" ? cleanup : undefined;
		}
		const observer = new IntersectionObserver(
			([entry]) => {
				if (!entry?.isIntersecting) return;
				observer.disconnect();
				cleanup = enter(false);
			},
			{ rootMargin, threshold },
		);
		observer.observe(element);
		return () => {
			observer.disconnect();
			if (typeof cleanup === "function") cleanup();
		};
	}, [ref, rootMargin, threshold]);
}

export function useStuckAttribute(ref: RefObject<HTMLElement | null>) {
	useEffect(() => {
		const element = ref.current;
		if (!element) return;
		let frame = 0;
		const update = () => {
			frame = 0;
			const style = getComputedStyle(element);
			const top = Number.parseFloat(style.top);
			const stuck =
				style.position === "sticky" &&
				Number.isFinite(top) &&
				Math.abs(element.getBoundingClientRect().top - top) < 1 &&
				window.scrollY > 0;
			element.toggleAttribute("data-stuck", stuck);
		};
		const schedule = () => {
			if (!frame) frame = window.requestAnimationFrame(update);
		};
		update();
		window.addEventListener("scroll", schedule, { passive: true });
		window.addEventListener("resize", schedule);
		return () => {
			window.cancelAnimationFrame(frame);
			window.removeEventListener("scroll", schedule);
			window.removeEventListener("resize", schedule);
		};
	}, [ref]);
}
