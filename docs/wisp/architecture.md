# Wisp's architecture

How Wisp is built, how a conversation turn works, how it stays inside the free
tier, and how to operate it. For the rules that govern changes, see
[guidelines.md](guidelines.md); for the settings, see [cms.md](cms.md).

## Modules

```
src/lib/wisp/            pure, tested logic shared by client and server
  settings.ts            CMS settings: types, defaults, ranges, reader, public/client views
  sound-gate.ts          when a sound may play: cues vs reactions, cooldowns, budget, mood pitch
  protocol.ts            turn request types, framed response, events, showable targets, accents (no zod)
  markup.ts              sentence splitting, mood and action cues, echo and noise filters
  fallback.ts            browser offline notes when the server can't be reached (own chunk, fetched with the first question)
  palette.ts             mood colours derived from the site accent
  vad.ts                 voice detector: echo path, pitch and speech checks, near/far and other voices, turn start, eager pause, end, duck and barge-in
  wav.ts                 16 kHz PCM16 WAV encoding for one utterance
  spatial.ts             perch scoring
  motion.ts              springs, noise, blink/saccade scheduling
  play.ts                when Wisp plays (meander, doodle, sigh, follow, peek, beckon, tag), where to be, circle and chase detection
  tricks.ts              page-trick rules and lines: selection thought, drop question, secret word, page end
  persona.ts             authored lines: intro, listening, moments
  offers.ts              silent section offers (own chunk, fetched 6 s after Wisp appears when offers are on)
  local-voice-policy.ts  which devices fetch the on-device voice; manifest reader
  moonshine.ts           on-device ears: decoding rules, name fixes, which devices fetch them, manifest reader
src/components/wisp/     browser only, lazy-loaded after the page is idle (except the loader and ember)
  Wisp.tsx               idle-time loader: fetches /api/wisp/config, honours enabled/hiddenOn, counts start-up milestones
  WispSeed.tsx           the ember: Wisp waking up while it loads (SSR, CSS only; styles/wisp-seed.css)
  WispCompanion.tsx      rendering only: reads the controller's stores, owns the typed draft
  controller.ts          WispController: owns session, director, life; page wiring, intro, offers, thoughts
  session.ts             the conversation: phases, turns, playback, fallbacks, sound opt-in
  link.ts                HTTP turn client and the pass from the bot check
  turnstile.ts           Turnstile loader (invisible widget; own chunk, fetched when the pointer reaches Wisp or on the first pass)
  ears.ts                the voice detector and WAV encoder (own chunk, prefetched when the pointer reaches Wisp, awaited on the first listen)
  haptics.ts             short vibrations on phones (Vibration API; iOS switch tick, best effort; own chunk, touch devices only)
  tricks.ts              page-trick wiring: selection, drop target outline, secret word, page end, email (own chunk, 5 s after Wisp appears)
  audio.ts               one AudioContext: mic worklet capture, studio PCM scheduler
  sounds.ts              the synthesised sound palette
  voice-chain.ts         studio-voice shaping (creature / natural), shared with the CMS preview
  device-voice.ts        the browser's speech synthesis (default fallback voice)
  local-voice.ts         on-device voice: background download, cache, Pocket TTS worker, speed test
  local-ears.ts          on-device ears: background download, cache, Moonshine worker (own chunk, on a day the server can't listen)
  local-ears.worker.ts   Moonshine Base on ONNX Runtime Web: encoder, then greedy decoding
  asset-cache.ts         shared by both: device traits, low-priority part downloads into Cache Storage
  browser-ears.ts        the browser's speech recognition, the last-resort ears (own chunk)
  director.ts            actions: navigate, spotlight + orbit, theme/accent, confetti
  life.ts                life engine: physics, drives, gaze, expressions, reactions, plays
  renderer.ts            WebGL2 liquid-glass shader (CSS fallback)
  WispBubble.tsx         caption bubble (no buttons; a text box only when typing)
src/server/wisp/
  turn.server.ts         POST /api/wisp/turn: pass → limit → settings → budget → ears → brain → Aura-2
  brains.server.ts       where answers come from: Workers AI, then the backup brains and ears
  schemas.server.ts      zod validation of the turn and pass requests, checked against protocol.ts types
  pass.server.ts         GET/POST /api/wisp/pass: Turnstile siteverify → signed 30-minute pass
  settings.server.ts     GET /api/wisp/config: the public client settings
  budget.server.ts       daily neuron accounting in D1 (migrations/0005_wisp_usage.sql)
  reply.server.ts        streams the LLM reply into sentences and validated actions
  actions.server.ts      validates model actions against what exists (and what the CMS allows)
  prompt.server.ts       persona rules, playbook, examples, and the owner's settings
  knowledge.server.ts    compact knowledge sheet from published content
  guard.server.ts        origin check, hashed visitor keys, rate limits
  config.server.ts       models, neuron prices, budget, reply shape per setting
  notes.server.ts        answers without AI from published content and CMS knowledge (spent days)
src/components/cms/sections/wisp-editor.tsx   the CMS "Wisp" section
src/components/cms/sections/wisp-preview-audio.ts   CMS voice sample and sound board players
```

