import type { LifeReaction } from "../../lib/wisp/sound-gate";

export type Haptic = "tap" | "listen" | LifeReaction;

const PET = [4, 70, 4];
const CHEER = [8, 60, 8, 60, 16];

const PATTERNS: Partial<Record<Haptic, number | number[]>> = {
	tap: 8,
	listen: [10, 90, 10],
	grab: 12,
	throw: [6, 40, 10],
	land: 14,
	hop: 6,
	splash: [12, 50, 5, 40, 4],
	pet: PET,
	purr: PET,
	celebrate: CHEER,
	caught: CHEER,
	sniff: 8,
};

let iosSwitch: HTMLLabelElement | undefined;

export function buzz(kind: Haptic, inTap = false) {
	const pattern = PATTERNS[kind];
	if (!pattern) return;
	if (typeof navigator.vibrate === "function") {
		try {
			navigator.vibrate(pattern);
		} catch {
			void 0;
		}
		return;
	}
	if (inTap && navigator.maxTouchPoints > 0) tick();
}

function tick() {
	if (!iosSwitch?.isConnected) {
		const label = document.createElement("label");
		label.setAttribute("aria-hidden", "true");
		label.style.cssText =
			"position:fixed;left:-99px;top:0;width:1px;height:1px;opacity:0;pointer-events:none";
		const input = document.createElement("input");
		input.type = "checkbox";
		input.tabIndex = -1;
		input.setAttribute("switch", "");
		label.appendChild(input);
		document.body.appendChild(label);
		iosSwitch = label;
	}
	iosSwitch.click();
}

export function disposeHaptics() {
	iosSwitch?.remove();
	iosSwitch = undefined;
}
