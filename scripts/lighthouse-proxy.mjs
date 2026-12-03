import { createServer, request } from "node:http";
import { pipeline } from "node:stream";
import { constants, createBrotliCompress } from "node:zlib";

// Local Lighthouse preview. Preserve Host and Origin so Wrangler sees the
// same loopback origin as the browser.
createServer((incoming, outgoing) => {
	const upstream = request(
		{
			hostname: "127.0.0.1",
			port: 4173,
			path: incoming.url,
			method: incoming.method,
			headers: { ...incoming.headers, "accept-encoding": "identity" },
		},
		(response) => {
			if (outgoing.destroyed) {
				response.destroy();
				return;
			}
			const headers = { ...response.headers };
			const compress =
				incoming.method === "GET" &&
				response.statusCode === 200 &&
				!headers["content-encoding"] &&
				/\bbr\b/u.test(incoming.headers["accept-encoding"] ?? "") &&
				/^(text\/|application\/(javascript|json|xml)|image\/svg\+xml)/u.test(
					headers["content-type"] ?? "",
				);
			if (compress) {
				delete headers["content-length"];
				headers["content-encoding"] = "br";
				headers.vary = [headers.vary, "Accept-Encoding"].filter(Boolean).join(", ");
			}
			outgoing.writeHead(response.statusCode ?? 502, headers);
			if (compress) {
				const brotli = createBrotliCompress({ params: { [constants.BROTLI_PARAM_QUALITY]: 4 } });
				pipeline(response, brotli, outgoing, () => {});
			} else {
				pipeline(response, outgoing, () => {});
			}
		},
	);
	outgoing.on("close", () => {
		if (!outgoing.writableFinished) upstream.destroy();
	});
	upstream.on("error", () => {
		if (outgoing.destroyed) return;
		if (!outgoing.headersSent) outgoing.writeHead(502);
		outgoing.end();
	});
	incoming.pipe(upstream);
}).listen(4174, "127.0.0.1");
