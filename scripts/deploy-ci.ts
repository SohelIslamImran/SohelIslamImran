/**
 * Workers Builds deploy command (`bun run deploy:ci`).
 *
 * Runs `cf deploy --prebuilt` with the commit as the version tag and the commit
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

// Only a production build may ship (`check-deploy-build.ts`).
const checked = await Bun.spawn(["bun", "scripts/check-deploy-build.ts"], {
	stdout: "inherit",
	stderr: "inherit",
}).exited;
if (checked !== 0) process.exit(checked);

// Run the installed binary directly: going through `bunx` re-splits
// arguments on spaces in Workers Builds, which broke multi-word messages.
const cf = "node_modules/.bin/cf";
const d1DatabaseId = "999eab4e-2274-49f5-9bdb-a9acc5075b40";
const extra = process.argv.slice(2);

if (extra.includes("--dry-run")) {
	console.log("Dry run: skipping remote D1 migrations.");
} else {
	// `CI` keeps `cf` from waiting on its confirmation prompt.
	// Unlike Wrangler, `cf d1 migrations apply` targets the remote database by default.
	const migrate = Bun.spawn([cf, "d1", "migrations", "apply", d1DatabaseId], {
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
await Bun.spawn(
	[
		"bun",
		"scripts/wisp-voice-assets.ts",
		".cloudflare/output/v1/workers/default/assets/wisp-voice",
	],
	{
		stdout: "inherit",
		stderr: "inherit",
	},
).exited;

const sha = process.env.WORKERS_CI_COMMIT_SHA || git("rev-parse", "HEAD");
const subject = git("log", "-1", "--pretty=%s");

const args = ["deploy", "--prebuilt", ...extra];
// Tags are short; 12 hex characters stay unique for this repository.
if (/^[0-9a-f]{7,40}$/iu.test(sha)) args.push("--tag", sha.slice(0, 12));
if (subject) args.push("--message", subject.slice(0, 100));

const child = Bun.spawn([cf, ...args], {
	stdout: "inherit",
	stderr: "inherit",
});
process.exit(await child.exited);
