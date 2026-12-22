import { copyFile, mkdir, rm } from "node:fs/promises";
import { join } from "node:path";

type HookInput = { session_id?: string; hook_event_name?: string };
type TurnState = { baseline?: string; failures: number };

const MAX_FAILURES = 3;
const OUTPUT_LIMIT = 6_000;

const input = (await Bun.stdin.json()) as HookInput;
const root = process.env.CLAUDE_PROJECT_DIR ?? process.cwd();
process.chdir(root);

const session = (input.session_id ?? "unknown").replaceAll(/[^\w-]/gu, "");
const directory = join(root, ".ci", "turns");
const statePath = join(directory, `${session}.json`);
await mkdir(directory, { recursive: true });

function git(args: string[], env: Record<string, string> = {}): string {
	const result = Bun.spawnSync(["git", ...args], { env: { ...process.env, ...env } });
	if (result.exitCode !== 0) throw new Error(result.stderr.toString());
	return result.stdout.toString().trim();
}

async function workingTree(): Promise<string> {
	const index = join(directory, `${session}.${process.pid}.index`);
	try {
		await copyFile(git(["rev-parse", "--path-format=absolute", "--git-path", "index"]), index);
		git(["add", "--all"], { GIT_INDEX_FILE: index });
		return git(["write-tree"], { GIT_INDEX_FILE: index });
	} finally {
		await rm(index, { force: true });
	}
}

const tree = await workingTree();

if (input.hook_event_name === "UserPromptSubmit") {
	await Bun.write(statePath, JSON.stringify({ baseline: tree, failures: 0 } satisfies TurnState));
	process.exit(0);
}

const saved = Bun.file(statePath);
const state: TurnState = (await saved.exists()) ? await saved.json() : { failures: 0 };
const upstream = Bun.spawnSync(["git", "rev-parse", "--verify", "--quiet", "origin/main^{tree}"]);
if (tree === state.baseline || tree === upstream.stdout.toString().trim()) process.exit(0);

const checks = Bun.spawnSync(["bun", "run", "check:all"], { stdout: "pipe", stderr: "pipe" });
if (checks.exitCode === 0) {
	await Bun.write(statePath, JSON.stringify({ baseline: tree, failures: 0 } satisfies TurnState));
	process.exit(0);
}

const failures = state.failures + 1;
await Bun.write(statePath, JSON.stringify({ ...state, failures } satisfies TurnState));
const output = `${checks.stdout.toString()}\n${checks.stderr.toString()}`.trim();

if (failures >= MAX_FAILURES) {
	console.log(
		JSON.stringify({
			systemMessage: `bun run check:all still fails after ${failures} attempts. This work is not ready to merge.`,
		}),
	);
	process.exit(0);
}

console.error(
	`bun run check:all failed (attempt ${failures} of ${MAX_FAILURES}). Fix the cause, or report it if this turn did not cause it.\n\n${output.slice(-OUTPUT_LIMIT)}`,
);
process.exit(2);
