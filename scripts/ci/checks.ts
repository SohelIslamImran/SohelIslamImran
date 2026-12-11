import "./toolchain";

const source = ["src", "scripts", "public/sw.js", "vite.config.ts", "cloudflare.config.ts"];
const commands = [
	{ name: "Lint", args: ["bun", "lint", ...source], budget: 1_000 },
	{
		name: "Format",
		args: ["bun", "fmt", "--check", ...source, "!src/routeTree.gen.ts"],
		budget: 1_000,
	},
	{ name: "Typecheck", args: ["bun", "check"], budget: 5_000 },
];

const status = await Promise.all(
	commands.map(async ({ name, args, budget }) => {
		const start = performance.now();
		const process = Bun.spawn(args, { stdout: "pipe", stderr: "pipe" });
		const [code, stdout, stderr] = await Promise.all([
			process.exited,
			new Response(process.stdout).text(),
			new Response(process.stderr).text(),
		]);
		const elapsed = Math.round(performance.now() - start);
		console.log(`${name}: ${elapsed} ms / ${budget} ms`);
		if (stdout) console.log(stdout.trimEnd());
		if (stderr) console.error(stderr.trimEnd());
		if (elapsed > budget) console.error(`${name} exceeded its time budget`);
		return code === 0 && elapsed <= budget;
	}),
);
if (status.includes(false)) process.exitCode = 1;
