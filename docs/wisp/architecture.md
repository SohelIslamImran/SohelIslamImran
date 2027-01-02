# Wisp architecture

How the pieces fit. This page is the map. Paths are relative to `src/`.

```
components/wisp/Wisp.tsx            static, tiny: settings at hydration, the stirring full stop, lazy boot after load
└─ WispCompanion.tsx                 React: canvas, hit button, presence layer; one controller
   └─ controller.ts                  glue: gestures, keys, intro, offers, whispers, commands
      ├─ life.ts  (WispLife)         body and behaviour: one requestAnimationFrame loop
      │  ├─ lib/wisp/creature.ts     springs, face, poses, acts, waves and slosh → shader uniforms
      │  ├─ lib/wisp/echo.ts         short gesture memory, light drawing and four-note song
      │  ├─ lib/wisp/fireflies.ts    the fireflies: a small flock of springs it watches, chases and gulps
      │  ├─ renderer.ts              WebGL2: one fragment shader over one triangle
      │  ├─ stage.ts                 the live page: home dot, perches, clearance, hiding dots
      │  ├─ lib/wisp/perch.ts        where to sit, and when it may act (Attention)
      │  ├─ lib/wisp/locomotion.ts   hops, glides, throws (pure maths)
      │  ├─ lib/wisp/play.ts         petting, dizziness, tricks (pure rules)
      │  ├─ lib/wisp/spatial.ts      where its words go: the bubble's side and spot
      │  └─ habitat.ts               its light on the page: lantern, rings, motes and fireflies (they fade over text)
      ├─ session.ts (WispSession)    one conversation: microphone, turns, playback
      │  ├─ audio.ts, voice-chain.ts, speech-player.ts, mouth.ts, sounds.ts
      │  ├─ ears: server │ local-ears.ts (Moonshine, Whistle or Kirinki workers) │ browser-ears.ts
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

The head starts the public configuration request. On hydration Wisp
loads the enabled companion immediately, independently of the window load
event and idle callbacks. The headline's breathing ink dot remains in
place until the real renderer takes over the settled glyph. Gathering,
the gloss sweep and the hop use their own animation timing. The voice
model's download speed cannot delay the entrance.

The first frame starts preparation of speech, sounds and the device model
availability check. Desktop connections without a reported slow link, data
saving or cellular connection can warm Pocket and the standard recognition
models. The larger Kirinki download and mobile downloads have stricter
connection checks. Cached models can be reused. A deferred load resumes
on interest. Warming never opens the microphone. The fill tracks the
slower active speech download and eases as the engines start.

The WASM-only ONNX Runtime entry ships under the filename Pocket expects
in an immutable directory suffixed with `-wasm`. It imports the matching
threaded module and binary. The asset script checks the entry point even
when all model assets are cached. This avoids an accidental dependency on
the JSEP runtime and its larger binary.

## The welcome

The visit begins with a silent gesture. The welcome is visible only with
captions enabled. Sound requires visitor interaction. The spoken hello
follows microphone permission. Both greetings are composed on the device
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

`WispLife` runs one `requestAnimationFrame` loop. With reduced motion, while
Wisp rests or floats with the microphone closed, no pointer near and no
scroll, the next frame waits 125 ms (`REST_FRAME_MS`): at rest it does not
breathe, ripple or sparkle, and what is left (blinks, a change of expression
only after a press, a pointer or speech, and a colour that eases over
seconds) 8 frames a second carries; speech, a
press, a pointer or a scroll bring back every frame. Each
frame it:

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

In a `carry` move Wisp follows a mark the page is moving
(`[data-wisp-carry]`, [page markup](README.md#page-markup-wisp-reads)). It
never starts while Wisp is talking or under reduced motion, and any drag,
turn, tuck or fast scroll ends it. The page then shows its own mark again.

While Wisp rides the window (a `ride` move), the layer and the presence
layer are `position: fixed` (`data-ride`) and life writes viewport pixels in
the same frame, so it stays in view however fast the page moves; the
fireflies shift with the scroll so they keep up.

### Imitation

The face, tilt and rim light carry Wisp's reactions. The body stays a
single drop. The same shader pass draws the two little faces from a
sneeze and the line above its head.

While awake and out of conversation, Wisp notices a curved stroke within
six radii or a loop drawn while carrying it. After a 360 ms pause, it
resamples up to 64 points by distance into 21 points relative to its
body. The eyes track the leading bead. Four heights choose notes in the
existing pentatonic hum. Only the latest shape survives, in memory for
this instance. A dream replays it once at lower brightness and without
sound. No drawing is uploaded. Reduced motion suppresses the drawing.

“Sing to me” recalls the last shape. Without one, Wisp uses up to 32
recent loudness samples spaced 80 ms apart while hearing speech, or a
little built-in melody when no envelope is available. It doesn't record
a sound clip for the song. “Do a trick” and “show me your friends” cue
the sneeze. Play, mute and sound budgets apply.

### Moves

A `Move` is one of:

- `rest`: perched at a spot, which is `home`, `line`, `edge`, `float` or
  `dot`.
- `fly`: a hop or glide from `lib/wisp/locomotion.ts`. With `grow` set, it
  reaches full size only on take-off.
- `ride`: held in the window while the page races past (a fling, a jump, a
  page change), its anchor clear of the dock, in the page's margin or, where
  there is none, half off the right edge; once the page has been still
  for a moment (0.32 s, 0.7 s after a page change) it hops to a perch near
  where it is.
- `float`: hovering at a margin anchor, re-picked after a scroll if it would
  cover something. With no clear spot it peeks from the edge, even mid-talk.
- `drag`, `fling`: in the visitor's hands, or thrown.

Life states are `asleep`, `waking`, `awake`, `homing` and `tucked` (shrunk
into a full stop on the page, in that text's ink).

### Where it sits (`stage.ts`)

- **Home:** the headline's full stop, measured with canvas text metrics, so
  asleep Wisp is that glyph: same size, baseline and ink.
- **Perches:** the end of each `main h1`–`h3`'s last line, measured from its
  text (its gap clears that line by 1px past the 8px clearance, and shrinks
  to 1.25 radii when the window's edge is near; where a longer line above
  would touch it, it sits up to a fifth of an em lower on its line, and
  the empty descent under the lines above is left out of the check), and two spots on
  the top edge of each `[data-perch]`. `lib/wisp/perch.ts` scores them: a
  comfortable hop away, away from the pointer, not where it just was, and
  ahead of a scrolling visitor.
- **Window edge:** a card-top spot and a heading's line end keep Wisp's
  whole footprint at least 8px inside the stage, so a perch is never clipped.
- **Clearance:** 3×3 samples under the footprint, grown by 8px, with
  `elementsFromPoint`. Text counts 1, the perch's own card included; links,
  controls, media, code and the dock count 3. A spot with any coverage is not
  a perch, and neither is one whose middle lies on a card or any other filled
  or bordered surface: Wisp perches on the page, not on what sits in it.
- **Floating:** with no perch, it looks for a real margin (outside `main`'s
  padding, at least 3.5 radii wide) and then a clear
  spot fully inside the viewport. While silent it can peek in from the
  window's right edge as a last resort, about half of it showing, so it
  reads as a peek and not a clip. A spot over a card or any other
  filled or bordered surface counts 3 more, checked across its whole body,
  so on a phone it peeks at a height between cards when one is clear; where
  a card runs to the window's edge at every height, its peek overlaps that
  card's border, never its words. A surface at least 60% of
  the window wide and 1.5 windows tall (the résumé sheet) counts as the page. It takes the first spot that covers nothing. When every
  spot covers text, it rests at the end of the nearest heading line that
  clears all text, even inside a card, and only then at the spot that covers
  least; a spot that only overlaps a card's border stays a peek.
- **Hiding dots:** for hide and seek, `hidingDots` finds full stops after a
  letter in `main`'s text that are on screen and in plain sight, away from
  controls and far from where Wisp is. It skips text that changes by itself
  or at a click (tab panels such as the stack trace's tour, live regions),
  inert or hidden text, and dots under something. While tucked, Wisp
  measures its dot again twice a second (`measureDot`) and follows the
  words if they move; if the dot goes (its text changes, it is hidden or
  covered) Wisp comes out.

### The presence layer (`WispPresence.tsx`)

Voice starts without visible words. A visitor can opt in by voice or
keyboard. Muting, typing and speech failure make text available. The
CMS captions switch sets the initial preference while typing. An explicit
visitor choice takes priority. The CSS fallback uses a small SVG for
the sneeze and light drawing when WebGL2 is unavailable.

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
  light, both strongest towards it. Three smaller drops link each line to Wisp. To change sides the line sinks into the body before reappearing. Pieces grow out of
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

- **Invitation.** The first tap enables audio output and asks for permission.
  With the default Alba speaker and a cold voice worker, the short
  `public/wisp-invitation.mp3` plays through the speech player while the
  model loads. This is a locally rendered Pocket TTS reading of
  `MIC_CONSENT_LINE`. Keep the two in sync. If the clip fails, the normal
  speech and text fallbacks apply. The next tap accepts only once the
  invitation has started. Browser permission is still required.

- **Turn-taking** is hands-free. The voice detector (`lib/wisp/vad.ts`, fed
  20 ms frames by the capture worklet in `audio.ts`) cuts each utterance, and
  only that audio is sent. On a short
  pause the turn is sent early (`speculative: true`) and its reply held; if
  the visitor carries on, that request is cancelled.
- **Barge-in** is soft. Wisp pauses and keeps its place. A backchannel
  ("mm-hmm") or noise resumes it; real words replace the reply.
- **Ears.** Without hosted inference, Wisp prepares device ears in the background or on first interest. It can use browser recognition if
  device ears aren't ready. Browser recognition may use an online service.
  With hosting explicitly enabled, the full set of options is
  1. The server: Whisper on Workers AI, then Groq's Whisper once that is spent.
  2. On-device ears: Moonshine by default, with Whistle and Kirinki available in the CMS.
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
- **Without hosted inference.** The server returns grounded notes and, where
  supported, a brief for the device model. No hosted model runs and no
  neuron reservation is needed. See [costs.md](costs.md) for opt-ins.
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