## Loading

`Wisp.tsx` is mounted in the root layout. After the page is idle
(`requestIdleCallback`, 1.5 s timeout) it fetches `/api/wisp/config`. Only if
Wisp is enabled and the current path is not hidden does it import the
`WispCompanion` chunk (about 34 kB gzipped, plus 10 kB of CSS). The
on-device voice and ears, the browser's ears, offline notes, section offers,
page tricks, the voice detector, haptics, sounds, the action director, and the
Turnstile loader are separate small chunks fetched only when needed. A
disabled or hidden Wisp costs one small cached request and nothing else. If
the settings can't be read (the request fails, or the Worker can't read the
published content), Wisp stays hidden, so the owner's off switch always holds.
Wisp never loads on the CMS host.

The loader waits for the `load` event plus 0.4 s before asking for idle time
(Wisp is usually on screen about a second after `load` on a desktop, and its
hello follows 2 s later),
and the only Wisp code in the entry bundle is that loader and the ember (about
2 kB, plus about 1 kB of CSS); the settings reader ships with the content
validator anyway. Page scrolls Wisp
starts (to show something) are its own eased glide, scaled by distance
(0.38–1.1 s), and stop the moment the visitor wheels, touches, taps, or presses
a key.

### The ember: waking up while it loads

Wisp doesn't wait off screen while it loads. When the route's published
content says Wisp is on and welcome on this path, SSR draws the ember
(`WispSeed.tsx`) with the page: a small sleeping spark at the exact spot where
Wisp will appear (the life engine's `#centre()`, at the owner's size). It is
plain HTML and CSS in the page's stylesheet, so it paints with the first frame,
changes only `transform` and `opacity`, is `aria-hidden`, and is never
focusable. A head script hides it at once for a visitor who tucked Wisp away.

The ember's energy is the real loading progress, not a timer. The loader counts
milestones in whatever order they arrive, and each one sets the ember's
`data-level`; CSS transitions glide between levels, so a fast connection wakes
it in about a second and a slow one gradually:

| Level | Milestone                   | The ember                                              |
| ----- | --------------------------- | ------------------------------------------------------ |
| 0     | painted with the page       | a dim spark, half sunk, a faint pulse                  |
| 1     | hydrated (interactive)      | stirring; the first specks of light drift in           |
| 2     | the `load` event            | gathering light: brighter, bigger, specks streaming in |
| 3     | `/api/wisp/config` arrived  | dreaming: eyes appear, shut                            |
| 4     | the companion chunk arrived | full height, lids lifting, a blink                     |

