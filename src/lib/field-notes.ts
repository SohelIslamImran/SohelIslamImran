import type { PortfolioContent } from "../types/content";

type Travel = PortfolioContent["travel"] | null | undefined;

export function publicNotes(travel: Travel) {
	return (travel?.entries ?? []).filter((entry) => entry?.visibility === "public");
}

export function hasPublicNotes(content: { travel?: Travel } | null | undefined) {
	return publicNotes(content?.travel).length > 0;
}

export function listedProfileLinks(
	content: { travel?: Travel; profileLinks?: PortfolioContent["profileLinks"] } | null | undefined,
	{ home = false } = {},
) {
	const notes = hasPublicNotes(content);
	return (content?.profileLinks ?? []).filter(
		(link) => (home || !isHomeHref(link.href)) && (notes || !isFieldNotesHref(link.href)),
	);
}

const SITE_HOSTS = new Set(["sohelislamimran.com", "www.sohelislamimran.com"]);

function sitePath(href: string): string | undefined {
	if (!href.trim() || href.trim().startsWith("#")) return undefined;
	let url: URL;
	try {
		url = new URL(href.trim(), "https://sohelislamimran.com");
	} catch {
		return undefined;
	}
	if (!/^https?:$/u.test(url.protocol) || !SITE_HOSTS.has(url.hostname)) return undefined;
	return url.pathname.replace(/\/+$/u, "");
}

export function isFieldNotesHref(href: string) {
	return sitePath(href) === "/field-notes";
}

function isHomeHref(href: string) {
	return sitePath(href) === "";
}

export function listedWriting<T extends { href: string }>(content: {
	travel?: Travel;
	writing?: readonly T[];
}): T[] {
	const notes = hasPublicNotes(content);
	return (content.writing ?? []).filter((item) => notes || !isFieldNotesHref(item.href));
}
