import { bindings, defineConfig, triggers } from "cf/config";
import { forDevServer, readDevVars } from "./scripts/dev-vars.ts";

/**
 * `vite dev` (and only it: not `vite build --mode development`) takes its text values from `.dev.vars`:
 * loopback origins, ENVIRONMENT="development", WISP_DEV_AI and the optional
 * backup-brain keys (scripts/dev-vars.ts). Builds and deploys never do.
 */
function local(mode: string | undefined) {
	if (!forDevServer(mode)) return {};
	return Object.fromEntries(
		Object.entries(readDevVars()).map(([name, value]) => [name, bindings.text(value)]),
	);
}

export default defineConfig(({ mode }) => ({
	worker: {
		name: "portfolio",
		// Enables nodejs_compat and nodejs_compat_v2 by default (>= 2026-08-04).
		compatibilityDate: "2026-12-08",
		entrypoint: "./src/server-entry.ts",
		workersDev: false,
		previewUrls: false,
		domains: ["sohelislamimran.com", "www.sohelislamimran.com", "cms.sohelislamimran.com"],
		observability: {
			enabled: true,
			headSamplingRate: 1,
		},
		triggers: [triggers.scheduled({ schedule: "20 0 * * *" })],
		env: {
			APP_ORIGIN: bindings.text("https://sohelislamimran.com"),
			CMS_ORIGIN: bindings.text("https://cms.sohelislamimran.com"),
			OWNER_EMAIL: bindings.text("sohelislamimran@gmail.com"),
			ENVIRONMENT: bindings.text("production"),
			// Public identifiers for the Cloudflare Access application that protects
			// the CMS hostname. Both appear in the Access login redirect, so they are
			// configuration, not secrets.
			ACCESS_TEAM_DOMAIN: bindings.text("https://bitter-breeze-2001.cloudflareaccess.com"),
			ACCESS_AUDIENCE: bindings.text(
				"da0d81b228b4cd44f533d30b2c005e33c014b72d315b78298be3530846afd963",
			),
			// Public identifiers the CMS Infrastructure page queries Cloudflare's
			// analytics for. The read-only API token is the CF_API_TOKEN secret.
			CF_ACCOUNT_ID: bindings.text("1c846d5212b786b11dfa0a0d6e7d1775"),
			CF_D1_DATABASE_ID: bindings.text("999eab4e-2274-49f5-9bdb-a9acc5075b40"),
			// Wisp's bot check is a self-hosted proof of work (src/server/wisp/pass.server.ts):
			// its signing key lives in D1 (`wisp_secret`), created on first use, so there is
			// nothing to configure. Optional backup brains: secrets GROQ_API_KEY,
			// OPENROUTER_API_KEY and GOOGLE_AI_API_KEY. Local `vite dev` uses real AI only
			// with WISP_DEV_AI="1", and that spends the production account's daily neurons.
			// Exposes the running version (id, tag, created time) to the CMS overview.
			CF_VERSION_METADATA: bindings.versionMetadata(),
			ANALYTICS_LIMITER: bindings.rateLimit({
				namespace: "41004",
				simple: { limit: 60, period: 60 },
			}),
			// Wisp turns per visitor digest. A person talking manages about six a
			// minute; the daily neuron budget in D1 is the hard cap behind this.
			WISP_LIMITER: bindings.rateLimit({
				namespace: "41005",
				simple: { limit: 12, period: 60 },
			}),
			// Wisp bot checks (proof of work → pass) per visitor digest.
			WISP_PASS_LIMITER: bindings.rateLimit({
				namespace: "41006",
				simple: { limit: 6, period: 60 },
			}),
			// Workers AI powers Wisp: Whisper transcription, the chat model, and Aura-2 speech.
			// Wisp budgets itself inside the free 10,000 neurons a day (src/server/wisp/config.server.ts).
			// Calls from `vite dev` run on the same account and spend the same allowance.
			AI: bindings.ai(),
			DB: bindings.d1({
				name: "portfolio-content-production",
				id: "999eab4e-2274-49f5-9bdb-a9acc5075b40",
			}),
			// Private bucket: media is served through the Worker, never from a public R2 URL.
			MEDIA: bindings.r2({
				name: "portfolio-media-production",
			}),
			...local(mode),
		},
	},
}));
