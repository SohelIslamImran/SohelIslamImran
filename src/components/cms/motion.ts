import type { Transition } from "motion/react";

export const SPRING_SNAPPY: Transition = { type: "spring", bounce: 0, duration: 0.28 };
export const SPRING_MOVE: Transition = { type: "spring", bounce: 0, duration: 0.4 };
export const SPRING_MOMENTUM: Transition = { type: "spring", bounce: 0.2, duration: 0.4 };
export const REDUCED: Transition = { duration: 0.15, ease: "linear" };
