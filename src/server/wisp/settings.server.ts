import { DEFAULT_WISP_CLIENT_SETTINGS, clientWispSettings } from "../../lib/wisp/settings";
import { getWispPublication } from "../cms-storage.server";
import { isCmsHostname } from "../../lib/cms-host";
import { siteResting, utcDay } from "./budget.server";
import { backupEars } from "./brains.server";
import { budgetFor } from "./config.server";
import { devWithoutAi, type WispEnvironment } from "./guard.server";

/**
 * `GET /api/wisp/config`: the settings the browser needs (appearance, motion,
 * sounds, proactive behaviour, availability). Never the private parts.
 *
 * Fetched once per full page load, after the page is idle. Browsers may reuse
 * it for a minute, so a publish shows up on the next visit within a minute.
 *
 * It also says when today's site-wide AI allowance is already spent
 * (`resting`), so Wisp's first tap opens the text box instead of a microphone
 * it can't use. Only the site total: a visitor's own share is private to them.
 */
export async function handleWispConfig(
	request: Request,
	env: WispEnvironment,
	now: number = Date.now(),
): Promise<Response> {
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
		const devNoAi = devWithoutAi(env);
		const resting =
			devNoAi ||
			(env.DB ? await siteResting(env.DB, utcDay(now), budgetFor(wisp)).catch(() => false) : false);
		const spareEars = resting && !devNoAi && !!backupEars(env, wisp);
		return Response.json(
			{
				...clientWispSettings(wisp),
				...(resting && { resting: true }),
				...(spareEars && { backupEars: true }),
			},
			{
				headers: { "Cache-Control": "public, max-age=60" },
			},
		);
	} catch {
		// Content unreadable: stay hidden, so an owner's "off" holds even then.
		return Response.json(
			{ ...DEFAULT_WISP_CLIENT_SETTINGS, enabled: false },
			{
				headers: { "Cache-Control": "no-store" },
			},
		);
	}
}