When the companion has attached and drawn its first frame (the shader compiles
in the life engine's constructor), it calls `onAwake`. The ember blooms and
fades over 0.9 s while the real Wisp fades in on the same spot, half asleep
(`awaken`: the life engine starts at the centre, lids half shut, low energy,
in the ember's colours). It finishes waking on its own: the lids lift, a blink
and a glint, a big stretch, then its first hello. Measured centres match to
the pixel on desktop and phone at the handoff.

A poke (tap or click) on the ember wakes it sooner: the loader fetches the
settings at once instead of waiting for `load` and an idle moment, and the
ember flares. Switched off, a failed config request, or a tucked-away Wisp
removes the ember without a handoff; if the companion throws, the ember leaves
with it. With reduced motion the ember holds still and only brightens, then
crossfades into Wisp, which appears in place without the stretch.

### The on-device voice

`scripts/wisp-voice-assets.ts` (run by `dev`, and by `deploy` and `deploy:ci`
after the build, so CI builds stay offline) downloads the pinned
Pocket TTS int8 files from Hugging Face once, checks their SHA-256, splits the
built-in voices into one file each, gzips everything, cuts it into parts below
Cloudflare's 25 MiB static-asset limit, and writes them with a manifest to
`public/wisp-voice/` in development and `dist/client/wisp-voice/` for a deploy
(generated, not committed). It also copies the pinned ONNX
Runtime web files there, so nothing loads from a third party at runtime. If the
download fails the deploy continues without the on-device voice.

In the browser, nothing happens before the visitor taps Wisp. Then
`local-voice.ts` (its code also loads on that tap) checks the device (`local-voice-policy.ts`: secure context,
no Save-Data, a 4G-class connection, at least 4 cores and 4 GB where the
browser says, ~200 MB of free storage, not marked too slow), fetches the
manifest and the parts at low priority (~79 MB gzipped: 73 MB of models plus
one ~6 MB voice), decompresses them, checks their sizes, and stores them in
Cache Storage under the URLs Pocket's worker asks for. Pocket then loads from
that cache in its own worker. The first time, a warm-up sentence and a measured
one check that the device speaks faster than real time (1.15×); a slower device
is remembered for 30 days and its files are deleted. A device that falls behind
real time twice in a row while talking is switched off the same way.

When it is ready, turns are sent with `local: true`: the Worker answers with
words only (`device` sentences) and reserves no studio allowance. Each sentence
is made in order in the worker and streamed into `WispAudio.pushSamples`, the
same queue as studio audio, so the character, mouth, captions, and barge-in all
behave the same. Escape, barge-in, or a new turn stops it at once.

### The on-device ears

The same script also prepares Moonshine Base (Useful Sensors, MIT; ONNX export
`onnx-community/moonshine-base-ONNX`, pinned revision and SHA-256) under its
own folder and `ears.json`: the quantised encoder and merged decoder, the
tokenizer reduced to its token list (`vocab.json`), and the decoder's shape
(layers, heads, head size), 47 MB gzipped. Either part can fail without the
other. Base replaced Tiny (21 MB) because Tiny misheard accented English:
on the same Indian-English question Base got "Dhaka", "Cloudflare", and
"Expo and React Native" right where Tiny heard "club where" and "exponent".

When the microphone opens on a day the server can't listen, `local-ears.ts`
checks the device (`moonshine.ts`: secure context, no Save-Data, a 4G-class
connection, 4 GB of memory where the browser says, ~160 MB of free storage),
fetches the parts at low priority into Cache Storage (`wisp-ears-<version>`),
and starts `local-ears.worker.ts`, which loads ONNX Runtime Web from Wisp's
own copy. From then on each finished utterance is transcribed on the device
(about 0.45 s for five seconds of speech on a laptop), Sohel's, Wisp's, and
the tools' names are put right (`fixNames`), noise and Wisp's own echo are
dropped, and only the words are sent, as a typed turn would be. Eager turns
are skipped (the device only needs the finished utterance). A device that
takes longer than 1.5× the speech is remembered for 30 days and is not used.

Which ears hear an utterance (accuracy first, then privacy):

1. The server: Whisper large-v3 turbo on Workers AI, or, once the day's
   allowance is spent, Groq's free Whisper large-v3 (`backupEars` in the config
   response says so). Both get the site's names as a spelling hint. Whisper
   hears accents and names far better than any model small enough to download.
2. On a day the server can't, the device's own: ready, on their way (Wisp
   waits for them), or loaded on an earlier visit. When the allowance runs out
   mid-conversation, the utterance the server turned away is heard again on the
   device, and its ears download then.
3. Otherwise the browser's speech recognition (`browser-ears.ts`, Chrome, Edge,
   Safari): one utterance at a time, restarted after each reply, never while
   Wisp talks; no barge-in. Its note says the browser's maker may hear the
   audio.
4. Otherwise typing.

## Settings flow

