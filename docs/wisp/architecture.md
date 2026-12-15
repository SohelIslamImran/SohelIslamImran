# Wisp architecture

How the pieces fit. This page is the map. Paths are relative to `src/`.

```
components/wisp/Wisp.tsx            static, tiny: settings at hydration, the stirring full stop, lazy boot after load
└─ WispCompanion.tsx                 React: canvas, hit button, presence layer; one controller
   └─ controller.ts                  glue: gestures, keys, intro, offers, whispers, commands
      ├─ life.ts  (WispLife)         body and behaviour: one requestAnimationFrame loop
      │  ├─ lib/wisp/creature.ts     springs, face, poses, acts, waves and slosh → shader uniforms
      │  ├─ lib/wisp/fireflies.ts    the fireflies: a small flock of springs it watches, chases and gulps
      │  ├─ renderer.ts              WebGL2: one fragment shader over one triangle
      │  ├─ stage.ts                 the live page: home dot, perches, clearance, hiding dots
      │  ├─ lib/wisp/perch.ts        where to sit, and when it may act (Attention)
      │  ├─ lib/wisp/locomotion.ts   hops, glides, throws (pure maths)
      │  ├─ lib/wisp/play.ts         petting, dizziness, tricks (pure rules)
      │  ├─ lib/wisp/spatial.ts      where its words go: the bubble's side and spot
      │  └─ habitat.ts               its light on the page: lantern, rings, motes
      ├─ session.ts (WispSession)    one conversation: microphone, turns, playback
      │  ├─ audio.ts, voice-chain.ts, speech-player.ts, mouth.ts, sounds.ts
      │  ├─ ears: server │ local-ears.ts (Moonshine or Whistle workers) │ browser-ears.ts
      │  ├─ voices: local-voice.ts (Pocket) │ studio, streamed │ device-voice.ts │ captions
      │  └─ link.ts                  bot-check pass, then the streamed turn request
      ├─ director.ts                 runs actions: pages, spotlights, perches, scroll, games
      ├─ lib/wisp/welcome.ts         the visit's welcome and spoken hello (its own chunk)
      │  ├─ lib/wisp/welcome-lines.ts    its words: openers, bodies, rare lines, spoken parts
      │  └─ lib/wisp/welcome-context.ts  what it reads: arrival, landing, clock, lines used
      ├─ visit.ts                    what this visit has seen and done, for each turn
      └─ soul-store.ts               what Wisp remembers about a returning visitor (their device only)

routes/api/wisp/{config,pass,turn}.ts → server/wisp/*.server.ts
```

## Loading

- `Wisp.tsx` is the only Wisp module imported statically (a repo-policy
  test keeps it that way). As soon as the page has hydrated it asks for the
  published settings (a few hundred bytes, at low priority), so they are
  back by the time the page has settled. A beat after `load` (120 ms, then
  an idle moment, at most 300 ms more) it starts Wisp, or at once when the
  visitor pokes the full stop. While the search palette is open the idle
  start waits, checking again every 300 ms, so building Wisp never competes
  with typing. Only if the settings say Wisp is on is its
  code fetched; with `appearance.home` on, the root gets
  `data-wisp-stirring` so the headline's full stop breathes while it loads.
- The renderer asks for `KHR_parallel_shader_compile`: the driver builds the
  shader on its own thread and the first frames poll for it, instead of
  blocking the page (about 20 ms on a desktop). A shader that fails to build
  hands over to the CSS body. Wisp takes the full stop's place on the first
  frame it can draw, and not while the headline is still rising in.
- `styles/wisp-home.css` is part of the page's own CSS: it styles the
  headline's full stop (`[data-wisp-home]`) from the first paint, and hides
  it while Wisp is out (`html[data-wisp-out]`).
- Heavy parts load only when needed: the voice detector and ears after the
  first tap (`ears.ts`), haptics only on touch devices. The on-device voice
  loads in the background as soon as Wisp is drawn if it is already in the
  device's cache; otherwise it downloads on the visitor's first sign of
  interest (a tap, focus, a pointer resting on Wisp), or at once on a plainly
  fast, unmetered connection (`arrivalDownloadAllowed`). Its speed test runs
  only while the tab is visible. The
  welcome's words (`lib/wisp/welcome.ts`) are fetched as Wisp appears,
  during the intro's delay.
