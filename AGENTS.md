# Portfolio

This is a TanStack Start application with file-based TanStack Router routes,
full-document SSR, streaming, and a Cloudflare Workers runtime.

- Retrieve current Cloudflare documentation before changing Workers, D1, R2, or Access behavior.
- Run `bun run cf-typegen` after changing bindings in `wrangler.jsonc`.
- Keep public portfolio reads separate from owner-only draft and publishing actions.
- Never log Access JWTs, cookies, draft content, private media keys, or personal contract data.
- Keep D1 migrations explicit and versioned under `migrations/`.
- Keep server-only Cloudflare work in `.server.ts` modules or typed server
  functions; route loaders must remain safe to execute during hydration.
- Use Bun as the canonical package manager and keep `bun.lock` in sync with
  exact dependency versions.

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

## Validation

Run these before handoff:

```sh
bun run typecheck
bun run check
bun run test
bun run build
```

Use the in-app browser for visual, responsive, keyboard, and reduced-motion QA.
