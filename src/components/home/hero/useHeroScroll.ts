import { useEffect, type RefObject } from "react";

export function useHeroScroll(ref: RefObject<HTMLElement | null>) {
	useEffect(() => {
		const element = ref.current;
		if (!element) return;
		let frame = 0;
		let listening = false;
		const controller = new AbortController();
		let lastValue = -1;

		const update = () => {
			frame = 0;
			const rect = element.getBoundingClientRect();
			const progress = Math.min(1, Math.max(0, -rect.top / Math.max(1, rect.height * 0.85)));
			const rounded = Math.round(progress * 1000) / 1000;
			if (rounded === lastValue) return;
			lastValue = rounded;
			element.style.setProperty("--hero-p", String(rounded));
		};
		const onScroll = () => {
			if (!frame && !controller.signal.aborted) frame = requestAnimationFrame(update);
		};
		const listen = (on: boolean) => {
			if (on === listening || controller.signal.aborted) return;
			listening = on;
			if (on)
				window.addEventListener("scroll", onScroll, { passive: true, signal: controller.signal });
			else window.removeEventListener("scroll", onScroll);
		};

		const observer =
			typeof IntersectionObserver === "undefined"
				? null
				: new IntersectionObserver(
						([entry]) => {
							listen(entry?.isIntersecting ?? false);
							onScroll();
						},
						{ rootMargin: "120px" },
					);
		if (observer) observer.observe(element);
		else listen(true);
		update();

		return () => {
			observer?.disconnect();
			controller.abort();
			if (frame) cancelAnimationFrame(frame);
		};
	}, [ref]);
}