```
CMS editor (wisp.*) ── save/publish ──▶ D1 portfolio_documents (published JSON)
                                          │
              ┌───────────────────────────┴───────────────────────────┐
              ▼                                                       ▼
getWispPublication(env)  (memoised per published revision)   toPublicPortfolioContent
  ├─ turn.server: enabled, features, tone, length, guidance,     strips guidance, knowledge,
  │  knowledge, speaker, limits                                  limits (SSR-safe)
  └─ settings.server → GET /api/wisp/config (public, max-age=60)
        enabled, features.voiceInput/lookToTalk/deviceEars/browserEars, hiddenOn, voice.pitch,
        appearance, motion, sounds, proactive
              │
              ▼
        Wisp.tsx → WispCompanion → WispController.configure → session / LifeEngine options
```

A publish takes effect on the next turn (the Worker reads the new revision) and
on the next page load for visitors (the config response may be reused for a
minute).

## One request per turn

Each turn is one short HTTP request, so the Worker does nothing (and costs
nothing) while the visitor reads, thinks, or is silent, and every turn starts
with a fresh CPU budget. An earlier design kept a WebSocket open to streaming
speech recognition; it was quicker by a few hundred milliseconds, but it cost
about 15 times more per voiced turn, and long-lived sockets are a poor fit for
the Free plan.

1. **Listening happens in the browser.** An AudioWorklet feeds 20 ms frames of
   the microphone, and of what Wisp played in the same 20 ms, to the voice
   detector (`vad.ts`): an adaptive noise floor, then a pitch check, because a
   voice is periodic and knocks, keys, rustling, fans, and traffic are not
   (and beeps, whistles, and squeals repeat faster than any voice). A turn
   starts only once it sounds like speech: a pitch that glides from frame to
   frame (a horn, a buzz, a ringing glass, or music holds each note still) in
   syllables with sharp edges (an engine passing swells slowly). Until then
   Wisp shows nothing, so a passing sound doesn't make it look up. Once the visitor has spoken it also knows how loud they are at the
   microphone, so a voice 15 dB quieter (someone across the room) doesn't open
   a turn, and a whole turn 11 dB quieter is discarded. Voices heard below the
   visitor's level while Wisp talks (a TV, people nearby) set how far above
   them the visitor must be (6 dB), so a TV neither starts a turn nor holds the
   visitor's open; they are forgotten a second after they stop, at 1 dB/s. A
   voice that talks for 14 s without a pause, 4 dB or more under the visitor,
   is a TV switched on and is discarded. The microphone runs without automatic
   gain, so those levels hold. Only the utterance itself, from a moment before
   its first syllable to 200 ms after the last word, is used: sent as a 16 kHz
   WAV, at most 15 s, or, on a day the server can't listen, transcribed on the
   device (only the words are sent, after a quiet utterance is brought up to a
   steady level).
2. **Eager turns.** After 320 ms of silence the utterance is sent at once and its
   reply is held. If the visitor carries on talking, that request is cancelled;
   when the full pause (760 ms, 1.1 s after a short burst) confirms the turn,
   the held reply plays immediately.
