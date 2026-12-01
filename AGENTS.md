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

## Lighthouse

- For changes to public rendering, styles, assets, or hydration, compare the
  base and proposed production builds with the same Lighthouse and Chromium
  versions, content, compression, and throttling. Use the local setup below
  to serve the built Worker and match production's Brotli delivery. Audit
  cold navigations with Lighthouse's default mobile settings and
  `--preset=desktop`. Keep production origin checks enabled.
- Audit the affected public HTML routes from `/sitemap.xml`. Include the full
  sitemap when changing shared CSS, fonts, navigation, or hydration. Aim for
  100 in every Lighthouse category on both devices. Save the reports and compare
  LCP, CLS, and total blocking time even when the rounded scores match. Repeat
  variable runs under the same conditions and report the range.
- Keep critical text and layout available in SSR. Reserve space for media and
  client-rendered controls, and preload fonts used in the first viewport when
  late font loading shifts the layout. Keep CMS styles out of the public
  startup bundle. Defer interaction-only code when the first interaction
  stays responsive and cancellable. Use immutable caching for fingerprinted
  build assets.
- Check first interaction and focus restoration when deferring code. Verify
  responsive layouts, reduced motion, accessible names, and text contrast
  throughout animations and across themes. Check the console for hydration,
  CSP, and resource errors. Keep CSP protections enabled.

From the repository root, build and start the local Worker against the migrated
database.

```sh
bun run db:migrate
bun run build
bunx wrangler dev --config dist/server/wrangler.json \
  --persist-to "$PWD/.wrangler/state" --ip 127.0.0.1 --port 4173 \
  --infer-origin-from-routes=false --var ENVIRONMENT:development --var OWNER_EMAIL:
```

In another terminal, start the Brotli proxy with
`node scripts/lighthouse-proxy.mjs`. Audit `http://127.0.0.1:4174` with
Chrome or Chromium installed. The Worker flags keep analytics on the local
origin and the preview signed out of owner routes.

```sh
bunx lighthouse@13.6.0 http://127.0.0.1:4174/ --output=html --output-path=./home-mobile.html
bunx lighthouse@13.6.0 http://127.0.0.1:4174/ --preset=desktop --output=html --output-path=./home-desktop.html
```
