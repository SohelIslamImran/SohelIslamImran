/**
 * Cloudflare Turnstile, loaded only when Wisp first needs a pass. The widget
 * runs invisibly (configure it as "Invisible" in the dashboard); if Turnstile
 * ever asks for interaction it appears in a small slot above Wisp.
 */

interface TurnstileApi {
	render(
		container: HTMLElement,
		options: {
			sitekey: string;
			action: string;
			execution: "execute";
			appearance: "interaction-only";
			callback: (token: string) => void;
			"error-callback": () => void;
			"timeout-callback": () => void;
			"expired-callback": () => void;
		},
	): string | undefined;
	execute(widget: string): void;
	remove(widget: string): void;
}

declare global {
	interface Window {
		turnstile?: TurnstileApi;
	}
}

const SCRIPT = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
const TOKEN_TIMEOUT_MS = 15_000;
let loading: Promise<TurnstileApi> | undefined;

function loadTurnstile(): Promise<TurnstileApi> {
	if (window.turnstile) return Promise.resolve(window.turnstile);
	loading ??= new Promise<TurnstileApi>((resolve, reject) => {
		const script = document.createElement("script");
		script.src = SCRIPT;
		script.async = true;
		script.onload = () =>
			window.turnstile ? resolve(window.turnstile) : reject(new Error("turnstile"));
		script.onerror = () => {
			loading = undefined;
			script.remove();
			reject(new Error("turnstile"));
		};
		document.head.appendChild(script);
	});
	return loading;
}

/** Starts downloading Turnstile ahead of time (on hover or the intro). */
export function preloadTurnstile() {
	void loadTurnstile().catch(() => {});
}

/** Runs one Turnstile check and resolves its single-use token. */
export async function turnstileToken(siteKey: string): Promise<string> {
	const api = await loadTurnstile();
	const slot = document.createElement("div");
	slot.className = "wisp-turnstile";
	document.body.appendChild(slot);
	let widget: string | undefined;
	try {
		return await new Promise<string>((resolve, reject) => {
			const timer = setTimeout(() => reject(new Error("turnstile timeout")), TOKEN_TIMEOUT_MS);
			const fail = () => {
				clearTimeout(timer);
				reject(new Error("turnstile"));
			};
			widget = api.render(slot, {
				sitekey: siteKey,
				action: "wisp",
				execution: "execute",
				appearance: "interaction-only",
				callback: (token) => {
					clearTimeout(timer);
					resolve(token);
				},
				"error-callback": fail,
				"timeout-callback": fail,
				"expired-callback": fail,
			});
			if (!widget) fail();
			else api.execute(widget);
		});
	} finally {
		if (widget) {
			try {
				api.remove(widget);
			} catch {
				// Already gone.
			}
		}
		slot.remove();
	}
}
