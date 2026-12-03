# Portfolio agent guide

Read the relevant sections when working on the topics linked from [AGENTS.md](../AGENTS.md).

## Copy

- Location is a fact, not a selling point. Never describe Sohel as "based in
  Dhaka", "Dhaka-based", "an engineer in Dhaka", or "from Bangladesh" to
  introduce or position him. Keep the city and country out of headlines,
  eyebrows, taglines, role lines, bio openings, page titles, meta descriptions,
  project copy, and the README intro.
- Mention Dhaka or Bangladesh only where the passage is about his origin or
  where he lives (the story of how he started, a sentence such as "I live in
  Dhaka and work remotely"), or where a reader needs it as plain logistics: a
  résumé location field, a time zone, or a local-time clock. In those places
  state it without framing it as part of his professional identity.
- The same rule applies to any profile, bio, résumé, or social copy written
  from `docs/sohel-profile/`.
- Show the local time once, in the home contact section, where a visitor decides
  whether to write. The résumé Location field and the terminal `time` command
  may also state it. Don't add clocks or time-zone facts elsewhere.
- The home "Remote work" map shows where past and current teams were, drawn
  from home. Keep it about remote collaboration: no clock, and no headline or
  label that frames Dhaka as his professional identity. Add a team to
  `REMOTE_TEAMS` only when its location is confirmed in `docs/sohel-profile/`.
- Describe skills concretely (permissions, schema migrations, single sign-on)
  rather than with vague nouns such as "rules" or "boundaries".

## Styling

- Prefer Tailwind v4 utility classes, `@theme inline` tokens, and native
  opacity modifiers (`bg-ink/5`, `bg-surface-tint-5`, `shadow-card`) for
  layout, spacing, typography, colors, borders, radii, responsive grids, and
  simple hover/focus/data-state styling. Avoid long one-off arbitrary
  `[transition:...]`, `shadow-[...]`, or `bg-[color-mix(...)]` utilities that
  cannot deduplicate across components.
- Reserve `src/styles/*.css` (inside `@layer components`, except unlayered
  `@media print`) for theme and accent tokens, `@keyframes`, `animation-timeline`,
  `@starting-style`, multi-property custom-timed transitions, bespoke artwork
  gradients/shadows, CSS 3D/pointer-driven `calc(var(--...))` math, custom
  scrollbars, browser-specific pseudo-elements (`::details-content`,
  `::-webkit-*`, `:-webkit-autofill`), `:has(...)`/`@container` multi-child
  cascades, and `forced-colors` / `prefers-contrast` / `prefers-reduced-transparency`
  overrides.

## React Composition

- Follow Vercel's React composition patterns: avoid boolean prop proliferation
  (`compact`, `singleLine`, `primary`, `stack`, mode-switching enums) by
  creating explicit variant components or compound components (`Root`, `Item`,
  `Trigger`, `Handle`) backed by React context.
- Prefer `children` composition over render-prop functions (`children: (x) => ReactNode`)
  and lift shared state into provider components.
- Use React 19 idioms: pass `ref` as a regular prop (no `forwardRef`), render
  `<Context value={...}>` directly, and read context with `use(Context)`.

## Animation

- Tailwind v4 `translate-*`, `scale-*`, and `rotate-*` utilities emit the CSS
  longhand properties `translate`, `scale`, and `rotate`. A custom
  `transition-[...]` that lists only `transform` will not animate those
  properties. Include the matching longhands, or use `transition-transform`,
  which covers `transform`, `translate`, `scale`, and `rotate`. Check the
  generated or computed CSS for hover, active, focus, and data-state motion.
- Render Motion elements with `m` (`m.div`), not `motion`. The root
  `LazyMotion` loads `domMax` after hydration, so `motion.*` would put every
  feature back in the entry chunk.
- Keep Search and Appearance available after the document has loaded, even if
  the browser loses its connection before the visitor uses them. Preserve the
  focused trigger through activation and verify Escape returns focus.

## Performance and caching

- Keep public critical reads in route loaders so data and route chunks can load
  in parallel. Use intent preload on likely destinations and disable it on
  side-effecting routes and low-value links. Public loader freshness is bounded
  and applies only to published content.
- Keep view-only helpers private to their route so auto code splitting can
  remove them from the shared entry. Import static component CSS as a
  stylesheet so SSR can discover it and browsers can reuse it across routes.
  Generate Tailwind utilities from the full source tree. Verify emitted utility
  styles at desktop and mobile sizes if changing the scan configuration.
- Keep one published-content snapshot per router to deduplicate public loaders
  and intent preloads across routes. Seed it from SSR loader data and refresh
  the snapshot successfully before invalidating public matches. The Router
  retains its own per-route loader data for navigation.
  Keep owner queries, Access responses, drafts, and mutations out of shared
  caches and service-worker storage.
- The service worker handles offline navigation for public documents. Cache
  only the offline fallback. Bump its cache version when the fallback changes.
  Keep the service worker and manifest revalidatable.
- Run the pinned React Doctor PR scan with `--scope changed --base <base>`
  and `--blocking warning`. Reproduce suspected regressions before changing
  behavior. Preserve existing semantics and verify keyboard, reduced-motion,
  and responsive flows touched by fixes. Do not suppress findings to improve
  the score.
- Run `bun run perf` against a production preview. The Brotli targets are
  150 kB total JS, 50 kB route JS, and 20 kB first-view CSS. Existing routes
  above these targets use measured regression limits. Lower a limit when the
  payload shrinks and record any increase with measurements in the PR. Compare
  cold entry, filtering input latency, and warm navigation before changing the renderer.
  Keep the measured replay available on demand. Run the unthrottled browser
  smoke and PWA checks in regular CI.

- Compare cold Lighthouse navigations on the base and proposed production builds
  after changes to public rendering, styles, assets, or hydration. Keep the
  content, Chromium and Lighthouse versions, compression, and throttling the
  same. Audit affected routes from `/sitemap.xml` on mobile and desktop. Audit
  the full sitemap after changes to shared CSS, fonts, navigation, or hydration.
  Aim for 100 in every category. Save the reports and compare LCP, CLS, and total
  blocking time even when scores match. Repeat variable runs and record the
  observed range. See [Lighthouse setup](DEVELOPMENT.md#lighthouse).
- Keep first-view text and layout in SSR. Reserve space for media and
  client-rendered controls. Preload first-view fonts when late loading shifts
  layout. Keep CMS styles out of the public startup bundle. Cache fingerprinted
  build assets immutably and keep CSP and production origin checks enabled.
- When deferring code, check the first interaction and focus restoration. In the
  browser, check responsive layout, reduced motion, accessible names, and text
  contrast through animations and across themes. Inspect the console for
  hydration, CSP, and resource errors.

## Wisp

Wisp is a character, not a widget. Read [docs/wisp/README.md](wisp/README.md)
and its non-negotiables first, then the document it names for the change:
`character.md` for anything visible or audible, `guidelines.md` for rules,
budgets, and the regression checklist, `architecture.md` for the pipeline and
free-tier safeguards, and `cms.md` for settings.

- Sounds go through `session.chirp` or `session.react` (opt-in, CMS switches,
  `SoundGate`), fired from the same hook as the expression they voice.
- Settings the owner may tune go in `src/lib/wisp/settings.ts` (default, range,
  audience), the CMS editor, field labels, tests, and `docs/wisp/cms.md`.
  Missing values mean the default.
- The on-device voice is generated by `scripts/wisp-voice-assets.ts`, pinned
  by revision and checksum, and never committed or fetched before the first tap.
- Update `docs/wisp/` in the same change when behaviour, sounds, settings, or
  costs change.

## CI reliability

- Keep the full test suite as a merge gate. Diff selection is only early
  feedback. Config, dependencies, deleted files, runtime assets, and unknown
  imports must trigger a full run. Test selection by injecting a real
  regression in a dependency and verifying that its test fails.
- Use the pinned Bun canary for native lint, format, typecheck, and tests.
  Keep randomized module isolation, restore fake clocks and stubs, and give
  each D1 fixture its own ephemeral database. Do not retry failed tests or
  raise a timeout to make a check green.
- For the two-week audit, record each repaired failure in the PR as a caught
  regression or a change detector. Preserve authorization, privacy, migration,
  and concurrency coverage. Avoid assertions on tool serialization when a
  behavioral assertion expresses the same contract.