3. **Server.** The turn handler checks the pass, the rate limit, and the CMS
   settings (403 when Wisp is off, 400 for audio when voice conversation is
   off), charges the budget, then runs Whisper
   (`@cf/openai/whisper-large-v3-turbo`, with the site's names as vocabulary).
   Noise transcripts and Wisp's own echo are dropped before the LLM runs. Gemma
   (`@cf/google/gemma-4-26b-a4b-it`, thinking off) streams with the token cap
   and temperature for the CMS tone and length; each sentence goes to the
   browser the moment it is complete, and in parallel to Aura-2 (at most three
   requests at a time) in the CMS speaker, when the studio voice is on.
   If Workers AI is spent (error 4006, or Wisp's own budget), the backup brains
   answer in order (`brains.server.ts`): Gemma on Google AI Studio
   (`gemma-4-26b-a4b-it`; Gemma has no system role, so the instructions lead
   the first message), then Groq (`openai/gpt-oss-120b`, low reasoning). Both
   speak the OpenAI chat format and stream the same way; a brain without a key
   is skipped, one that refuses (rate limit, outage) passes to the next, and a
   reply half-sent is never restarted in another voice. Their words use the
   device voice (the studio voice is Workers AI too). After every brain, the
   notes answer.
4. **Response frames.** One binary stream of `[kind u8][length u24 LE]` frames:
   JSON events (`transcript`, `say`, `act`, `spoken`, `done`, `error`) and 24 kHz
   PCM16 speech tagged with its sentence. Each caption, mood, and action appears
   when its sentence starts to play.

## Audio graph

One `AudioContext`, created inside the visitor's tap:

```
studio PCM ─▶ voice in ─▶ low-shelf −4 dB ─▶ presence +2.5 dB ─▶ air ─▶ compressor ─┐
sounds ─▶ palette out (volume) ───────────────────────────────────────────────────┼─▶ master ─▶ analyser ─▶ speakers
mic ─▶ capture worklet (input 0) ─▶ silent sink ─▶ speakers (gain 0)              │
master ─▶ capture worklet (input 1): what Wisp plays, on the microphone's clock ◀──┘
```

The analyser drives the mouth and aurora from the real output level. On iOS a
silent media element played inside the tap moves the page into the playback
audio session, so Wisp is heard with the ring switch off.

## Self-hearing

From the moment a reply is committed until it is over (thinking, every
sentence, the pauses while the next one is made, chirps, and 280 ms after),
it is Wisp's turn: nothing is sent unless the detector hears the visitor
clearly talking over it. Noise in those pauses used to start a new turn by the
easier rule for starting to talk, and cut the reply off.

The capture worklet hears Wisp's own output (voice and chirps) in the same
render quantum as the microphone. Every half second of Wisp's sound, the
detector finds the delay at which the microphone's level follows the output
(speaker and microphone latency: about 60 ms on a laptop, up to half a second
on Bluetooth) and how loud it comes back, and from then on expects that echo,
with the room's reverberation fading after it (2 dB per frame). Until it has
measured, it expects the echo as loud as the voice, so the first words of the
first reply can't cut themselves off. When nothing follows (echo cancellation
or headphones), what the microphone hears while Wisp talks is the echo to
expect. A frame whose pitch is the pitch Wisp was making when that sound left
the speaker is its own echo, however loud.

Talking over Wisp needs clear speech: above the expected echo (5 dB once
measured, 9 before), pitched like a voice, no more than 8 dB below the
visitor's usual level frame by frame and within 2 dB of it on average, with a
pitch that moves (a horn, a beep, or a hum holds one note) and glides from
frame to frame (0.4% at the median; measured between samples, a tone holds
still however many notes it plays), and in syllables: its loudness rises and
falls at least 8 dB from its first clear frame on (an engine, a vacuum, or
music drones on), changing by 6 dB within 60 ms somewhere. It is the same
test that starts a turn. Once it has interrupted, its quieter syllables are
not taken for other voices in the room. The first moment of it (6 frames) ducks
Wisp's voice to 30%, as a person pauses when someone starts to speak; 15
frames within 0.8 s stop playback (about 0.7 s after the visitor starts), and
the next utterance starts a moment before their first clear frame. Before the
visitor's level is known it takes 20 frames. If the speech goes away, Wisp's
voice comes back up within a quarter second. The server also drops a
transcript that matches what Wisp just said.

Measured in a simulated room (`vad.test.ts` holds the cases as unit tests):
Wisp's real studio and on-device voices through four echo paths (headphones,
a laptop, loud speakers without echo cancellation, a Bluetooth speaker at
260 ms), with 24 sounds and nobody talking to Wisp: a quiet room, TV voices 6
and 10 dB under the visitor, a car horn, microwave beeps, a whistle, music, a
dog, clattering dishes, a cough, knocking, a fan, a phone buzzing, a ringtone,
a vacuum, typing, paper rustling, footsteps, running water, a door slam,
birds, cutlery, and a motorbike passing (twice, the second louder). The
previous detector cut Wisp off in 123 of 192 runs, even in a quiet room with
loud speakers (its own echo, about 0.7 s in); this one in 2 (TV voices 6 dB
under the visitor over Bluetooth, and a phone buzzing at the pitch of the
on-device voice). With the glide and edge tests it is 1 (the TV), and 9 of
1,344 runs across seven variations (the visitor or Wisp 6 dB louder or
quieter, two other noise seeds) against 16 before, all of them TV voices 6 dB
under the visitor. The
visitor still interrupts in 0.5–0.8 s in most runs (median 760 ms), unless
they speak 6 dB softer than usual over loud speakers. Followed to its end,
their turn after an interruption now ends early or is held open by a TV in 17
of 336 runs, against 51.

