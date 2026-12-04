# Working on Wisp

Implementation rules, performance budgets, and the regression checklist. Read
[character.md](character.md) first if the change is visible or audible.

## Principles

1. **Character before feature.** A change that makes Wisp useful but less
   alive, less kind, or more intrusive is a regression.
2. **Procedural, not scripted.** Motion comes from springs and drives, sounds
   from jittered synthesis, words from the model. Avoid loops, keyframes,
   recordings, and canned replies, except the authored lines in `persona.ts` and `offers.ts`.
3. **Every visible reaction has a cause.** Wisp reacts to the visitor, the page,
   or its own drives. Sounds fire from the same hook as the expression they
   voice (`LifeHooks.onReact` → `session.react`), never on a separate timer.
4. **Silent until invited.** Sound and the microphone need the visitor's tap.
5. **The owner tunes, the code defines.** Tunable behaviour reads `wisp.*`
   settings; identity, safety, and cost ceilings stay in code.
6. **Free by construction.** No new paid service, external API key, or
   always-on connection. New AI work goes through the budget.

## Rules

### Privacy and safety

- Never log, store, or send to analytics what visitors say or type, Wisp's
  replies, audio, transcripts, or the owner's private settings (guidance,
  knowledge, limits).
- Never put private settings in public content, the config endpoint, or client
  code. `publicWispSettings` and `clientWispSettings` are the boundary; extend
  their tests when you add a field.
- Keep owner text below the core rules in the prompt and run it through
  `clean()`.
- Visitor identity is a salted hash of the IP, never the IP itself.

### Cost

- Every model call happens after the pass, the rate limit, the settings check,
  and `planTurn` charged the estimate. Do not add a model call outside
  `turn.server.ts` without the same chain.
- Keep the daily ceiling at 9,500 neurons whatever the CMS says.
- When changing a model or prompt size, update `NEURON_RATES`, the estimate in
  `turn.server.ts`, and the capacity constants in `wisp-editor.tsx`, and
  re-check the numbers in [architecture.md](architecture.md).

### Sound

