import type { ProfileLinkContent } from "../../../types/content";

export type DestinationKind = "web" | "internal" | "hash" | "mailto" | "tel";

export const destinationArrows: Record<DestinationKind, string> = {
	web: "↗",
	internal: "→",
	hash: "↓",
	mailto: "@",
	tel: "☎",
};

export function classifyDestination(href: string): DestinationKind {
	const value = href.trim();
	if (/^(?:https?:)?\/\//iu.test(value)) return "web";
	if (value.startsWith("#")) return "hash";
	const protocol = value.match(/^([a-z][a-z\d+.-]*):/iu)?.[1].toLowerCase();
	if (protocol === "mailto") return "mailto";
	if (protocol === "tel") return "tel";
	if (protocol) return "web";
	return "internal";
}

export function copyValue(link: ProfileLinkContent, siteUrl?: string): string {
	const href = link.href.trim();
	const kind = classifyDestination(href);
	if (kind === "mailto" || kind === "tel") {
		const address = href.replace(/^[a-z]+:/iu, "").split("?")[0] ?? "";
		try {
			return decodeURIComponent(address);
		} catch {
			return address;
		}
	}
	if (kind === "internal" || kind === "hash") {
		const base = siteUrl?.trim().replace(/\/$/u, "");
		return base ? `${base}${href.startsWith("/") || href.startsWith("#") ? "" : "/"}${href}` : href;
	}
	return href;
}

export function displayValue(value: string): string {
	return value
		.replace(/^https?:\/\//iu, "")
		.replace(/^www\./iu, "")
		.replace(/\/$/u, "");
}

export function linkTitles(link: ProfileLinkContent) {
	const platform = link.platform.trim() || "Link";
	const label = link.label.trim();
	const handle = link.handle?.trim();
	const isPiece = (link.kind === "story" || link.kind === "other") && !handle && label;
	const title = isPiece ? label : platform;
	const detail = isPiece ? platform : handle || label || null;
	return { platform, title, detail: detail && detail !== title ? detail : null };
}
