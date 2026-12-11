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
  `oxlint-disable`, `eslint-disable`, `react-doctor-disable`). `src/routeTree.gen.ts` is generated,
  and an applied D1 migration is left as it was applied.
- Validate: `bun scripts/ci/checks.ts`, `bun scripts/ci/tests.ts`, `bun run build`.

Wisp (the voice companion, `src/components/wisp/`, `src/server/wisp/`; the
standards, architecture, costs and checks are in `docs/wisp/README.md`):

- Design: Wisp is the full stop at the end of the headline, alive: a drop of
  living water with a face that inhabits the page, not an assistant in a box.
  An aurora drifts inside it, it sloshes and ripples as it moves, a few
  fireflies keep it company (`lib/wisp/fireflies.ts`), and between reads it
  does small acts of its own (a blep, a wink, a hum, a sneeze). No
  tail, rings, panels or indicators: its body says what it is doing
  (`lib/wisp/creature.ts`, drawn by `renderer.ts`). Light gathers inside its
  rim while the microphone is open, it tilts its head to listen, two drops
  bud beside it while a reply is coming, its mouth follows the real speech
  audio (`mouth.ts`), it stretches tall when startled and cocks its head with
  one eye raised when curious. Each phase (waking, listening, hearing,
  thinking, speaking) glows in its own colours, and its light falls on the
  page (`habitat.ts`).
- It lives on the page's typography, in document space (`life.ts`,
  `stage.ts`, `lib/wisp/perch.ts`). Asleep it is the headline's `.`
  (`[data-wisp-home]`, measured from the font; `html[data-wisp-out]` hides the
  glyph while Wisp is out). Awake it perches at heading ends and on
  `[data-perch]` card edges. It never covers text, controls, media or the
  dock: it hovers in a margin, and on a phone peeks in from the window's edge.
  On a fast scroll or a new page it rides the window (fixed, in view), then
  perches. Its words keep off the headline and controls (`lib/wisp/spatial.ts`).
- No menus or button bars. It is controlled by gestures (tap, double tap to
  mute, hold for goodbye) and spoken commands (`lib/wisp/commands.ts`, matched
  locally, never an AI turn). Keyboard users get the same controls as buttons
  that appear on focus. The only visible UI is the presence layer
  (`WispPresence.tsx`: optional captions, the microphone ask, typing, brief
  whispers), which `life.ts` moves with Wisp in the same frame. Its words
  are joined to Wisp by a thought bubble's trail of three small drops
  (owner's request), and change side by sinking in and welling up, never
  gliding across its face.
- Each visit opens with a welcome composed on the device for that visit
  (`lib/wisp/welcome.ts`; a first visit adds how to talk to it). It is said
  aloud only where the browser already allows sound (`probeAutoplay`) and
  Wisp's own voice is ready; otherwise it is silent, and the first tap that
  opens its ears gets a spoken hello (none if the welcome was heard).
- Loading: the head script asks for the settings first thing
  (`wispBootScript`) and, when Wisp sleeps on the page, sets the round full
  stop gathering itself (`html[data-wisp-stirring]`) from the first paint.
  Wisp starts a beat after `load` (at most 0.9 s after hydration); its code
  is never fetched when the CMS has it off. While it loads the dot breathes, and once drawn the fireflies
  gather in as its voice loads (`life.ts` `#stepGather`). The shader builds
  off the main thread where it can, and Wisp takes the full stop only once
  the headline has risen in.
- The on-device voice loads from the device's cache at once; a voice not
  yet downloaded waits for interest (a tap, focus, a resting pointer)
  unless the connection is plainly fast and unmetered
  (`arrivalDownloadAllowed`). One voice per conversation: Wisp's own once
  it is near, the studio voice when it is far off, never switching mid-reply.
- Keep effects to transforms and opacity, quiet while the visitor reads, and
  honour reduced motion.
- Replies and commands act on the site through `director.ts`: open a page,
  spotlight a `[data-wisp-target]`, perch by something (on the contact email
  it becomes the address's dot), scroll, or play hide and seek (it tucks into
  a full stop somewhere on the page, and a tap finds it).
- On-device ears are Whistle (default: a third of the download, and far
  better with accents) or Moonshine (a little better with native English),
  chosen in the CMS; the benchmarks are in `lib/wisp/whistle.ts`. The
  server's Whisper hears with the conversation as context
  (`listeningPrompt`), and the browser's recognizer is told the visitor's
  English (`listen-locale.ts`).
- Which voice speaks is logged (`Wisp voice · …` in the console), shown on
  `.wisp[data-voice]`, and live at `?wisp-debug`.
- Architecture lives in `docs/wisp/architecture.md`. Cost stays near $0:
  the on-device voice speaks for free, Workers AI runs within a D1 daily
  neuron budget, and free fallbacks (device ears, notes) cover the rest.
- Brains (`brains.server.ts`, `docs/wisp/brain.md`): Gemma on Workers AI,
  then free backups (AI Studio and OpenRouter Gemma, Groq gpt-oss; keys as
  Worker secrets), each with a first-words deadline and a rest after a
  refusal or stall. Then Chrome's built-in Gemini Nano when already on the
  device (`device-brain.ts`, from `notes.brief`; never downloads it), then
  the notes. Wisp never says its brain is off.
- HTML is served with COEP `credentialless` so the on-device voice gets
  threads: cross-origin subresources load without cookies, and an iframe
  would need its own COEP (CSP has `frame-src 'none'` today).
- The bot check is a self-hosted proof of work (`proof.ts`, `pass.server.ts`),
  keyed by `WISP_PASS_SECRET` or a key generated once into D1 `wisp_secret`.
- `vite dev` uses no AI unless `WISP_DEV_AI=1`. Dev builds record the voice
  timeline in `window.__wispTrace`. They also expose `window.__wisp` (`state`,
  `pose`, `act(phase, level)` to play a phase without a conversation,
  `relocate`, `goHome`), `__wispActions([...])` (run a reply's actions) and
  `__wispSession`. Chromium can test speech end to end with
  `--use-fake-device-for-media-stream --use-file-for-fake-audio-capture=<wav>`.
