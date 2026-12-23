import { DEFAULT_WISP_CLIENT_SETTINGS, clientWispSettings } from "../../lib/wisp/settings";
import { getWispPublication } from "../cms-storage.server";
import { isCmsHostname } from "../../lib/cms-host";
import { siteResting, utcDay } from "./budget.server";
import { backupEars } from "./brains.server";
import { budgetFor } from "./config.server";
import { devWithoutAi, type WispEnvironment, workersAiAllowed } from "./guard.server";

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
			wisp.features.answerModel === "notes" ||
			wisp.features.answerModel === "device" ||
			!workersAiAllowed(env) ||
			!env.AI ||
			(env.DB ? await siteResting(env.DB, utcDay(now), budgetFor(wisp)).catch(() => false) : false);
		const spareEars =
			resting && wisp.features.answerModel === "automatic" && !devNoAi && !!backupEars(env, wisp);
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
		return Response.json(
			{ ...DEFAULT_WISP_CLIENT_SETTINGS, enabled: false },
			{
				headers: { "Cache-Control": "no-store" },
			},
		);
	}
}
