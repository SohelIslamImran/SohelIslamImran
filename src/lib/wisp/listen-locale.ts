const SUPPORTED = new Set(["US", "GB", "AU", "CA", "IN", "IE", "NZ", "ZA", "SG"]);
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
