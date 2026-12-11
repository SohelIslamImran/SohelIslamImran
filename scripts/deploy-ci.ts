function git(...args: string[]): string {
	try {
		const result = Bun.spawnSync(["git", ...args], { stdout: "pipe", stderr: "ignore" });
		return result.exitCode === 0 ? result.stdout.toString().trim() : "";
	} catch {
		return "";
	}
}

const checked = await Bun.spawn(["bun", "scripts/check-deploy-build.ts"], {
	stdout: "inherit",
	stderr: "inherit",
}).exited;
if (checked !== 0) process.exit(checked);

const cf = "node_modules/.bin/cf";
const d1DatabaseId = "999eab4e-2274-49f5-9bdb-a9acc5075b40";
const extra = process.argv.slice(2);

if (extra.includes("--dry-run")) {
	console.log("Dry run: skipping remote D1 migrations.");
} else {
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
if (/^[0-9a-f]{7,40}$/iu.test(sha)) args.push("--tag", sha.slice(0, 12));
if (subject) args.push("--message", subject.slice(0, 100));

const child = Bun.spawn([cf, ...args], {
	stdout: "inherit",
	stderr: "inherit",
});
process.exit(await child.exited);
