import "./toolchain";
import { dirname, posix } from "node:path";
import { mkdir, rm } from "node:fs/promises";

const source = [...new Bun.Glob("**/*.{ts,tsx,js,jsx,json,css}").scanSync("src")].map(
	(file) => `src/${file}`,
);
const files = new Set(source);
const tests = source.filter((file) => /\.test\.[jt]sx?$/u.test(file)).sort();
const state = process.env.CI_TEST_STATE ?? ".ci";
const base = process.env.PR_BASE;
const docs = /^(?:docs\/.*\.md|AGENTS\.md|README\.md)$/u;

async function select() {
	if (!base) return tests;
	const diff = Bun.spawnSync(["git", "diff", "--no-renames", "--name-status", "-z", base, "HEAD"]);
	if (diff.exitCode) throw new Error(diff.stderr.toString());
	const entries = diff.stdout.toString().split("\0").filter(Boolean);
	const changed = new Set<string>();
	for (let index = 0; index < entries.length; index += 2) {
		const status = entries[index];
		const path = entries[index + 1];
		if (!path || status === "D") return tests;
		if (docs.test(path)) continue;
		if (!files.has(path) || /\.(?:css|json)$/u.test(path) || path === "src/test-support/reset.ts")
			return tests;
		changed.add(path);
	}
	if (!changed.size) return [];
	const affected = new Set(changed);
	const reverse = new Map<string, Set<string>>();
	const scanners = {
		ts: new Bun.Transpiler({ loader: "ts" }),
		tsx: new Bun.Transpiler({ loader: "tsx" }),
	};
	for (const path of source) {
		if (!/\.[jt]sx?$/u.test(path)) continue;
		const code = await Bun.file(path).text();
		if (
			/\b(?:import|require)\s*\((?!\s*(?:"[^"\\]*"|'[^'\\]*')\s*[,)])/u.test(code) ||
			/import\.meta\.glob/u.test(code)
		)
			return tests;
		const scanner = path.endsWith("x") ? scanners.tsx : scanners.ts;
		let imports: ReturnType<typeof scanner.scanImports>;
		try {
			imports = scanner.scanImports(code);
		} catch {
			console.warn(`Could not read imports for ${path}, running the full suite`);
			return tests;
		}
		for (const entry of imports) {
			const target = entry.path.startsWith("@/")
				? `src/${entry.path.slice(2)}`
				: entry.path.startsWith(".")
					? posix.join(dirname(path), entry.path)
					: null;
			if (!target) continue;
			const resolved = [
				target,
				...[".ts", ".tsx", ".js", ".jsx", ".json", ".css"].flatMap((ext) => [
					target + ext,
					`${target}/index${ext}`,
				]),
			].find((candidate) => files.has(candidate));
			if (!resolved) return tests;
			const importers = reverse.get(resolved) ?? new Set();
			importers.add(path);
			reverse.set(resolved, importers);
		}
	}
	for (const path of affected) {
		for (const importer of reverse.get(path) ?? []) affected.add(importer);
	}
	// New or unreferenced runtime files may be loaded outside the static graph.
	if ([...changed].some((path) => !reverse.has(path) && !tests.includes(path))) return tests;
	return tests.filter((path) => affected.has(path));
}

if (!tests.length) throw new Error("No tests discovered");
const selected = await select();
console.log(`Selected ${selected.length}/${tests.length} test files`);
if (!selected.length) process.exit(0);
console.log(selected.join("\n"));
const lint = Bun.spawn(["bun", "lint", ...selected], { stdio: ["inherit", "inherit", "inherit"] });
const lintStatus = await lint.exited;
if (lintStatus !== 0) process.exit(lintStatus);
await mkdir(state, { recursive: true });
const fileList = `${state}/selected.txt`;
const output = `${state}/observed.json`;
await Bun.write(fileList, selected.join("\n") + "\n");
await rm(output, { force: true });
const historic = `${state}/main.json`;
const cores = Math.min(navigator.hardwareConcurrency, 4);
const ordered = (await Bun.file(historic).exists()) ? [`--timings=${historic}`] : [];
const started = performance.now();
const result = Bun.spawn(
	[
		"bun",
		"test",
		"--randomize",
		"--isolate=modules",
		"--shard=1/1",
		`--parallel=${cores}`,
		`--files-from=${fileList}`,
		`--timings=${output}`,
		...ordered,
		"--update-timings",
	],
	{ stdio: ["inherit", "inherit", "inherit"] },
);
const status = await result.exited;
if (status !== 0) process.exit(status);
const elapsed = Math.round(performance.now() - started);
const observed = (await Bun.file(output).json()) as { files: Record<string, number> };
for (const file of selected) {
	if (typeof observed.files[file] !== "number") throw new Error(`Test was not observed: ${file}`);
	if (observed.files[file] > 20_000) throw new Error(`Split slow test file: ${file}`);
}
if (elapsed > 30_000) throw new Error(`Tests exceeded the 30-second budget: ${elapsed} ms`);
console.log(`Verified ${selected.length} test files in ${elapsed} ms`);
