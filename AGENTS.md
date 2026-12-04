# Portfolio

TanStack Start (file-based routes, full-document SSR, streaming) on Cloudflare
Workers with D1 and R2. Bun only.

- Toolchain: the Bun canary pinned in `.github/actions/bootstrap/action.yml`.
  `scripts/ci/*` stop early on any other Bun.
- Repo rules are code: lint rules in `bunfig.toml` and checks in
  `src/repo-policy.test.ts`. Change a rule there, not in prose.
- Validate: `bun scripts/ci/checks.ts`, `bun scripts/ci/tests.ts`, `bun run build`.
