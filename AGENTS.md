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

## Wisp (the site companion)

Wisp is a character, not a widget. Before changing anything under
`src/*/wisp/`, the Wisp CMS section, or `/api/wisp/*`, read `docs/wisp/README.md`
and the documents it points to: `character.md` for anything visible or audible,
`guidelines.md` for rules, performance budgets, and the regression checklist,
`architecture.md` for the turn pipeline and free-tier safeguards, and `cms.md`
for settings.

- Wisp is Sohel's companion, never Sohel. It states facts only from published
  content and the owner's CMS knowledge, and never says "I can't help with
  that". Keep its identity, look, and core prompt rules in code; the CMS tunes
  delivery, not identity.
- No sound and no microphone before the visitor taps Wisp. Proactive moments
  are silent. Sounds go through `session.chirp` or `session.react`, which hold
  the opt-in, the CMS switches, and `SoundGate` (cooldowns, a shared budget,
  quiet while speaking). Fire a sound from the same hook as the expression it
  voices.
- Never log or store transcripts, questions, replies, audio, or the private
  settings (`wisp.personality.guidance`, `wisp.knowledge`, `wisp.limits`).
  Keep them out of public content and `/api/wisp/config`.
- Keep it free: every model call goes through the Turnstile pass, the rate
  limits, the settings check, and the D1 neuron budget, capped at 9,500 neurons
  a day whatever the CMS says. No paid services, external keys, or always-on
  connections.
- Behaviour the owner may want to tune belongs in `wisp.*` settings: add it in
  `src/lib/wisp/settings.ts` (default, range, audience), the CMS editor, the
  field labels, tests, and `docs/wisp/cms.md`. Missing values must mean the
  default; booleans that default to on use `SwitchField optional={false}`.
- The on-device voice (Pocket TTS, CC BY 4.0) is generated into
  `public/wisp-voice/` by `scripts/wisp-voice-assets.ts`: never commit it, keep
  its files pinned by revision and checksum, and fetch nothing of it before the
  visitor's first tap. Keep the Kyutai credit in the CMS and `ATTRIBUTION.txt`.
- Keep Wisp lazy and light: it loads after the page is idle, pauses when the tab
  is hidden, honours `prefers-reduced-motion`, and stays within the budgets in
  `docs/wisp/guidelines.md`.
- Update `docs/wisp/` in the same change when behaviour, sounds, settings, or
  costs change.

## Validation

Run these before handoff:

```sh
bun run typecheck
bun run check
bun run test
bun run build
```

Use the in-app browser for visual, responsive, keyboard, and reduced-motion QA.
