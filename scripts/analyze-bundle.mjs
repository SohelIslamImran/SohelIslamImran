import { mkdir, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { brotliCompressSync, constants } from "node:zlib";
import { createBuilder } from "vite";

const output = resolve(process.argv[2] ?? ".ci/bundle-analysis.json");
if (process.argv[3]) process.chdir(process.argv[3]);
await mkdir(dirname(output), { recursive: true });

function compress(bytes) {
	return brotliCompressSync(bytes, {
		params: { [constants.BROTLI_PARAM_QUALITY]: 11 },
	}).length;
}

const builder = await createBuilder({
	plugins: [
		{
			name: "portfolio-bundle-analysis",
			async generateBundle(_options, bundle) {
				if (this.environment.name !== "client") return;
				const shares = new Map();
				const chunks = Object.values(bundle).filter((item) => item.type === "chunk");
				const entry = chunks.find((chunk) => chunk.isEntry);
				if (!entry) throw new Error("Client JS entry missing");
				const first = new Set([entry.fileName]);
				for (const file of first) {
					for (const dependency of bundle[file]?.imports ?? []) first.add(dependency);
				}
				for (const file of first) {
					for (const [id, module] of Object.entries(bundle[file]?.modules ?? {})) {
						const dependency = id.split("/node_modules/").at(-1);
						const name = id.includes("/node_modules/")
							? dependency
									.split("/")
									.slice(0, dependency.startsWith("@") ? 2 : 1)
									.join("/")
							: id.split("/src/").at(-1);
						shares.set(name, (shares.get(name) ?? 0) + module.renderedLength);
					}
				}
				const sizes = Object.values(bundle)
					.filter((item) => /\.(?:css|js)$/u.test(item.fileName))
					.map((item) => ({
						file: item.fileName,
						brotliBytes: compress(item.type === "chunk" ? item.code : item.source),
						entry: first.has(item.fileName),
					}));
				await writeFile(
					output,
					JSON.stringify(
						{
							entry: entry.fileName,
							entryBrotliBytes: sizes
								.filter((asset) => asset.entry)
								.reduce((sum, asset) => sum + asset.brotliBytes, 0),
							entryModuleRenderedBytes: Object.fromEntries([...shares].sort((a, b) => b[1] - a[1])),
							assets: sizes.sort((a, b) => b.brotliBytes - a.brotliBytes),
						},
						null,
						2,
					) + "\n",
				);
			},
		},
	],
});
await builder.buildApp();
console.log(output);
