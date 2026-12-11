/**
 * Local settings for `vite dev`. `.dev.vars` (or `.dev.vars.development`)
 * holds the loopback origins, `ENVIRONMENT="development"`, `WISP_DEV_AI` and
 * Wisp's optional backup-brain keys; a variable already set in the shell wins.
 *
 * @cloudflare/vite-plugin 2 reads `.dev.vars` only for `bindings.secret()`, so
 * without this the production text values (and no keys) reach the local
 * Worker. Production builds never read this file.
 */
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { parseEnv } from "node:util";

const FILES = [".dev.vars.development", ".dev.vars"];

/** Set by `vite.config.ts` for `vite dev` only: no build or preview ever takes `.dev.vars`. */
export const DEV_SERVER = "PORTFOLIO_DEV_SERVER";

/** Whether this config is being read for the local dev server. */
export function forDevServer(mode: string | undefined): boolean {
	return mode === "development" && process.env[DEV_SERVER] === "1";
}

export function readDevVars(root = process.cwd()): Record<string, string> {
	const file = FILES.map((name) => resolve(root, name)).find((path) => existsSync(path));
	const values: Record<string, string> = {};
	if (file) {
		for (const [key, value] of Object.entries(parseEnv(readFileSync(file, "utf8")))) {
			if (typeof value === "string") values[key] = value;
		}
	}
	for (const key of Object.keys(values)) {
		const shell = process.env[key];
		if (shell !== undefined) values[key] = shell;
	}
	if (process.env.WISP_DEV_AI !== undefined) values.WISP_DEV_AI = process.env.WISP_DEV_AI;
	return values;
}

/** Whether `vite dev` should use Wisp's real models (and so needs a Cloudflare login). */
export function devUsesAi(): boolean {
	return readDevVars().WISP_DEV_AI === "1";
}
