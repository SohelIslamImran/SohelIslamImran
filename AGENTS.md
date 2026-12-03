# Portfolio

TanStack Start, file-based TanStack Router, full-document SSR and streaming,
deployed on Cloudflare Workers.

## Brief

- Use Bun and keep exact dependency pins and `bun.lock` in sync.
- Separate published reads from owner-only drafts and writes. Keep private data
  out of public caches and service-worker storage. Never log Access JWTs,
  cookies, drafts, private media keys, or personal contract data.
- Read current Cloudflare docs before changing Workers, D1, R2, or Access. Use
  versioned D1 migrations and run `bun run cf-typegen` after editing bindings.
- Keep server-only code in `.server.ts` modules or typed server functions.
  Route loaders must remain safe during hydration.
- Preserve existing UI, keyboard behavior, reduced motion, and responsiveness.
  Keep the full suite as a merge gate.

## Read as needed

- [Copy and profile rules](docs/AGENT-GUIDE.md#copy) before writing public copy,
  including location, local time, and the remote-work map.
- [Styling](docs/AGENT-GUIDE.md#styling), [React composition](docs/AGENT-GUIDE.md#react-composition),
  and [animation](docs/AGENT-GUIDE.md#animation) before changing UI or motion.
- [Performance and caching](docs/AGENT-GUIDE.md#performance-and-caching) before
  changing routes, loading, offline behavior, asset budgets, or React Doctor.
- [Lighthouse guide](docs/DEVELOPMENT.md#lighthouse) for running mobile and
  desktop audits against a local production build.
- [Wisp](docs/AGENT-GUIDE.md#wisp) before changing the site companion
  (`src/*/wisp/`, its CMS section, or `/api/wisp/*`).
- [CI reliability](docs/AGENT-GUIDE.md#ci-reliability) before changing tests or
  workflows. See [Development](docs/DEVELOPMENT.md) for commands and architecture.

## Validation

```sh
bun scripts/ci/checks.ts
bun scripts/ci/tests.ts
bun run build
```

Use the in-app browser for visual, responsive, keyboard, and reduced-motion QA
when changing browser behavior or appearance.
