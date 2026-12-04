# Portfolio development

`sohelislamimran.com` is a TanStack Start application with file-based routes, full-document SSR, streaming boundaries, and a Cloudflare Workers runtime. Public pages read one published D1 document. The owner CMS keeps drafts, published revisions, and optional media metadata behind a separate server boundary.

## Routes and filters

| Path              | Purpose                                                                                                                                            |
| ----------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| `/`               | Home page with the published hero, selected work, career timeline, capabilities, background, and contact sections.                                 |
| `/work`           | Work index with the `group` search parameter set to `all`, `product`, `open-source`, or `experiment`.                                              |
| `/work/$slug`     | Project detail page for a published project slug (file `src/routes/work_.$slug.tsx`, not nested under `/work`). Unknown slugs return `notFound()`. |
| `/story`          | Long-form story with chapter anchors, progress navigation, and the published source link.                                                          |
| `/field-notes`    | Public travel journal. Only entries with `visibility: "public"` are shown.                                                                         |
| `/resume`         | Web résumé and print/PDF view.                                                                                                                     |
| `/links`          | Curated directory with the `kind` search parameter set to `all`, `social`, `contact`, `work`, `story`, or `other`.                                 |
| `/links/:linkId`  | Published link redirect. Unknown IDs use the shared not-found state.                                                                               |
| `/cms`            | Owner-only editor. The public host redirects here; the CMS host serves the editor.                                                                 |
| `/resume/edit`    | Compatibility redirect to the CMS host.                                                                                                            |
| `/media/:assetId` | Published R2 media when the optional `MEDIA` binding exists.                                                                                       |

The app also serves `robots.txt`, `sitemap.xml`, and `rss.xml`. Public routes provide canonical URLs, Open Graph and Twitter metadata, and JSON-LD. CMS and redirect responses are marked private and no-store, with no-index directives.

Work and links filters are URL-backed. Their Zod schemas replace unknown values with `all`. Filter changes replace the search string without resetting scroll, and the components provide keyboard movement across the visible controls. Work groups projects into product systems, open source, and experiments. The link directory is a curated set based on the verified public profiles, plus the site's story, field-notes, and email destinations; it is not a claim that the list covers every account.

## Content and publishing

The content contract is schema version 3. `src/content/initial.ts` is the safe public seed used when no D1 binding is available or when the blank bootstrap document is read. Applying `0001`, `0002`, and `0003` to an empty database leaves a revision-one document whose JSON still declares `schemaVersion: 2` with empty collections and a blank hero title, so that row is treated as the bootstrap document and hydrated with the seed. A configured database whose document carries owner collections, an unsupported or fractional schema version, or any other malformed JSON is an error rather than a silent seed fallback.

The D1 document stores draft JSON, published JSON, revision numbers, update timestamps, and the actors responsible for changes. Public loaders call the published-content path. The public conversion step removes private travel entries and clears media object keys before the document reaches SSR. `identity.email` is the canonical public email source; the home CTA, résumé CTA, and structured data use it, so public email copy must not be derived from `contact.email`.

The CMS provides:

- structured controls for the site, identity, hero, and contact fields;
- a complete JSON editor for collections and fields without a dedicated control;
- inline validation errors and disabled actions while the document is invalid or a mutation is pending;
- explicit save and publish actions with optimistic revision checks;
- a local revert action and a navigation blocker for unsaved edits;
- an optional image upload flow that requires alt text and keeps new objects draft-only.

Kuno copy stays generalized. Do not publish private repositories, customer details, internal measurements, credentials, or confidential implementation details. Only the public personal profiles recorded in `docs/sohel-profile/identity.md` should be used as profile destinations. Volatile metrics must keep their measurement date or period in the label.

## Local development

Use Bun and copy the example environment file without committing it:

```sh
bun install
cp .dev.vars.example .dev.vars
bun dev
```

`bun dev` applies pending migrations to the local D1 database before starting Vite. The equivalent explicit migration command is:

```sh
bun run db:migrate
```

The `shadcn` package is a development dependency. It is the component authoring CLI behind `components.json` and is never imported by application or Worker code, so it stays out of `dependencies` and out of the deployed bundle. Regenerate `bun.lock` with `bun install --lockfile-only` after any dependency change.

The local CMS can bypass Access only when `ENVIRONMENT=development`, `OWNER_EMAIL` is set, and the request hostname is loopback. Production CMS reads and mutations require a valid Access assertion and the server-side owner checks. Do not put Access tokens, cookies, draft content, or private media keys in logs or commits.

