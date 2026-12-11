/**
 * Which English the browser's own speech recognition should expect.
 *
 * The browser's recognizer (Chrome's and Safari's are server models chosen by
 * `lang`) hears an accent far better when it is told the variety: visitors
 * whose languages or regions are South Asian (Bangla, Hindi, Urdu, Nepali,
 * Sinhala, Tamil…) are heard with Indian English, which those accents share
 * most with, rather than American. The
 * visitor's own language list says which: an English variety they named
 * first, else a South Asian language or region, else the page's English.
 * Only varieties both Chrome and Safari recognize are chosen, because an
 * unknown one fails with "language-not-supported" instead of falling back.
 */

const SUPPORTED = new Set(["US", "GB", "AU", "CA", "IN", "IE", "NZ", "ZA", "SG"]);
/** Languages of South Asia, whose speakers' English is heard best as Indian English. */
const SOUTH_ASIAN_LANGUAGES = new Set([
	"as",
	"bn",
	"gu",
	"hi",
	"kn",
	"ml",
	"mr",
	"ne",
	"or",
	"pa",
	"si",
	"ta",
	"te",
	"ur",
]);
const SOUTH_ASIAN_REGIONS = new Set(["BD", "BT", "IN", "LK", "MV", "NP", "PK"]);

export function listenLocale(
	languages: readonly (string | undefined)[],
	fallback = "en-US",
): string {
	const tags = languages.map((tag = "") => {
		const [language = "", ...rest] = tag.split(/[-_]/);
		const region = rest.find((part) => /^[a-z]{2}$/i.test(part))?.toUpperCase() ?? "";
		return { language: language.toLowerCase(), region };
	});
	for (const { language, region } of tags) {
		if (language !== "en" || !region) continue;
		if (SUPPORTED.has(region)) return `en-${region}`;
		if (SOUTH_ASIAN_REGIONS.has(region)) return "en-IN";
	}
	if (
		tags.some(
			(tag) => SOUTH_ASIAN_LANGUAGES.has(tag.language) || SOUTH_ASIAN_REGIONS.has(tag.region),
		)
	)
		return "en-IN";
	return fallback;
}