- Follow the sound rules in [character.md](character.md#sound-rules). New sounds
  go through `SoundGate`; reactions get a cooldown.
- Use `session.chirp` or `session.react`, never `WispSounds.play` directly from
  components; the session holds the opt-in and CMS checks. `preview: true` is
  only for the CMS sound board.
- Keep the palette quiet: test at 100% volume on laptop speakers and headphones.

### Motion and rendering

- Animate with the life engine's springs, not CSS transitions on the body.
- Respect `prefers-reduced-motion`: Wisp is still and placed; the director skips
  trails, sparkle pops, and confetti, and scrolls without smooth motion.
- Any CSS transition on `translate`, `scale`, or `rotate` utilities must list the
  longhand properties (see Animation in `AGENTS.md`).
- Check the CMS switches when adding effects: `motion.celebrations` gates
  sparkle, confetti, and trails through `DirectorHooks.effects`; `motion.roam`
  keeps Wisp in its corner; `motion.playful` gates follow, peek, beckon, and
  tag; `motion.haptics` gates vibration; `proactive.tricks` gates page tricks.
- New plays go in `lib/wisp/play.ts` with a cooldown (and a per-visit cap if
  they ask for attention), a test, and a row in [character.md](character.md#play).
  Plays never start while the visitor reads or talks, and follow only a mouse.
- Vibrate only through `buzz()` in `haptics.ts`, only for something the visitor
  did with a finger, and keep patterns short (a buzz, never a rattle).

### Accessibility

- Wisp is a real `button` with a label that describes the current phase.
- Captions are always shown; sound is never the only channel.
- Typing on a focused Wisp opens the text box; Escape interrupts, then closes.
- Only a mouse resting on Wisp opens its ears without a tap (look to talk).
  Keyboard focus never does: a screen reader resting on Wisp must not open a
  microphone.
- Hide with a long press; the edge tab brings it back and is keyboard reachable.

### Code

- Pure logic goes in `src/lib/wisp/` with tests; browser code in
  `src/components/wisp/`; Worker code in `src/server/wisp/*.server.ts`.
- Keep `settings.ts` free of `protocol.ts` (it is imported by content types and
  must not pull in zod). The colour list is duplicated on purpose; a test keeps
  it equal to `ACCENTS` and `accentOptions`.
- Keep the companion lazy: nothing from `src/components/wisp/` except `Wisp.tsx`
  may be imported statically by routes or the root layout. The CMS sound board
  imports `sounds.ts` dynamically, on the owner's first preview click.

## Performance budgets

| Measure                   | Budget                                                 | How it is met                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| ------------------------- | ------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Effect on page load       | Only the ember before idle                             | The ember is SSR HTML and about 1 kB of CSS, animating only `transform` and `opacity`. `Wisp.tsx` waits for `load` + 0.4 s and `requestIdleCallback` (1.5 s timeout), then fetches config.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| Companion chunk           | ≤ 35 kB gzipped JS, ≤ 12 kB CSS                        | One shader, synthesised sounds, no assets beyond a 1 kB silent MP3 and a worklet; no schema library in the browser (zod stays in `schemas.server.ts`). Currently about 34.7 kB and 9.9 kB, so new code has to pay for itself. Code a visitor may never need is its own chunk: the on-device voice controller (2.3 kB, first tap), offline notes (1.2 kB, first question), section offers (1.2 kB, 6 s in), page tricks (1.6 kB, 5 s in), the voice detector (3.7 kB, when the pointer reaches Wisp), haptics (0.5 kB, touch devices only), and the Turnstile loader (0.5 kB). Private class fields (`#name`) are not shortened by the minifier, so keep new life-engine code terse. |
| Frame work                | < 2 ms per frame on a mid-range phone                  | One canvas, one draw call, device pixel ratio capped at 2 (1.5 in low-power mode).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| Listening work            | ≤ 10 µs per microphone frame (laptop), no allocations  | 6.7 µs measured on an M-series Mac (23.8 µs before), Wisp talking with echo, a TV, and the visitor: pitch only for frames loud enough to matter, four lags a pass, Wisp's own pitch only when a heard voice is compared with it, typed rings instead of arrays.                                                                                                                                                                                                                                                                                                                                                                                                                     |
| Hidden tab                | No frames, no timers that do work                      | `visibilitychange` cancels the animation frame.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| Config request            | 1 per page load, cached 60 s                           | `Cache-Control: public, max-age=60`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| Time to first spoken word | < 1.5 s after the visitor stops talking (studio voice) | Eager turns, streamed sentences, parallel Aura-2 requests.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| Workers AI per turn       | ≈ 60 neurons text, + ≈ 410 per studio reply            | 6,000-token prompt, capped reply tokens. 0 for the voice when the on-device voice speaks.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| On-device voice           | Nothing before the first tap; ~79 MB once, then cached | Eligible devices only (`local-voice-policy.ts`), low-priority fetches, a worker for inference, a speed test.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| D1 per turn               | 2 reads, 4 writes                                      | One usage read, a batched settle.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |

## Testing

| Area                                                          | Tests                                         |
| ------------------------------------------------------------- | --------------------------------------------- |
| Settings reader, audiences, colours                           | `src/lib/wisp/settings.test.ts`               |
| Sound gate                                                    | `src/lib/wisp/sound-gate.test.ts`             |
| Turn pipeline, budget, pass, prompt, actions, config endpoint | `src/server/wisp/wisp.test.ts`                |
| CMS editor                                                    | `src/components/cms/sections/editors.test.ts` |
| Markup, fallback, VAD, WAV, palette, perches                  | `src/lib/wisp/*.test.ts`                      |
| Notes (answers without AI)                                    | `src/server/wisp/notes.test.ts`               |
| On-device voice eligibility and manifest                      | `src/lib/wisp/local-voice-policy.test.ts`     |
| Play rules, follow, peek and dodge spots, circles, chases     | `src/lib/wisp/play.test.ts`                   |
| Page tricks: selection, drop question, secret word, page end  | `src/lib/wisp/tricks.test.ts`                 |

Run the project validation (`bun scripts/ci/checks.ts`,
`bun scripts/ci/tests.ts`, `bun run build`) and then the checklist below in the
in-app browser.

## Regression checklist

Run the items your change could affect; run all of them for changes to
`life.ts`, `session.ts`, `audio.ts`, `sounds.ts`, `controller.ts`, `WispCompanion.tsx`, or the
settings.

**Presence**

- [ ] The ember paints with the page at the bottom centre (not when Wisp is
      off, hidden on the path, or tucked away) and wakes step by step as Wisp
      loads; on a throttled connection it stays a spark until the page loads.
      A poke makes it flare and fetch the settings at once. When Wisp is ready
      the ember blooms into it on the same spot with no jump, and Wisp stays in
      colour through its drowsy stretch. In dark theme it is dark glass. Under
      reduced motion it only brightens, then crossfades.
- [ ] Wisp appears after the page is idle, finds an empty perch, and does not
      cover headings, buttons, or form fields.
- [ ] It breathes, blinks, glances, gets bored, naps, and wakes; never loops visibly.
- [ ] First visit in a new tab: Wisp reaches its perch, does one clean flip
      (no spin during the crouch), lands, and the hello appears at touchdown.
      Under reduced motion it stays put and the hello still appears.
- [ ] Hover turns and brightens it; stroke giggles; repeated strokes purr;
      drag, toss, and edge bump feel physical.
- [ ] The eyes follow a moving mouse anywhere on the page, and Wisp glances
      around on its own again once the mouse rests.
- [ ] Three quick runs at Wisp with the mouse start tag: it dodges, and landing
      on it ends the game with a laugh. Never under reduced motion.
- [ ] Tricks: a selection gets a thought that asks about it; carrying Wisp
      outlines what it is over and a gentle drop asks about it; typing "wisp"
      twirls it; the end of a long page cheers; the email gets confetti.
- [ ] Long press hides it; the edge tab brings it back after a reload.
- [ ] Plays (`__wisp.debugPlay("meander" | "doodle" | "sigh" | "follow" |
"peek" | "beckon")` in development): each starts and ends at rest, follow
      never covers the pointer, peek stays clear of the dock, and none start
      while scrolling through text or talking.
- [ ] Moods: a mouse resting nearby makes it curious, circles make it dizzy,
      the email makes it excited, 30 s away then a move gets a happy hop, and
      about 25 s alone shows the bored face before the nap.
- [ ] It wakes at the bottom centre on load and stays there (on-the-spot
      play only) until the first scroll, which sends it aside; above the dock
      on phones; placed there without motion under reduced motion.
- [ ] Scrolling floats it a few pixels with the content and eases it back
      when the page stops: no jerk, bounce, or stretch.
- [ ] When Wisp scrolls the page to show something, the glide starts and lands
      gently, and wheel, touch, a tap, or a key stops it at once.
- [ ] With `wisp.enabled` off (or the config unreadable), no Wisp chunk loads.
- [ ] Nothing under `/wisp-voice/` loads before the first tap. After it, on a
      capable device, the voice downloads once, turns go out with `local: true`,
      and replies are spoken on the device; a revisit downloads nothing.
- [ ] With `wisp.voice.local` off, on Save-Data, or after a "too slow" verdict,
      nothing under `/wisp-voice/` loads and the studio voice speaks.

**Sound**

- [ ] Nothing is audible before the first tap.
- [ ] After the tap: hello, then listen; reactions play on hover and petting,
      never while Wisp speaks, and never in a rapid string.
- [ ] Each change of face makes a quiet blip, never on top of another sound.
- [ ] Turning sounds, hover, petting, mood, or expression sounds off in the CMS
      silences exactly those.
- [ ] On a phone: taps, grabs, tosses, landings, strokes, and the microphone
      opening each buzz once (Android); nothing on desktop.

**Conversation**

- [ ] Tap → microphone prompt → "I'm all ears" → spoken question → spoken
      answer with captions and actions → listening again.
- [ ] Barge-in, tap-to-stop, Escape, and the quiet auto-close work. Talking
      over Wisp first lowers its voice, then stops it under a second in, from
      laptop speakers and from a Bluetooth speaker.
- [ ] Noise never opens a turn or interrupts Wisp, and Wisp doesn't look up
      at it: typing, knocks, a fan, rustling, traffic, horns, beeps, a phone
      buzzing, clinking cutlery, music, a dog. Neither does someone talking
      across the room or a TV, once the visitor has spoken (their level is
      learned), nor anything in the pauses between Wisp's sentences. With a TV
      on, a question still ends under a second after the visitor stops.
- [ ] Look to talk: on a revisit after talking (microphone allowed), resting
      the mouse on Wisp for a second opens its ears; keyboard focus does not;
      where the browser still wants a tap, Wisp says so silently.
- [ ] Typed questions work with the microphone denied or switched off.
- [ ] With the allowance spent, the backup brains answer (with keys set); with
      them off or refusing, typed questions still get real answers from the
      notes (a project, his experience, a technology, contact), the
      explanation is said once rather than on every tap, and Workers AI is
      not called.
- [ ] Device ears: after the first listen on a capable device, `ears.json`
      and the Moonshine parts load once; later utterances send words, not
      audio, and the note says the device hears. A revisit downloads nothing.
- [ ] On a spent day with no backup ears: a device that loaded its ears before
      still listens; otherwise Chrome, Edge, or Safari listen through the
      browser, with the note naming its speech service, never while Wisp
      talks; Firefox without device ears falls back to typing.

**CMS**

- [ ] Every Wisp setting saves, shows under Changes with its label, publishes,
      and takes effect on reload (config) or the next turn (Worker).
- [ ] Wisp off → no companion and the turn API refuses; hidden paths hide it.
- [ ] The owner's private settings never appear in page source (only the
      defaults) or in `/api/wisp/config` (not at all).

**Comfort**

- [ ] `prefers-reduced-motion`: still and placed; no trails, sparkle pops, or
      confetti; scrolling jumps instead of gliding.
- [ ] Light and dark themes and every accent; fixed CMS colour overrides the accent.
- [ ] Phone width: Wisp and its bubble stay on screen and out of the way; the
      bubble takes the side that covers the least content, buttons first.
- [ ] Touch with normal motion: one tap on Wisp opens the conversation (the
      click lands on Wisp, not the page under it); tap again rests the
      microphone and shows the text box.
- [ ] Keyboard: focus Wisp, type to open the text box, Escape to close.