Turn-taking was measured the same way: the visitor's question, a reply, then
18 s of listening with 25 sounds (TV voices 6, 8, 10, and 12 dB under the
visitor and a TV switched on while listening, music, a horn, a phone buzzing,
a door slam, knocking, cutlery, a motorbike, and the rest) and 11 visitors
(softer, pausing, a high voice, a child's, a breathy one, over a TV), through
the same four echo paths and both voices. The previous detector sent sound as
a question in 76 of 200 runs: every TV and music level, a TV switched on, a
horn, a phone buzzing, a motorbike, and cutlery; this one in 1 (TV voices 6 dB
under the visitor, through headphones), 0–3 across the variations. Over a
TV, a question ended 0.72–0.76 s after the visitor stopped, where the TV used
to hold it open for 7.6–9 s. Wisp shows it is hearing 360 ms after the
visitor starts (500 ms at p90), not 140 ms, because it now waits for speech.
Unchanged: a breathy voice (noise 6 dB under it) is missed, and a 0.9 s pause
mid-sentence ends the turn. Listening costs 6.7 µs per 20 ms frame in Bun on
an M-series Mac (23.8 µs before) and allocates nothing per frame: pitch is
worked out four lags at a time, only for frames loud enough to matter, and
Wisp's own pitch only for the frames a heard voice is compared with.

Before these last changes, in Chromium with a fake microphone, TV voices, a
horn, beeps, and clatter during a reply never cut it off, and "Wait, wait, can
you tell me about his work at Kuno instead?" stopped Wisp 0.8 s in and was
heard from its first word.

## Grounding and actions

The knowledge sheet is generated from the **published** portfolio document and
lists what Wisp may open and show: pages, home sections, project cards
(`project:<slug>`), and each case study's parts (`project-poster`,
`project-facts`, `project-numbers`…). The owner's CMS facts and prepared answers
are added to the prompt as `MORE KNOWLEDGE`. The page tells Wisp what is
showable on the current screen (`data-wisp-target` names). Every action the
model writes is validated on the server against that list and the CMS switches
(`actions.server.ts`), capped at six per reply with one page change.

The prompt order is fixed: core rules (identity, truth, cues, playbook) → the
owner's style, notes, knowledge, and topics to avoid → the knowledge sheet.
Owner text is stripped of cue syntax (`[[`, `]]`, braces) and framed as
subordinate to the rules, so a CMS note cannot forge actions or break
character.

## Free-tier strategy and safeguards

The goal is $0 a month on the Workers Free plan. On Free, Workers AI cannot
bill: past the 10,000 daily neurons, calls simply fail. So the safeguards
protect the _experience_ (keeping the allowance for real visitors) as much as
the wallet, and if the site moves to Workers Paid they become the spending cap.

| Layer             | What it does                                                                                                                                                                                                                                                                                                                                                                                                                         |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Bot check         | Invisible Turnstile before any AI is used. The Worker verifies the token with siteverify (hostname and the `wisp` action) and issues a pass: `expiry.HMAC(expiry.visitor)`, keyed by HKDF from the Turnstile secret, valid 30 minutes and only from the same IP. Turns without a valid pass get 401. Production fails closed if Turnstile is not configured.                                                                         |
| Rate limits       | Workers Rate Limiting per hashed IP: 12 turns and 6 bot checks a minute (`WISP_LIMITER`, `WISP_PASS_LIMITER`).                                                                                                                                                                                                                                                                                                                       |
| Daily budget      | `wisp_usage` in D1 keeps the day's neurons for the site and each visitor. Each turn is charged a pessimistic estimate _before_ any model runs and settled afterwards from the reported tokens. The CMS sets the daily total (500–9,500, default 9,000), the studio-voice share (default 3,500), and questions per visitor (default 30); `budgetFor` applies them and never exceeds 9,500. If D1 cannot be read, the turn is refused. |
| Allocation guard  | If Workers AI reports its allocation is gone (error 4006), the day is marked spent so later turns skip the AI, and the turn that hit it goes to the backup brains (or the notes) if no sentence had been sent.                                                                                                                                                                                                                       |
| Backup brains     | Free tiers that refuse rather than bill: Google AI Studio (Gemma) and Groq (gpt-oss-120b, Whisper). Used only once Workers AI is spent, cost no neurons, and still count each visitor's turns: the visitor's share is checked before the site's, so one visitor can't drain them. CMS `features.backupBrains` turns them off; without keys they are skipped.                                                                         |
| Local development | `vite dev` uses no real AI unless `WISP_DEV_AI=1` (`devWithoutAi`): the config says `resting`, and turns answer from the notes, so local testing never spends the live site's allowance.                                                                                                                                                                                                                                             |
| Request limits    | Same-origin only, never the CMS host; JSON only; body size capped; 500-character questions, 15 s of audio, 12 history items; 4, 6, or 8 sentences and 140, 220, or 320 tokens per reply by CMS length.                                                                                                                                                                                                                               |
| Privacy           | Visitor keys are SHA-256 hashes of the IP; the usage key is salted with the day, and the daily cron deletes rows older than yesterday. Nothing logs transcripts, questions, or replies.                                                                                                                                                                                                                                              |