## Cloudflare configuration

`wrangler.jsonc` defines the `portfolio` Worker, the `DB` binding for `portfolio-content-production`, the three configured hostnames, and the public variables `APP_ORIGIN`, `CMS_ORIGIN`, `OWNER_EMAIL`, and `ENVIRONMENT`. It keeps `workers.dev` and preview URLs disabled. The R2 binding is intentionally commented out; the current checkout uses static images and does not require R2.

The repository contains explicit migrations under `migrations/`:

- `0001_initial.sql`
- `0002_profile_links.sql`
- `0003_project_categories.sql`
- `0004_analytics.sql`
- `0005_wisp_usage.sql`
- `0006_query_indexes.sql`

The production migration command is:

```sh
bunx wrangler d1 migrations apply portfolio-content-production --remote
```

Workers Builds runs this automatically before each deploy of `main` (see [Deploys](CLOUDFLARE.md#deploys)). Running it by hand is still useful to apply a migration ahead of a merge. Confirm the target account and inspect the command output before deploying. This checkout does not establish the remote Worker, D1, Access, DNS, or migration state.

Cloudflare Access must protect the CMS hostname in production. Set `ACCESS_TEAM_DOMAIN` and `ACCESS_AUDIENCE` as Worker secrets after the Access application exists:

```sh
bunx wrangler secret put ACCESS_TEAM_DOMAIN
bunx wrangler secret put ACCESS_AUDIENCE
```

The Worker verifies the Access assertion, owner allowlist, request origin, and CSRF token. `/resume/edit` and the public `/cms` path redirect to the CMS hostname. R2 can be enabled later by adding the binding to `wrangler.jsonc` and running `bun run cf-typegen`; do not infer remote bucket state from the commented configuration.

## Print and motion

`/resume` renders a `Print / save PDF` action. The print stylesheet uses A4 with 10mm margins, hides the shared header, footer, skip link, route scene, filters, CMS, and résumé actions, and preserves a compact two-column layout with a 30mm portrait. It disables transforms, transitions, filters, and motion in the résumé subtree. Measure the final page count and PDF appearance in a browser before release.

The root uses `MotionConfig reducedMotion="user"`. Tailwind v4 transform utilities are transitioned with the matching `transform`, `translate`, `scale`, and `rotate` longhands. Browser checks for responsive layout, keyboard behavior, reduced motion, contrast, and print output remain separate from static checks.

## Canonical checks

Run all four checks before handoff:

```sh
bun scripts/ci/checks.ts
bun scripts/ci/tests.ts
bun run build
```

The static command runs native Bun lint, formatting, and TypeScript checks in parallel.

### Renderer and performance

React DOM is the default. Build the browser-only Redact candidate with
`PORTFOLIO_RENDERER=redact bun run build`. Both builds use React Compiler 1.0.0
and the same React DOM server renderer. Cloudflare Workers Builds installs the
stable Bun release pinned in `package.json`. For native lint, formatting,
typechecking, and tests, use the Bun canary pinned in
[`.github/actions/bootstrap/action.yml`](../.github/actions/bootstrap/action.yml).

To measure a production build, install Chromium with
`bun run playwright install chromium`, run `bun run db:migrate`, and start
`bun run preview --host 127.0.0.1 --port 4173`. Run
`PERF_TRACE=/tmp/cold-entry.zip bun run perf` in another terminal. Repeat with
the other renderer from the same revision and compare the home p75 readings.
The replay uses the published seed and independent Chromium contexts with 4×
CPU throttling. The usable-content measurement ends when the search input can
accept input. The input measurement uses Event Timing during palette filtering.
The warm-navigation measurement covers a repeat trip from Home to Work, from
click to the first animation frame with the visible Work route in the DOM.
Compare repeated samples on the same machine and with the same motion
preference. To run the measured replay in GitHub Actions, dispatch
**Portfolio performance profile** on the branch you want to measure. GitHub makes the
dispatch control available once the workflow is on the default branch.

Budgets apply to the union of same-origin JS and CSS requested before the first
interaction, assets referenced by the document, and static Vite manifest
dependencies. The root loads Motion features after hydration on every route, so
the replay includes their manifest closure even if fonts finish first.
Route-specific JS excludes the entry's static dependency closure.
CSS includes the emitted stylesheets and inline style blocks. Each external
asset is compressed once with Brotli quality 11 for accounting.

Run `node scripts/analyze-bundle.mjs` to write `.ci/bundle-analysis.json`.
Pass an output path and an installed comparison checkout as the first and
second arguments to profile another revision. Compare asset Brotli bytes across
builds. Per-module rendered bytes locate what Rolldown retained in the static
entry before minification and compression. Use `bun run perf` for route totals.
Keep view-only exports out of route definition files so auto code splitting
can move the views and their dependencies out of the shared entry.

For one interaction in a production preview, run
`bun run react-doctor scan "$PREVIEW_URL" --trace-out interaction.json.gz`.
Reproduce the interaction once, then press Enter to stop recording.

Ten percent of eligible public documents report LCP, INP, and CLS through the
first-party analytics collector. Worker logs contain the metric, value,
document route template, build commit, and a coarse element type. Analytics
opt-out and Do Not Track apply. Review each release's field p75 against LCP
≤ 2.5 s, INP ≤ 200 ms, and CLS ≤ 0.1. The separate warm-navigation target
is ≤ 200 ms in the browser replay.

Public route loaders share one published snapshot per Start router with a
30-second freshness window. The browser seeds it from SSR loader data so the
portfolio is serialized once. A single pending read serves concurrent loaders
and intent preloads. TanStack Router retains per-route loader results and runs
stale loaders in the background. After reconnecting, returning to a stale tab,
or restoring a stale page from the back-forward cache, the app refreshes the
snapshot before invalidating public matches. Failed background reads leave the
page visible. Warm route loads can use the last published snapshot when a
refresh fails. The published RPC reads D1 when called. Owner routes have their
own cache and mutation lifecycle.

Successful public document responses can be shared at the edge for up to 30
seconds and must be revalidated by the browser. A publish is visible to the
next uncached read. Tabs and edge caches refresh within their respective
freshness windows as visitors return or navigate. This policy does not depend
on a Workers Cache binding or a global purge. The service worker keeps a standalone offline fallback in Cache Storage. It does not cache live HTML, media, or API responses.

Run `bun run test:pwa` against the production preview to check installation,
keyboard navigation from the hydrated snapshot, offline fallback, and recovery.

### Lighthouse

Run these commands from the repository root to serve the built Worker with the
published seed data and Brotli delivery. The loopback origin keeps analytics
local and an empty owner email keeps the preview signed out of the CMS.

```sh
bun run db:migrate
bun run build
bunx wrangler dev --config dist/server/wrangler.json \
  --persist-to "$PWD/.wrangler/state" --ip 127.0.0.1 --port 4173 \
  --infer-origin-from-routes=false --var ENVIRONMENT:development --var OWNER_EMAIL:
```

Start `node scripts/lighthouse-proxy.mjs` in a second terminal. With Chrome or
Chromium installed, repeat these commands for each affected sitemap route and
each revision. Give each report its own output path.

```sh
bunx lighthouse@13.6.0 http://127.0.0.1:4174/ --output=html --output-path=./home-mobile.html
bunx lighthouse@13.6.0 http://127.0.0.1:4174/ --preset=desktop --output=html --output-path=./home-desktop.html
```

### CI execution

The workflow checks types, lint, and formatting in one job while the test,
React Doctor, and production jobs run independently. The production job builds
once and reuses the preview to check PWA behavior, all seven public routes,
Search, and navigation. The smoke replay runs without CPU throttling or Brotli
measurement. The on-demand workflow runs the measured replay and enforces the
asset limits. Hosted setup and job timings are reported as warnings because
cache and runner variance can exceed the targets even when checks pass. Test,
scan, build, and browser failures still fail CI. CI caches successful React
Compiler transforms by source, module ID and type, toolchain, and compiler
configuration. Native
Bun test workers use module isolation, randomized execution, and the timings
recorded by the most recent main run. One CI shard uses all four hosted Linux
cores. Each file in the shard must appear in the observed timing record.

On a PR, selection follows the reverse graph of static source imports. Lockfile,
dependency, configuration, CSS, JSON, deletion, and unknown runtime changes run
everything. Markdown edits and additions select no unit tests. The full check
still runs on every PR for repositories without a merge queue. Only set
`PORTFOLIO_MERGE_QUEUE=enabled` after configuring a queue that requires the
full test check on merge-group commits.

Install the project hk hooks with `hk install` using the pinned Bun canary on your
PATH. Pre-commit formats and lints staged files. Pre-push shares the static
full unit-test, and changed-code React Doctor commands with CI. Production browser and deployment-runtime
checks run on the Linux runner.
