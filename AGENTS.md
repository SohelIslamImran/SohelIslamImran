# Portfolio

TanStack Start (file-based routes, full-document SSR, streaming) on Cloudflare
Workers with D1 and R2. Bun only.

- Toolchain: the Bun canary pinned in `.github/actions/bootstrap/action.yml`.
  `scripts/ci/*` stop early on any other Bun.
- Repo rules are code: lint rules in `bunfig.toml` and checks in
  `src/repo-policy.test.ts`. Change a rule there, not in prose.
- Validate: `bun scripts/ci/checks.ts`, `bun scripts/ci/tests.ts`, `bun run build`.

Wisp (the voice companion, `src/components/wisp/`, `src/server/wisp/`):

- Design: Wisp is a little living light that inhabits the page, not an
  assistant in a box. It says what it is doing with its body, never with
  indicators or panels: face, mouth (driven by the real speech audio,
  `mouth.ts`), heartbeat and glow (`renderer.ts`) and the light it casts on
  the site (`habitat.ts`) follow its mood, its voice and the visitor's; each
  phase (waking, listening, hearing, thinking, speaking) has its own glow. No
  menus or button bars: it is controlled by gestures (tap, double tap to
  mute, hold for goodbye) and spoken commands (`lib/wisp/commands.ts`, matched
  locally, never an AI turn); keyboard users get the same controls as buttons
  that appear on focus. The only visible UI is the presence layer
  (`WispPresence.tsx`: optional captions, the microphone ask, typing, brief
  whispers), which `life.ts` moves with Wisp in the same frame. Each visit
  opens with a silent welcome (a first visit adds how to talk to it), and the
  first tap that opens its ears gets a spoken hello. Keep effects to transforms and opacity, quiet while the
  visitor reads, and honour reduced motion.
- On-device ears are Moonshine (default, most accurate) or Whistle (a third
  of the download), chosen in the CMS; the benchmark is in `lib/wisp/whistle.ts`.
- Which voice speaks is logged (`Wisp voice · …` in the console), shown on
  `.wisp[data-voice]`, and live at `?wisp-debug`.
- Architecture lives in docblocks; start at `session.ts`. Cost stays near $0:
  the on-device voice speaks for free, Workers AI runs within a D1 daily
  neuron budget, and free fallbacks (device ears, notes) cover the rest.
- HTML is served with COEP `credentialless` so the on-device voice gets
  threads: cross-origin subresources load without cookies, and an iframe
  would need its own COEP (CSP has `frame-src 'none'` today).
- The bot check is a self-hosted proof of work (`proof.ts`, `pass.server.ts`),
  keyed by `WISP_PASS_SECRET` or a key generated once into D1 `wisp_secret`.
- `vite dev` uses no AI unless `WISP_DEV_AI=1`. Dev builds record the voice
  timeline in `window.__wispTrace`. Chromium can test speech end to end with
  `--use-fake-device-for-media-stream --use-file-for-fake-audio-capture=<wav>`.
