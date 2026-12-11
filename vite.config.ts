import { execFileSync } from "node:child_process";
import { cloudflare } from "@cloudflare/vite-plugin";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import { reactCompiler } from "./scripts/ci/react-compiler.ts";
import { redact } from "@tanstack/redact/vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { defineConfig } from "vite";
import { DEV_SERVER, devUsesAi } from "./scripts/dev-vars.ts";

const renderer = process.env.PORTFOLIO_RENDERER ?? "react-dom";
if (renderer !== "react-dom" && renderer !== "redact") {
	throw new Error("PORTFOLIO_RENDERER must be react-dom or redact");
}

function releaseId() {
	if (process.env.WORKERS_CI_COMMIT_SHA) return process.env.WORKERS_CI_COMMIT_SHA;
	try {
		return execFileSync("git", ["rev-parse", "HEAD"], { stdio: ["ignore", "pipe", "ignore"] })
			.toString()
			.trim();
	} catch {
		return "local";
	}
}

export default defineConfig(({ command, isPreview }) => {
	// Only `vite dev` takes `.dev.vars` into the Worker (`cloudflare.config.ts`): never a
	// build, whatever its mode, and never a preview.
	if (command === "serve" && !isPreview) process.env[DEV_SERVER] = "1";
	else delete process.env[DEV_SERVER];
	return {
		define: { "import.meta.env.VITE_RELEASE": JSON.stringify(releaseId()) },
		build: { manifest: true, rolldownOptions: { output: { comments: false } } },
		plugins: [
			tanstackStart({
				router: {
					// Start enables autoCodeSplitting on its router plugin.
					// Start resolves router paths from its `srcDirectory` (which defaults
					// to `src`). Keeping these paths relative avoids generating `src/src/*`
					// while still letting the Start plugin own route generation/code-splitting.
					routesDirectory: "routes",
					codeSplittingOptions: {
						defaultBehavior: [
							["component"],
							["pendingComponent"],
							["errorComponent"],
							["notFoundComponent"],
						],
					},
					generatedRouteTree: "routeTree.gen.ts",
				},
			}),
			react(),
			reactCompiler(),
			renderer === "redact" && redact({ environments: ["client"] }),
			cloudflare({
				viteEnvironment: { name: "ssr" },
				// Workers AI (Wisp) only runs remotely, which needs a Cloudflare login (`cf auth
				// login`, or CLOUDFLARE_API_TOKEN). Local runs stay fully local unless WISP_DEV_AI=1
				// (shell or `.dev.vars`): `vite dev` then answers from Wisp's notes
				// (`guard.server.ts`) and `vite preview` never spends the day's neurons. CI has no
				// login, so it is always local.
				remoteBindings: !process.env.CI && command === "serve" && !isPreview && devUsesAi(),
			}),
			tailwindcss(),
		],
		resolve: {
			tsconfigPaths: true,
		},
		// Pocket TTS starts its own module worker (`new URL("./worker.js", import.meta.url)`);
		// pre-bundling would move the module and break that URL in development.
		optimizeDeps: { exclude: ["pocket-tts-js"] },
		// Pages are cross-origin isolated (the Worker sets COEP on documents); the dev
		// server's scripts must agree, or Wisp's workers are refused in development.
		server: { headers: { "Cross-Origin-Embedder-Policy": "credentialless" } },
		worker: { format: "es" as const },
	};
});
