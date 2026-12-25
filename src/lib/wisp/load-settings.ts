import {
	DEFAULT_WISP_CLIENT_SETTINGS,
	clientWispSettings,
	readWispSettings,
	type WispClientSettings,
} from "./settings";

export const EARLY_CONFIG = "__wispConfig";

export const HIDDEN: WispClientSettings = { ...DEFAULT_WISP_CLIENT_SETTINGS, enabled: false };

interface EarlyConfig {
	ok: boolean;
	body?: unknown;
}

export async function loadSettings(): Promise<WispClientSettings> {
	try {
		const early = (
			window as unknown as Record<string, Promise<EarlyConfig | Response> | undefined>
		)[EARLY_CONFIG];
		(window as unknown as Record<string, unknown>)[EARLY_CONFIG] = undefined;
		const read = async (response: Response): Promise<EarlyConfig> =>
			response.ok ? { ok: true, body: await response.json() } : { ok: false };
		const taken = await (early?.catch(() => null) ?? null);
		let config: EarlyConfig;
		if (taken instanceof Response) config = await read(taken);
		else if (taken) config = taken;
		else
			config = await fetch("/api/wisp/config", { headers: { Accept: "application/json" } }).then(
				read,
			);
		if (!config.ok) return HIDDEN;
		const body: unknown = config.body;
		const settings = clientWispSettings(readWispSettings(body));
		const status = body as { resting?: unknown; backupEars?: unknown } | null;
		if (status?.resting !== true) return settings;
		return { ...settings, resting: true, backupEars: status.backupEars === true };
	} catch {
		return HIDDEN;
	}
}
