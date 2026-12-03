import { DEFAULT_WISP_CLIENT_SETTINGS, clientWispSettings } from "../../lib/wisp/settings";
import { getWispPublication } from "../cms-storage.server";
import { isCmsHostname } from "../../lib/cms-host";
import type { WispEnvironment } from "./guard.server";

/**
 * `GET /api/wisp/config`: the settings the browser needs (appearance, motion,
 * sounds, proactive behaviour, availability). Never the private parts.
 *
 * Fetched once per full page load, after the page is idle. Browsers may reuse
 * it for a minute, so a publish shows up on the next visit within a minute.
 */
export async function handleWispConfig(request: Request, env: WispEnvironment): Promise<Response> {
	if (isCmsHostname(new URL(request.url).hostname)) {
		return Response.json(
			{ ...DEFAULT_WISP_CLIENT_SETTINGS, enabled: false },
			{
				headers: { "Cache-Control": "no-store" },
			},
		);
	}
	try {
		const { wisp } = await getWispPublication(env);
		return Response.json(clientWispSettings(wisp), {
			headers: { "Cache-Control": "public, max-age=60" },
		});
	} catch {
		// Content unreadable: Wisp still appears with its defaults (and the turn API decides the rest).
		return Response.json(DEFAULT_WISP_CLIENT_SETTINGS, {
			headers: { "Cache-Control": "no-store" },
		});
	}
}
