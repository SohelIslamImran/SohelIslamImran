// The native lint, format, typecheck, and test helpers exist only in the pinned
// Bun canary. Stop with the fix instead of a wall of unrelated failures.
const action = await Bun.file(
	new URL("../../.github/actions/bootstrap/action.yml", import.meta.url),
).text();
const pinned = /== "([^"]+)" \]\]/u.exec(action)?.[1];
const revision = `${Bun.version}+${Bun.revision.slice(0, 9)}`;
if (pinned && !Bun.revision.startsWith(pinned.split("+")[1] ?? pinned)) {
	console.error(
		`Bun ${revision} is not the pinned toolchain (${pinned}).\n` +
			"Put the canary from .github/actions/bootstrap/action.yml on PATH " +
			"(npm: @oven/bun-<platform>@1.4.5-canary.20261201.1).",
	);
	process.exit(1);
}
