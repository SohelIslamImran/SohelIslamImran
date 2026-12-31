import { useCallback, useEffect, useRef, useState } from "react";
import { useMotionValue } from "motion/react";
import { readingProgress, type ReadingProgress } from "./reading-progress";

const JUMP_MS = 2000;

function hashId() {
	const hash = window.location.hash.slice(1);
	try {
		return decodeURIComponent(hash);
	} catch {
		return hash;
	}
}

export function useStoryProgress(chapterIds: string[]) {
	const firstId = chapterIds[0] ?? "";
	const [activeId, setActiveId] = useState(firstId);
	const headingTo = useRef<{ id: string; until: number } | null>(null);
	const goTo = useCallback((id: string) => {
		headingTo.current = { id, until: performance.now() + JUMP_MS };
		setActiveId(id);
	}, []);
	const select = setActiveId;
	const progress = useMotionValue<ReadingProgress>({ index: 0, fraction: 0 });

	useEffect(() => {
		if (chapterIds.length === 0) return;
		const elements = Array.from(
			new Set(
				chapterIds
					.map((id) => document.getElementById(id))
					.filter((element): element is HTMLElement => element !== null),
			),
		);
		if (elements.length === 0) return;

		let frame: number | null = null;
		let observer: IntersectionObserver | undefined;
		const update = () => {
			const next = readingProgress(
				elements.map((element) => element.getBoundingClientRect()),
				window.innerHeight * 0.28,
			);
			const nextId = elements[next.index].id;
			const previous = progress.get();
			if (next.index !== previous.index || next.fraction !== previous.fraction) progress.set(next);
			const target = headingTo.current;
			if (target && target.id !== nextId && performance.now() < target.until) return;
			headingTo.current = null;
			select(nextId);
		};
		const schedule = () => {
			if (frame !== null) return;
			frame = requestAnimationFrame(() => {
				frame = null;
				update();
			});
		};
		const syncHash = () => {
			const id = hashId();
			if (id && chapterIds.includes(id)) select(id);
			schedule();
		};

		const initialHash = hashId();
		elements.find((element) => element.id === initialHash)?.scrollIntoView({ behavior: "instant" });
		syncHash();
		window.addEventListener("hashchange", syncHash);
		window.addEventListener("resize", schedule);
		window.addEventListener("scroll", schedule, { passive: true });
		if (typeof IntersectionObserver === "undefined") {
			schedule();
		} else {
			observer = new IntersectionObserver(schedule, {
				rootMargin: "-18% 0px -62%",
				threshold: 0,
			});
			for (const element of elements) observer.observe(element);
			schedule();
		}

		return () => {
			window.removeEventListener("hashchange", syncHash);
			window.removeEventListener("scroll", schedule);
			window.removeEventListener("resize", schedule);
			observer?.disconnect();
			if (frame !== null) window.cancelAnimationFrame(frame);
		};
	}, [chapterIds, progress, select]);

	return [chapterIds.includes(activeId) ? activeId : firstId, goTo, progress] as const;
}
