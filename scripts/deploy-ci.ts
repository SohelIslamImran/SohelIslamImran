/**
 * Workers Builds deploy command (`bun run deploy:ci`).
 *
 * Runs `wrangler deploy` with the commit as the version tag and the commit
 * subject as the version message, so the dashboard and the CMS Infrastructure
 * page show what each deployment shipped. Falls back to a plain deploy when
 * git details are unavailable.
 *
 * Pending D1 migrations are applied first, and a failure stops the deploy, so
 * new code never runs against a schema it does not know. Migrations must stay
 * additive: the previous version keeps serving until the deploy finishes.
 * The Workers Builds API token needs the D1 Edit permission for this step.
 */

function git(...args: string[]): string {
	try {
		const result = Bun.spawnSync(["git", ...args], { stdout: "pipe", stderr: "ignore" });
		return result.exitCode === 0 ? result.stdout.toString().trim() : "";
	} catch {
		return "";
	}
}

// Run the installed binary directly: going through `bunx` re-splits
// arguments on spaces in Workers Builds, which broke multi-word messages.
const wrangler = "node_modules/.bin/wrangler";
const extra = process.argv.slice(2);

if (extra.includes("--dry-run")) {
	console.log("Dry run: skipping remote D1 migrations.");
} else {
	// `CI` keeps wrangler from waiting on its confirmation prompt.
	const migrate = Bun.spawn([wrangler, "d1", "migrations", "apply", "DB", "--remote"], {
		env: { ...process.env, CI: "true" },
		stdout: "inherit",
		stderr: "inherit",
	});
	const status = await migrate.exited;
	if (status !== 0) {
		console.error("D1 migrations failed, so the Worker was not deployed.");
		process.exit(status);
	}
}

// Wisp's on-device voice is added to the built assets here, not in `build`,
// so CI builds stay offline. It never fails the deploy (see the script).
await Bun.spawn(["bun", "scripts/wisp-voice-assets.ts", "dist/client/wisp-voice"], {
	stdout: "inherit",
	stderr: "inherit",
}).exited;

const sha = process.env.WORKERS_CI_COMMIT_SHA || git("rev-parse", "HEAD");
const subject = git("log", "-1", "--pretty=%s");

const args = ["deploy", ...extra];
// Tags are short; 12 hex characters stay unique for this repository.
if (/^[0-9a-f]{7,40}$/iu.test(sha)) args.push("--tag", sha.slice(0, 12));
if (subject) args.push("--message", subject.slice(0, 100));

const child = Bun.spawn([wrangler, ...args], {
	stdout: "inherit",
	stderr: "inherit",
});
process.exit(await child.exited);