**Graceful degradation.** Studio share spent, or studio voice off → the free
device voice. The daily allowance spent (Wisp's own budget or Cloudflare's 4006) → the backup brains answer, and the backup ears (or the device's, or the
browser's) listen. The visitor's share spent, or no backup could answer → typed
and device-heard turns still reach the Worker, which answers from
**the notes** (`notes.server.ts`) with no model: commands, topics the owner
steers away from, the owner's prepared answers and facts, a named project,
employer, or technology, broad experience and skills questions, then the
browser notes' pointers. The reply arrives in the normal frames, after a
`notes` event, read by the device voice, and still opens pages and lights
things up. When no ears are left (the visitor's share is spent, or nothing
above can listen), the client closes the microphone, explains once in
character, and opens the text box; later taps just open the box. If the day
was already spent when the page loaded, `GET /api/wisp/config` says
`"resting": true` (site total only, from D1), plus `"backupEars": true` when
the server can still listen, so the first tap picks ears that work. When the Worker can't be reached at all
(network, bot check), the browser's own notes (`fallback.ts`) answer.

**What a day buys.** The prompt is about 6,000 tokens, so a turn costs about 60
neurons (75 charged up front). Whisper adds about 0.8 a second of speech. A
studio-voiced reply of 150 characters adds about 410. With the defaults (studio
voice off) that is about 150 answers a day before the backup brains take over;
with the studio voice on and a 3,500 share, about 95, the first eight in the
studio voice. Device-heard turns spend no listening at all. The CMS shows this estimate live under Daily limits. Everything else
stays well inside Free: two D1 rows read and four written per turn, and two
Worker requests per turn plus one bot check per half hour.

## Operations

**Bot protection setup (once, before launch).** Until this is done, production
Wisp answers only from its offline notes.

1. Cloudflare dashboard → Turnstile → Add widget. Hostname: the public site.
   Widget mode: **Invisible**.
2. Put the site key in `wrangler.jsonc` → `vars.TURNSTILE_SITE_KEY` (it is public).
3. `bunx wrangler secret put TURNSTILE_SECRET_KEY` and paste the secret key.
4. `bunx wrangler d1 migrations apply DB --remote` for `0005_wisp_usage.sql`, then deploy.

**Backup brains (once).** Free keys from aistudio.google.com and
console.groq.com, then `bunx wrangler secret put GOOGLE_AI_API_KEY` and
`bunx wrangler secret put GROQ_API_KEY`. Either can be left out.

**Local development.** `.dev.vars` sets `ENVIRONMENT="development"` and
Turnstile's documented test keys (always pass, invisible); see
`.dev.vars.example`. `vite dev` uses no real AI unless `WISP_DEV_AI="1"`, because
calls from it spend the same daily allowance as production: Cloudflare's 10,000
neurons are per account, and local D1 does not see production's usage. Model experiments (other models, voices, latency
tests) can exhaust the day for the live site; run them sparingly and check
usage with the GraphQL `aiInferenceAdaptiveGroups` dataset. The docs say the
allocation resets at 00:00 UTC; on 2026-12-03 it was still refusing at 06:00
UTC after a spent day, so don't rely on the exact hour.

