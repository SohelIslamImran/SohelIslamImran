import { createFileRoute } from "@tanstack/react-router";
import { env } from "cloudflare:workers";
import { handleWispConfig } from "../../../server/wisp/settings.server";

export const Route = createFileRoute("/api/wisp/config")({
	server: {
		handlers: {
			GET: ({ request }) => handleWispConfig(request, env),
			ANY: () =>
				new Response(null, {
					status: 405,
					headers: { Allow: "GET", "Cache-Control": "no-store" },
				}),
		},
	},
});
