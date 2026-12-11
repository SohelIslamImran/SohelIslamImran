# Portfolio

TanStack Start (file-based routes, full-document SSR, streaming) on Cloudflare
Workers with D1 and R2. Bun only.

- Toolchain: the Bun canary pinned in `.github/actions/bootstrap/action.yml`.
  `scripts/ci/*` stop early on any other Bun.
- Repo rules are code: lint rules in `bunfig.toml` and checks in
  `src/repo-policy.test.ts`. Change a rule there, not in prose.
- Avoid comments. Names, types, and structure carry the meaning. Do not add
  comments, docblocks, or commented-out code. Keep a comment only when a tool
  requires it (`@vite-ignore`, `@ts-expect-error`, `@ts-nocheck`,
  `react-doctor-disable`). `src/routeTree.gen.ts` is generated,
  and an applied D1 migration is left as it was applied.
- Validate: `bun scripts/ci/checks.ts`, `bun scripts/ci/tests.ts`, `bun run build`.

Wisp is the voice companion: the headline's full stop, alive, a drop of living
water with a face that lives on the page's typography and is controlled by
gestures and speech, never menus or panels. Its code is in
`src/components/wisp/`, `src/server/wisp/` and `src/lib/wisp/`. Read the docs
before changing it, and update them when its behaviour changes:

- `docs/wisp/README.md`: character, the visit, body, controls, standards,
  page markup.
- `docs/wisp/architecture.md`: modules, the frame loop, the voice pipeline,
  the turn, actions.
- `docs/wisp/costs.md`: cost and the budget.
- `docs/wisp/brain.md`: where answers come from.
- `docs/wisp/validation.md`: how to check a change, dev hooks.

Rules the docs do not spell out:

- Its words are joined to Wisp by a thought bubble's trail of three small
  drops (owner's request), and change side by sinking in and welling up,
  never gliding across its face.
- Wisp never says its brain is off.
- HTML is served with COEP `credentialless` so the on-device voice gets
  threads: cross-origin subresources load without cookies, and an iframe
  would need its own COEP (CSP has `frame-src 'none'` today).
- The bot check is keyed by `WISP_PASS_SECRET` or a key generated once into
  D1 `wisp_secret`.
