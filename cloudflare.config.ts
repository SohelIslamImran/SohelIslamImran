import { bindings, defineConfig, triggers } from "cf/config";
import { forDevServer, readDevVars } from "./scripts/dev-vars.ts";

function local(mode: string | undefined) {
	if (!forDevServer(mode)) return {};
	return Object.fromEntries(
		Object.entries(readDevVars()).map(([name, value]) => [name, bindings.text(value)]),
	);
}

export default defineConfig(({ mode }) => ({
	worker: {
		name: "portfolio",
		compatibilityDate: "2026-12-08",
		entrypoint: "./src/server-entry.ts",
		workersDev: false,
		previewUrls: false,
		domains: [
			"sohelislamimran.com",
			"www.sohelislamimran.com",
			"cms.sohelislamimran.com",
			"apps.sohelislamimran.com",
		],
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
			WISP_FREE_AI: bindings.text("1"),
			ACCESS_TEAM_DOMAIN: bindings.text("https://bitter-breeze-2001.cloudflareaccess.com"),
			ACCESS_AUDIENCE: bindings.text(
				"da0d81b228b4cd44f533d30b2c005e33c014b72d315b78298be3530846afd963",
			),
			CF_ACCOUNT_ID: bindings.text("1c846d5212b786b11dfa0a0d6e7d1775"),
			CF_D1_DATABASE_ID: bindings.text("999eab4e-2274-49f5-9bdb-a9acc5075b40"),
			CF_VERSION_METADATA: bindings.versionMetadata(),
			ANALYTICS_LIMITER: bindings.rateLimit({
				namespace: "41004",
				simple: { limit: 60, period: 60 },
			}),
			WISP_LIMITER: bindings.rateLimit({
				namespace: "41005",
				simple: { limit: 12, period: 60 },
			}),
			WISP_PASS_LIMITER: bindings.rateLimit({
				namespace: "41006",
				simple: { limit: 6, period: 60 },
			}),
			AI: bindings.ai(),
			DB: bindings.d1({
				name: "portfolio-content-production",
				id: "999eab4e-2274-49f5-9bdb-a9acc5075b40",
			}),
			MEDIA: bindings.r2({
				name: "portfolio-media-production",
			}),
			...local(mode),
		},
	},
}));
