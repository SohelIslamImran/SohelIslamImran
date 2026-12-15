function field(text: string) {
	return text
		.trim()
		.replace(/[\\,;]/gu, "\\$&")
		.replace(/\r\n?|\n/gu, "\\n");
}

const encoder = new TextEncoder();

function fold(line: string) {
	let bytes = 0;
	let folded = "";
	for (const character of line) {
		const length = encoder.encode(character).length;
		if (bytes + length > 75) {
			folded += "\r\n ";
			bytes = 1;
		}
		folded += character;
		bytes += length;
	}
	return folded;
}

export function contactCard(name: string, role: string, email: string, url?: string) {
	return (
		[
			"BEGIN:VCARD",
			"VERSION:4.0",
			`FN:${field(name)}`,
			role ? `TITLE:${field(role)}` : "",
			email ? `EMAIL:${field(email)}` : "",
			url && /^https?:\/\/\S+$/iu.test(url) ? `URL:${url}` : "",
			"END:VCARD",
		]
			.filter(Boolean)
			.map(fold)
			.join("\r\n") + "\r\n"
	);
}
