import { createFileRoute } from "@tanstack/react-router";
import { env } from "cloudflare:workers";
import { handleWispPass } from "../../../server/wisp/pass.server";

export const Route = createFileRoute("/api/wisp/pass")({
	server: {
		handlers: {
			GET: ({ request }) => handleWispPass(request, env),
			POST: ({ request }) => handleWispPass(request, env),
			ANY: () =>
				new Response(null, {
					status: 405,
					headers: { Allow: "GET, POST", "Cache-Control": "no-store" },
				}),
		},
	},
});
