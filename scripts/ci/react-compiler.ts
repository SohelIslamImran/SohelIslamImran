import { createHash, randomUUID } from "node:crypto";
import { mkdir, readFile, rename, utimes, writeFile } from "node:fs/promises";
import { join } from "node:path";
import babel from "@rolldown/plugin-babel";
import { reactCompilerPreset } from "@vitejs/plugin-react";

export async function reactCompiler() {
	const plugin = await babel({ parallel: true, presets: [reactCompilerPreset()] });
	const directory = process.env.PORTFOLIO_COMPILER_CACHE;
	if (!directory) return plugin;

	const hook = plugin.transform;
	if (!hook || typeof hook !== "object") throw new Error("Unsupported Babel transform hook");
	const transform = hook.handler;
	await mkdir(directory, { recursive: true });
	const version = createHash("sha256").update(
		JSON.stringify([process.version, process.platform, process.arch]),
	);
	for (const file of [
		"bun.lock",
		"package.json",
		"vite.config.ts",
		"scripts/ci/react-compiler.ts",
	]) {
		version.update(await readFile(file));
	}
	const compiler = version.digest("hex");

	// The pinned preset uses no project Babel config. Cache the input Rolldown
	// actually passes, including virtual route IDs and the transformed source.
	hook.handler = async function (code, id, options) {
		const key = createHash("sha256")
			.update(
				JSON.stringify([
					compiler,
					process.env.NODE_ENV,
					process.env.BABEL_ENV,
					id,
					options?.moduleType,
					code,
				]),
			)
			.digest("hex");
		const path = join(directory, key);
		const cached = await readFile(path, "utf8").catch((error: NodeJS.ErrnoException) => {
			if (error.code !== "ENOENT") throw error;
		});
		if (cached !== undefined) {
			// production.sh prunes entries this build did not touch before the cache is saved.
			const now = new Date();
			await utimes(path, now, now);
			return JSON.parse(cached);
		}
		const result = await transform.call(this, code, id, options);
		if (result) {
			const temporary = path + "." + randomUUID();
			await writeFile(temporary, JSON.stringify(result));
			await rename(temporary, path);
		}
		return result;
	};
	return plugin;
}
