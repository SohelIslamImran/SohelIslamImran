import { createFileRoute } from "@tanstack/react-router";
import { env, waitUntil } from "cloudflare:workers";
import { handleWispTurn } from "../../../server/wisp/turn.server";

export const Route = createFileRoute("/api/wisp/turn")({
	server: {
		handlers: {
			POST: ({ request }) => handleWispTurn(request, env, { waitUntil }),
			ANY: () =>
				new Response(null, {
					status: 405,
					headers: { Allow: "POST", "Cache-Control": "no-store" },
				}),
		},
	},
});
