import { execFileSync } from "node:child_process";
import { cloudflare } from "@cloudflare/vite-plugin";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import babel from "@rolldown/plugin-babel";
import { redact } from "@tanstack/redact/vite";
import react, { reactCompilerPreset } from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { defineConfig } from "vite";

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

export default defineConfig({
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
		babel({ parallel: true, presets: [reactCompilerPreset()] }),
		renderer === "redact" && redact({ environments: ["client"] }),
		cloudflare({ viteEnvironment: { name: "ssr" } }),
		tailwindcss(),
	],
	resolve: {
		tsconfigPaths: true,
	},
});