- Measured on a production preview (cold, three runs each): Wisp was ready
  at about 620 ms on a desktop and 2.7 s on a phone profile (4× slower CPU,
  Fast 4G), 0.3 s sooner than before; first paint and hydration are
  unchanged. The client chunk is 190 kB (68 kB gzipped).

## The welcome

Every visit opens with a welcome, said aloud only where the browser already
allows sound and the on-device voice is ready (`controller.ts` `#sayWelcome`,
`session.announce`); otherwise it is silent and the first tap that opens the
ears gets a spoken hello. Both are composed on the device, instantly and for free,
by `lib/wisp/welcome.ts` (never the AI), from what
`lib/wisp/welcome-context.ts` gathers:

- **What it reads.** A first visit or a return (`wisp:met`), and from
  `soul-store.ts` the visit count, time away, a name the visitor offered,
  earlier conversations and the last case study they opened (noted from the
  page's headline). From `visit.ts`: the page (a case study by its title)
  and how the visitor arrived, by kind only (search, social, code host,
  another page here, nothing, elsewhere), worked out from the referrer's
  host and then dropped. Plus the visitor's clock, touch or mouse, theme,
  reduced motion, whether any ears can listen, and the CMS switches. None of
  it is sent; each turn's context carries only the name, visit count and
  hour, as before.
- **Grammar.** Weighted fragments in `welcome-lines.ts`: an opener ("Good
  evening.", "Psst.") and a body that fit the context and share no topic,
  or now and then a body alone. Rare lines take over for rare moments (the
  tenth visit, midnight, straight to a project from outside), each at most
  once in a while. The spoken intro pairs a hello (with Wisp's name for
  someone new) with one thing to ask or say, suggesting only commands the
  CMS allows. Lines stay under 100 characters, in Wisp's voice
  (`welcome.test.ts` checks every context).
- **Memory.** The keys of the last four lines of each kind live in
  `localStorage` (`wisp:welcome`): the last one's fragments never repeat,
  older ones are unlikely.
- **Body.** Each line carries up to two acts for `WispLife.perform` (a wave
  for hello, a bow as it introduces itself, a peek for a returning visitor,
  a blep for a joke). Under reduced motion it does one calm act and no
  sparkles. A first visit or a rare moment adds the director's sparkle pop.
- **Flow** (`controller.ts`): `#scheduleIntro` waits `introDelay`, flips,
  then shows the greeting as a thought; on a first visit the how-to follows.
  A tap, a scroll or a word ends it. `session.ts` asks the `hello` hook for
  the first line its ears open with (`LISTEN_FIRST`, which suggests no
  command, when there is none) and keeps it as `snapshot.hello`, so the
  presence layer can put the note on whose service hears the visitor beside
  that very line when the browser's own ears listen. CMS `proactive.intro`
  turns the welcome off, and `proactive.introLines` replaces the composed
  greeting with the owner's.

## The body and its frame

`WispLife` runs one `requestAnimationFrame` loop. Each frame it:

1. **Notices a jump** (`#noticeJump`): a scroll of more than 0.6 of the
   window between two frames (a jump link, a new page's scroll reset)
   starts a ride.
2. **Decides** (`#think`): perch, hop, float, follow the page, ride (a scroll
   faster than 1300 px/s), or play,
   rationed by `Attention`; between reads, a weighted idle act
   (`IDLE_ACTS`), never the same twice running. Reading the DOM is
   throttled, and clearance checks exit early.
3. **Moves** (`#stepMove`): the current `Move`. Asleep at home it measures
   the headline's full stop again only after a scroll, or every 0.25 s.
4. **Expresses** (`#express`): maps the conversation phase and mood to a face
   and a pose (`FACES` and `POSES` in `lib/wisp/creature.ts`), and sets the
   eyes' target, joy, brows, the heart rate, the ears (microphone open,
   input level), each phase's glow, sleep, the fireflies' company and the
   thinking drops; each syllable splashes the rim.
5. **Steps the body** (`Creature.step`): springs for size, squash and stretch
   at constant volume, lean, head cock (`cock`), the quizzical eye (`quiz`)
   and height (`stand`); the rim's three wave modes and the slosh driven by
   acceleration; the current act; blinks, breath and heartbeat; the
   fireflies. Acts can leave cues (a sneeze, a hiccup, a gulp) that
   `#voiceCues` turns into sounds.
6. **Draws** (`#draw`): reads the viewport once, then writes three
   transforms (canvas, hit button, presence layer) and the shader's
   uniforms. Nothing goes through React.

### Document space

The `.wisp` layer is absolutely positioned and as tall as the page
(`overflow: clip`). Wisp's feet are in document pixels, so it rides the page
as it scrolls with no per-scroll work. The canvas is a square 5.4 radii wide,
centred on the body; the shader draws everything in it per pixel: the
water's rim (three wave modes and a shiver, a drop's taper, a base that
flattens on a perch), the aurora and caustic web inside, the beating ember,
fizz, fireflies behind and in front of the glass, the face (eyes with lids,
catchlights and sparkles; happy arcs, squints and dizzy spirals; a mouth
with tongue, teeth and a cat's ω; blush), the ears' rim light, each phase's
glow, the thinking drops, zzz while it sleeps, the contact shadow and
caustic, and the waking gloss. Dark pages see smoked glass; light pages
see the colours of what it absorbs.

While Wisp rides the window (a `ride` move), the layer and the presence
layer are `position: fixed` (`data-ride`) and life writes viewport pixels in
the same frame, so it stays in view however fast the page moves; the
fireflies shift with the scroll so they keep up.

### Moves

A `Move` is one of:

- `rest`: perched at a spot, which is `home`, `line`, `edge`, `float` or
  `dot`.
- `fly`: a hop or glide from `lib/wisp/locomotion.ts`. With `grow` set, it
  reaches full size only on take-off.
- `ride`: held in the window while the page races past (a fling, a jump, a
  page change), its anchor clear of the dock; once the page has been still
  for a moment (0.32 s, 0.7 s after a page change) it hops to a perch near
  where it is.
- `float`: hovering at a margin anchor, re-picked after a scroll if it would
  cover something.
- `drag`, `fling`: in the visitor's hands, or thrown.

Life states are `asleep`, `waking`, `awake`, `homing` and `tucked` (shrunk
into a full stop on the page, in that text's ink).

### Where it sits (`stage.ts`)

- **Home:** the headline's full stop, measured with canvas text metrics, so
  asleep Wisp is that glyph: same size, baseline and ink.
- **Perches:** the end of each `main h1`–`h3`'s last line, and two spots on
  the top edge of each `[data-perch]`. `lib/wisp/perch.ts` scores them: a
  comfortable hop away, away from the pointer, not where it just was, and
  ahead of a scrolling visitor.
- **Clearance:** 3×3 samples under the footprint with `elementsFromPoint`.
  Text counts 1; links, controls, media, code and the dock count 3. A spot
  with any coverage is not a perch.
- **Floating:** with no perch, it hovers in a real margin (wider than 5
  radii). Without one it peeks in from the window's right edge, which is the
  usual case on a phone; while talking it stays fully on screen. It takes
  the first spot that covers nothing, or else the one that covers least.
- **Hiding dots:** for hide and seek, `hidingDots` finds full stops after a
  letter in `main`'s text that are on screen and in plain sight, away from
  controls and far from where Wisp is. It skips text that changes by itself
  or at a click (tab panels such as the stack trace's tour, live regions),
  inert or hidden text, and dots under something. While tucked, Wisp
  measures its dot again twice a second (`measureDot`) and follows the
  words if they move; if the dot goes (its text changes, it is hidden or
  covered) Wisp comes out.

### The presence layer (`WispPresence.tsx`)

Everything beside Wisp that isn't Wisp: captions, the visitor's heard words,
a silent thought, whispers ("Muted."), the microphone ask, the text box, and
the keyboard controls. `life.ts#placeBubble` moves the whole layer with Wisp
in the same frame (a transform, never transitioned) and writes `data-side`,
Wisp's centre (`--wisp-anchor-x/y`) and its two glow colours (`--wisp-a/b`).

- **Place** (`lib/wisp/spatial.ts#chooseBubbleSide`): a side of Wisp and a
  spot along it, covering as little of the page as it can. The headline
  (`h1`) weighs twice body text and controls nearly as much; touching the
  headline or the page's chrome at all costs extra. The bubble can slide
  along a side, and above or below Wisp it can move up to 96 px further away
  to clear the headline or a control. It keeps its spot while the caption
  lasts and Wisp stays put, moving only when the spot stops fitting, Wisp
  goes elsewhere, or the words grow by half (at most once a second).
- **Look** (`styles/wisp-presence.css`): each piece is a pebble of the same
  glass as Wisp. Elliptical superellipse corners (`corner-shape: squircle`,
  round corners elsewhere), rounder on the side facing Wisp; dense,
  blurred glass with a faint tint of Wisp's colours and a thin rim of its
  light, both strongest towards it. No tail or pointer. Pieces grow out of
  Wisp's side with a small liquid settle and sink back towards it as they
  fade; reduced motion only fades them, reduced transparency makes the
  glass solid, forced colours draw a plain bordered box.
- **Timing** (`lib/wisp/caption-timing.ts`): a caption stays while it is
  live (spoken, or the microphone ask), then holds
  for a reading time based on its length and fades. Heard aloud it holds
  1.5 s plus 0.18 s a word (2.5–8 s); muted, before the voice is on, or
  when no voice said it, 2.4 s plus 0.3 s a word (4–15 s). A new line
  replaces the old one at once. The visitor's words leave in 240 ms as the
  answer arrives; everything else fades over 560 ms.
- **Access:** the layer is never `display: none`. Two live regions (Wisp's
  line, and whispers) are always in the document, so every line is
  announced, captions or not, and none fade. The controls stay in the tab
  order and accessibility tree, out of sight until focus reaches them. On
  touch screens every control's hit area is at least 44 × 44 px.

## The conversation

`session.ts` owns one conversation. In short:

- **Turn-taking** is hands-free. The voice detector (`lib/wisp/vad.ts`, fed
  20 ms frames by the capture worklet in `audio.ts`) cuts each utterance, and
  only that audio is sent. On a short
  pause the turn is sent early (`speculative: true`) and its reply held; if
  the visitor carries on, that request is cancelled.
- **Barge-in** is soft. Wisp pauses and keeps its place. A backchannel
  ("mm-hmm") or noise resumes it; real words replace the reply.
- **Ears, in order:**
  1. The server: Whisper on Workers AI, then Groq's Whisper once that is spent.
  2. On-device ears: Whistle by default, or Moonshine, chosen in the CMS.
  3. The browser's own speech recognition.
     The visitor is always told whose service hears them.
- **Voices, in order:**
  1. The on-device voice: Pocket TTS in a worker. Capable devices download
     it once (about 80 MB), in the background (see above). A conversation
     keeps one voice: while Pocket is still far off (a download under way
     on a slow line) the studio voice takes it, if it is on; a sentence whose
     audio never comes is shown rather than read in another voice.
  2. The studio voice: Aura-2, streamed per sentence. It is off by default.
  3. The browser's speech synthesis.
  4. Captions paced by reading time.
     The current voice is logged as `Wisp voice · …`, shown on
     `.wisp[data-voice]`, and live at `?wisp-debug`.
- **Playback** (`speech-player.ts`) is per sentence, on the audio clock. A
  sentence starts only once it can play to the end; running dry is a pause,
  not an ending.
- **The mouth** (`mouth.ts`) reads the real output audio, so lips match
  every voice, including the on-device one.

## A turn on the server

`POST /api/wisp/turn` (`server/wisp/turn.server.ts`):

```
pass (bot check, while the body arrives) → rate limit (speculative turns on their own count)
  → published content ∥ up-front charge (one D1 batch that also reads the day's totals)
  → Whisper (if audio) → brain (streamed) → studio speech per sentence (if on)
```

- **Commands** (`lib/wisp/commands.ts`) never reach a model. A typed one runs
  on the device before any pass or request; a direct API caller still gets
  its transcript back. A spoken one costs only the listening, and the turn
  is refunded.
- **Brains** (`brains.server.ts`, [brain.md](brain.md)): Gemma on Workers AI,
  then free backups (Gemma on Google AI Studio and OpenRouter, then Groq's
  gpt-oss) when their keys are set and the CMS allows them. Each is held to
  a first-words deadline and rests after a refusal or stall. Then the
  device's own model (Chrome's Gemini Nano, from `notes.brief`), then Wisp's
  notes (`notes.server.ts`), which need no AI.
- **Knowledge and prompt** (`knowledge.server.ts`, `prompt.server.ts`) come
  from the published portfolio and the CMS. The case-study demos Wisp can
  point at come from `components/work/case-moments.ts`, the list the
  project page renders. The stable part is about 9k
  characters; each turn adds up to 3k characters of details matched to the
  question.
- **Replies** are spoken text with inline cues (`lib/wisp/markup.ts`):
  `{mood}` changes the face, and `[[show:contact-email]]`,
  `[[perch:contact-email]]`, `[[scroll:next]]` and `[[play:hide]]` become
  actions. `actions.server.ts` validates them: at most six per reply, one
  page change, one scroll, one game.
- **Budget** (`budget.server.ts`): each turn is charged a reserve before any
  model runs and settled after. See [costs.md](costs.md).
- **Bot check** (`lib/wisp/proof.ts`, `pass.server.ts`): a self-hosted proof
  of work, solved in a worker (`proof.worker.ts`), traded for a 30-minute
  pass.
- Nothing on the server logs what visitors say (a repo-policy test guards
  new server logging).

## Sounds

`life.ts` reports a reaction (`onReact(reaction, detail?)`) → `controller.ts`
passes it to `session.react` (and to `haptics.ts` on touch devices) →
`session.chirp` drops it unless the visitor has opted in and the CMS allows
it, adds the mood and whether Wisp is speaking → `audio.chirp` →
`WispSounds.play` (`sounds.ts`, its own lazily loaded chunk) asks the gate
(`lib/wisp/sound-gate.ts`: families, cooldowns, budgets), then `render`
builds the recipe's voices into a short-lived graph: layers → narrow stereo
panner → level → low-pass → master. Every node is released when its last
source ends. Faces changing go through `session.express`; conversation
moments call `session.chirp` directly.

`recipe(kind, strength)` is pure data, tested for length, range and level
(`sounds.test.ts`), and `render` is tested against a recording Web Audio
fake (no values the browser would reject, no clicks, nothing left
connected).

## Actions (`director.ts`)

Actions arrive as Wisp starts each sentence and run one after another:

| Action            | What happens                                                                                                                                             |
| ----------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `navigate`        | Opens a page (client-side navigation)                                                                                                                    |
| `show`            | Flies a loop round a `[data-wisp-target]` while a ring and soft spotlight pick it out                                                                    |
| `perch`           | Hops over and sits by it. On `contact-email` it becomes the dot in the address for a few seconds                                                         |
| `scroll`          | Top, bottom, or the next or previous section (`main section[id]`, `[data-wisp-section]`)                                                                 |
| `play` (`hide`)   | Hide and seek: it tucks into a full stop on screen and twinkles every 7 s. A tap finds it, and it laughs. With no full stop on screen it says so instead |
| `theme`, `accent` | Flips light and dark, or changes the accent                                                                                                              |
| `celebrate`       | Sparkles or confetti                                                                                                                                     |
| `hide`            | Tucks Wisp away, remembered on this device; a small tab brings it back                                                                                   |

Under reduced motion the flying and particles are skipped, and the
spotlight simply appears.

## Settings

`lib/wisp/settings.ts` defines every setting with its default and range.
The CMS edits them (`components/cms/sections/wisp-editor.tsx`, labels in
`components/cms/release/field-labels.ts`). A repo-policy test checks that
every setting has a label, a field and, where numeric, a range. The browser
gets a subset from `GET /api/wisp/config` (`settings.server.ts`).

## Dev hooks

Dev builds only:

- `window.__wisp`:
  - `state()`: life state, move, spot, pose, face and position.
  - `pose(name, seconds)`, `act(phase, level)`: play a pose, or a phase (with
    a voice level) without a conversation.
  - `perform(act)`: play an act (`wave`, `blep`, `wink`, `hum`, `sneeze`,
    `spin`, `shake`, `gulp`, `yawn`, `giggle`, `sparkle`, `bow`, …).
  - `wake()`, `goHome()`, `relocate()`, `celebrate()`.
- `window.__wispActions([{ kind: "play", game: "hide" }])`: runs actions
  exactly as a reply would.
- `window.__wispSession`: the live session.
- `window.__wispTrace`: the voice timeline the end-to-end checks read.
