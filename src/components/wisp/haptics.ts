/**
 * A light touch of vibration on phones, so a tap on Wisp feels like touching
 * something. Android browsers have the Vibration API. iOS Safari has none, but
 * toggling a native switch control gives one system tick (Safari 17.4+), and
 * only inside a real tap; that is best effort, and newer iOS versions may
 * ignore it. Desktops have neither, so nothing happens there.
 */

export type Haptic = "tap" | "grab" | "toss" | "land" | "pet" | "listen" | "cheer" | "dizzy";

/** Milliseconds of vibration, or on/off patterns. Short: a buzz, never a rattle. */
const PATTERNS: Record<Haptic, number | number[]> = {
	tap: 8,
	grab: 12,
	toss: [6, 40, 10],
	land: 14,
	pet: [4, 70, 4],
	listen: [10, 90, 10],
	cheer: [8, 60, 8, 60, 16],
	dizzy: [5, 40, 5, 40, 5],
};

let iosSwitch: HTMLLabelElement | undefined;

/**
 * `inTap`: called synchronously from a tap's event handler, where iOS allows
 * its switch tick.
 */
export function buzz(kind: Haptic, inTap = false) {
	if (typeof navigator.vibrate === "function") {
		try {
			navigator.vibrate(PATTERNS[kind]);
		} catch {
			// Blocked (no activation yet, or a policy): stay still.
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
