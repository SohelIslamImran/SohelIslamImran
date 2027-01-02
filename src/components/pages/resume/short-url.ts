export function shortUrl(href: string) {
	return href
		.trim()
		.replace(/^[a-z]+:\/\//iu, "")
		.replace(/^www\./iu, "")
		.replace(/\/$/u, "");
}