- Bindings: `AI`, `DB`, `WISP_LIMITER`, `WISP_PASS_LIMITER`; secrets `TURNSTILE_SECRET_KEY`,
  and optionally `GOOGLE_AI_API_KEY`, `GROQ_API_KEY`.
- Models and neuron prices live in `src/server/wisp/config.server.ts`. Re-check
  prices at developers.cloudflare.com/workers-ai/platform/pricing when changing
  a model, and update `NEURON_RATES` and the CMS estimate constants together.
- Day-to-day tuning (voice, limits, personality, sounds) happens in the CMS, not
  in code.
- Today's spend: `bunx wrangler d1 execute DB --remote --command "SELECT * FROM wisp_usage WHERE scope = 'all'"`.
- To make a new element showable, add `data-wisp-target="name"`, add the name to
  `HOME_TARGETS` or `PROJECT_TARGETS` in `protocol.ts`, and list it in
  `knowledge.server.ts`.

## Verification status

| Area             | How it was checked                                                 | Result                                                                                                                                                                                                                                                                                                                                                             |
| ---------------- | ------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Server pipeline  | Unit tests with fake Workers AI and D1 (`wisp.test.ts`)            | Framed sentences and validated actions; studio speech per sentence; device voice once the studio share is spent; noise and echo dropped before the LLM; limits refuse before any model runs; 4006 marks the day spent; unreachable D1 refuses.                                                                                                                     |
| CMS settings     | Unit tests (`settings.test.ts`, `wisp.test.ts`, `editors.test.ts`) | Defaults for old documents; clamping and issues; private parts replaced by defaults in public content and left out of the config endpoint; Wisp off → 403 before any model; voice off → spoken turns refused; chosen speaker sent to Aura-2; studio voice off → device voice; actions and theme control filtered; prompt sections; the editor renders every group. |
| Sounds           | Unit tests (`sound-gate.test.ts`), browser                         | Cues spaced; reactions quiet while speaking, cooled down, and capped; pitch follows mood.                                                                                                                                                                                                                                                                          |
| Bot check        | Unit tests, plus the real siteverify endpoint with test keys       | Token traded for a pass; wrong hostname, action, or IP refused; forged and expired passes get 401.                                                                                                                                                                                                                                                                 |
| Allocation guard | Live in `vite dev`                                                 | Workers AI answered 4006; the day was marked spent and the next turn never reached the AI.                                                                                                                                                                                                                                                                         |
| Backup brains    | Unit tests with a fake fetch (`wisp.test.ts`)                      | 4006 mid-turn → AI Studio, then Groq on its refusal, in order, with Gemma's system prompt folded in and Groq's reasoning settings; a spent day skips Workers AI and listens with Groq's Whisper; every refusal → notes; CMS off → no calls; the visitor's share still holds.                                                                                       |
| Device ears      | Unit tests (`moonshine.test.ts`); Chromium with a fake microphone  | Decoding and name fixes; on a spent day Moonshine Base downloaded (47 MB) and heard an Indian-English voice word for word: "I am from Dhaka, and I wanted to ask about the TanStack and Cloudflare work Sohel did for his clients." Only the words were sent.                                                                                                      |
| Browser ears     | Chromium with a fake microphone                                    | Chosen on a spent day without device ears; the note names the browser's speech service. Real recognition needs Chrome's service (not in headless Chromium).                                                                                                                                                                                                        |

Not yet verified, and needed before calling voice done:

- Live answers from Whisper, Gemma, and Aura-2 under this design (the daily
  allocation was spent during development). Confirm Aura-2 over HTTP accepts
  `encoding: "linear16"`, `container: "none"`, `sample_rate: 24000` and check
  real neurons per turn against the estimates.
- A live microphone conversation in Chrome, Safari, Firefox, iOS Safari, and
  Android Chrome: permission prompt, turn ending, eager turns, barge-in, echo on
  laptop speakers and Bluetooth, real background noise (the echo path and
  noise were measured in a simulated room and a fake microphone).
- The device voice on each platform, and the sound palette through phone speakers.
- Turnstile with the production widget (it should stay invisible).
- Screen reader announcements for captions.
