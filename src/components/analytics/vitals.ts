import { onCLS, onINP, onLCP } from "web-vitals/attribution";

let observing = false;

export function observeVitals(path: string, maySend: () => boolean) {
	const release = import.meta.env.VITE_RELEASE;
	if (observing || !release || !/^[a-f0-9]{40}$/u.test(release)) return;
	observing = true;
	const route = path.startsWith("/work/") ? "/work/$slug" : path;
	const targets = new Set(["input", "button", "a", "img", "h1"]);
	const generateTarget = (node: Node | null) => {
		const tag = node instanceof Element ? node.localName : "";
		return targets.has(tag) ? tag : "other";
	};
	const send = (metric: "LCP" | "INP" | "CLS", value: number, target?: string) => {
		if (!maySend()) return;
		navigator.sendBeacon(
			"/api/collect",
			new Blob(
				[
					JSON.stringify({
						kind: "vital",
						route,
						release,
						metric,
						value,
						target: target || "other",
					}),
				],
				{ type: "text/plain" },
			),
		);
	};
	onLCP(({ value, attribution }) => send("LCP", value, attribution.target), { generateTarget });
	onINP(({ value, attribution }) => send("INP", value, attribution.interactionTarget), {
		generateTarget,
	});
	onCLS(({ value, attribution }) => send("CLS", value, attribution.largestShiftTarget), {
		generateTarget,
	});
}
