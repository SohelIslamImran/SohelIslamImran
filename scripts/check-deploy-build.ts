/**
 * Refuses to deploy a build that isn't a production build: one made with
 * `--mode development` (or anything but production) could carry local
 * settings, such as ENVIRONMENT="development", which relaxes Wisp's bot
 * check and the CMS's loopback rules. Run before every `cf deploy --prebuilt`.
 */
import { readFileSync } from "node:fs";

const output = ".cloudflare/output/v1";

function read(path: string): unknown {
	try {
		return JSON.parse(readFileSync(path, "utf8"));
	} catch {
		return undefined;
	}
}

const root = read(`${output}/config.json`) as { buildContext?: { mode?: string } } | undefined;
const worker = read(`${output}/workers/default/worker.config.json`) as
	{ env?: Record<string, { type?: string; value?: unknown }> } | undefined;
const mode = root?.buildContext?.mode;
const environment = worker?.env?.ENVIRONMENT?.value;
if (mode !== "production" || environment !== "production") {
	console.error(
		`Not deploying: the build is mode "${mode ?? "unknown"}" with ENVIRONMENT "${String(environment ?? "unknown")}". Run \`bun run build\` (production) first.`,
	);
	process.exit(1);
}
