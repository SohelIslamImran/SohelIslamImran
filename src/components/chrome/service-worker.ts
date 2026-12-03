import { isCmsHostname } from "../../lib/cms-host";

export function registerPublicServiceWorker() {
	if (
		!import.meta.env.PROD ||
		!("serviceWorker" in navigator) ||
		isCmsHostname(window.location.hostname)
	)
		return;

	const register = () => {
		void navigator.serviceWorker.register("/sw.js", { updateViaCache: "none" }).catch(() => {});
	};
	if (document.readyState === "complete") register();
	else {
		window.addEventListener("load", register, { once: true });
		return () => window.removeEventListener("load", register);
	}
}
