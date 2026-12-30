# Checking a Wisp change

Wisp is half code and half character, so a change is checked twice: by the
test suite, and by looking at it in a real browser.

## The suite

Run these from the repo root with the pinned Bun:

```sh
bun scripts/ci/checks.ts   # format, lint, typecheck
bun scripts/ci/tests.ts    # every test, with the repo's preload
bun run build
```

Use the pinned Bun 1.5.0 release (`AGENTS.md`): older Bun builds lack test
APIs the suite relies on, such as `vi.unstubAllGlobals`, and `scripts/ci/*`
stop early on any other Bun.

What the Wisp tests cover:

| Area                                                               | Tests                                                                                      |
| ------------------------------------------------------------------ | ------------------------------------------------------------------------------------------ |
| Body: poses, ears, waking, uniforms, every face has a pose; acts   | `lib/wisp/creature.test.ts`                                                                |
| Copying a loop, humming a melody and dreaming it once              | `lib/wisp/echo.test.ts`                                                                    |
| Fireflies: placing, scattering, gulping, keeping up with a scroll  | `lib/wisp/fireflies.test.ts`                                                               |
| Caption timing and the bubble's spot (headline, slides, holding)   | `lib/wisp/caption-timing.test.ts`, `spatial.test.ts`                                       |
| The welcome: every context, no repeats, length, voice              | `lib/wisp/welcome.test.ts`, `welcome-context.test.ts`                                      |
| Sounds: recipes, the gate, every kind on the CMS sound board       | `components/wisp/sounds.test.ts`, `sound-gate.test.ts`, `cms/sections/wisp-sounds.test.ts` |
| Where to sit, footprint, attention, hops and throws                | `perch.test.ts`, `spatial.test.ts`, `locomotion.test.ts`, `motion.test.ts`, `play.test.ts` |
| Colours per theme and phase                                        | `palette.test.ts`                                                                          |
| Voice detection, barge-in, echo while muted                        | `vad.test.ts`                                                                              |
| Smooth speech: rates, buffering, sentence chaining                 | `speech-plan.test.ts`, `speech-player.test.ts`, `mouth.test.ts`                            |
| Microphone and audio clock failures (iOS interruptions)            | `components/wisp/audio.test.ts`, `session.test.ts`                                         |
| Commands, cues and lines                                           | `commands.test.ts`, `markup.test.ts`, `persona.test.ts`, `names.test.ts`                   |
| Settings and their CMS fields                                      | `settings.test.ts`, plus `src/repo-policy.test.ts`                                         |
| The turn on the server: budget, refunds, commands, actions, prompt | `server/wisp/wisp.test.ts`, `notes.test.ts`                                                |
| Device ears and voice eligibility                                  | `moonshine.test.ts`, `whistle.test.ts`, `local-voice-policy.test.ts`                       |

`src/repo-policy.test.ts` also keeps Wisp lazy (only `Wisp.tsx` is imported
from outside it), keeps model calls inside the budgeted pipeline, and routes
sounds and vibration through their one module each.

## In the browser

`bun run dev` serves the site without AI unless `WISP_DEV_AI=1` is set, so
the body, life and actions can be checked for free. Wisp draws with WebGL2.
In headless Chromium, enable the GPU (`--use-angle=metal` on macOS,
`--enable-gpu --ignore-gpu-blocklist`) or use SwiftShader.

The dev hooks drive everything without a conversation:

```js
__wisp.state(); // { state, move, spot, pose, face, position, … }
__wisp.act("listening", 0.6); // ears open, a voice at 60%
__wisp.act("thinking"); // the thinking drops
__wisp.act(); // back to the real session
__wisp.pose("ask", 2); // ? for two seconds; also "bang", "hush", "listen", "think"
__wisp.perform("sneeze"); // an act: "wave", "blep", "wink", "hum", "spin", "shake", "gulp", …
__wisp.relocate();
__wisp.goHome();
__wisp.wake();
__wispActions([{ kind: "perch", target: "contact-email", path: "/" }]); // the email's dot
__wispActions([{ kind: "play", game: "hide" }]); // hide and seek
__wispActions([{ kind: "scroll", to: "next" }]);
```

To test speech end to end in Chromium, feed it a recording as the microphone
(`--use-fake-device-for-media-stream --use-file-for-fake-audio-capture=<wav>`)
and read the voice timeline from `window.__wispTrace`.

### What to look at

Check light and dark at a desktop size (1280×800) and on a phone
(390×844, touch):

- **Arrival** Hold an unrelated image and the voice manifest open.
  Verify the breathing full stop becomes the rendered drop, gathers light
  and hops into view before either request finishes. Expect no separate
  face, microphone request or JSEP download.
- **Perches:** Wisp sits at heading ends and on top of card edges, never on a card or a tile. Check that
  the drop and its light drawing clear the preceding line of a wrapped heading. On a phone it tries
  to fit completely before peeking from the edge.
- **Handover** The real renderer replaces the dot at the same size and baseline.
- **Every phase:** listening (light inside the rim, a head tilt), thinking
  (`…`), speaking (the mouth), `?` and `!`.
- **Acts:** each act reads at a glance (`__wisp.perform`), the tongue and
  wink included, on light and dark.
- **Riding:** fling the page with the wheel or jump to the bottom: Wisp stays
  in view the whole way, then perches. A new page does the same.
- **Voice first:** with no saved preferences, expect no text before a tap.
  The first tap plays a microphone invitation with the microphone closed.
  Confirm a second tap opens it. Check there are no speech bubbles during
  a successful spoken exchange. Turn on captions explicitly, then check
  placement on phones at 390 and 360 px. Verify typing and Escape.
- **Actions:** the email's dot pops out after a few seconds. Scroll stops at
  sections. Hiding tucks Wisp into a full stop on screen (never in the stack
  trace's tour), exactly on the glyph; the dot twinkles every 7 s, and a tap
  or Enter on the focused Wisp finds it. With no full stop on screen, Wisp
  says so.
- **Reduced motion:** no hops or bounce, and the spotlight simply appears.
  Left alone with the microphone closed, Wisp draws about 8 frames a second
  (count `requestAnimationFrame` calls); a pointer move brings back every
  frame within one. Left alone, two frames 500 ms apart differ only by a
  blink: no change of expression, glint or sparkle.
- **The page:** `document.documentElement.scrollWidth - clientWidth` is 0,
  and the console shows no errors.

## Checked on 2026-12-19

- Chromium, 1280×800 dark and 390×844 light touch emulation. A heart
  drawn close to Wisp appeared above it without covering the headline.
  The small companions emerged and returned in both WebGL2 and the
  forced CSS fallback. Reduced motion suppressed the drawing and the
  smaller drops. In normal motion, a sample of 90 animation frame
  intervals had a median of 16.7 ms. This was a desktop measurement.
- For a repeatable speech check, place seven seconds of silence before
  a synthetic “Tell me about Kuno” in the fake microphone recording, then
  pad the end with silence so the file won't loop into the answer. Allow
  the invitation to finish, then tap again. In the cold run, invitation
  playback began in 410 ms. There were zero microphone requests at
  that point and one after the second tap. Whistle recognized the
  question, the turn request carried text, Pocket began the answer and
  the browser reached `/work/kuno`. Hosted inference was off.
- Check a repeated “tell me more”, a different project by name and a
  question about open source work on a case study. The answers should
  move to fresh evidence, switch projects and leave the current project
  context respectively. The grounded knowledge and notes tests cover
  these distinctions.
- Check the emitted `wisp-invitation.mp3` after a build. It was generated
  with the local Alba voice at 24 kHz. If its wording changes, regenerate
  it from the exact invitation text, then transcribe it to check the words.
  The invitation is a fixed line and contains no visitor audio.

## Checked in the redesign (2026-12-10)

- **Suite:** checks clean (format, lint, types), 789 tests passing, build
  green.
- **Browsers:** real Chromium through Playwright, on the dev server, with
  contact sheets at 1280×800 in light and dark and at 390×844 on a phone.
  Covered: waking, perching, pointer play, scrolling, dragging and throwing,
  the poses, going home, every phase's body, and the perch, scroll and hide
  and seek actions.
- **Fixed from those sheets:**
  - The wake swell covered the headline's last letter; Wisp now grows on
    take-off.
  - On phones, Wisp hovered over the call to action; it now peeks from the
    edge and picks the spot that covers least.
  - The tail was removed at the owner's request, and its signals moved into
    the body.
- **Independent review:** a second agent read the redesign and found twelve
  problems, all fixed and checked again in the browser:
  - Keyboard visitors could not find Wisp when it hid. Enter on the focused
    Wisp now finds it, and its label says it is hiding.
  - Hiding left the microphone open and the captions followed Wisp to its
    hiding place. The conversation now closes (after the reply, if one is
    playing) and the captions stay where they were.
  - `perch` could land on content. It now takes a clear spot by the target,
    or the clearest perch near it.
  - Under reduced motion, Wisp could stay stranded on the headline.
  - Page actions now bring Wisp out of a dot first, and a loop round a
    target always finishes.
  - A held or dragged press could swallow a later tap.
  - A phone's toolbar showing or hiding (a height-only resize) pulled Wisp
    out of its dot.
  - Wisp swelled to full size before it had left the line; peeking while
    talking cut Wisp in half; obstacles were read from the page every frame while
    scrolling; screen-reader-only text counted as a hiding place; the glyph
    blinked at the handover.
- **Hide and seek, measured** (`seek` script, six scroll positions at
  1280×800 and at 390×844): every tuck landed on a real full stop, 0 px off
  the glyph, and none in the stack trace's tour. A 37 px shift in the text
  under it kept Wisp on its dot; changing the dot's character brought it
  out. Each twinkle changed up to about 800 pixels of a 96×96 crop around
  the dot for a quarter of a second. Where no full stop was on screen, Wisp
  said so.
- **Perch actions:** on a desktop every target ended clear. On a phone they
  fall back to the edge peek (see below).

## Checked in the reimagining (2026-12-11)

- **Suite:** checks clean (format, lint, types), 875 tests passing, build
  green, react-doctor clean.
- **The body, in a lab page** that bundles the real `renderer.ts` and
  `creature.ts`: every state and act (72 cells) drew without a WebGL error,
  on light and dark. Fixed from those sheets: the blep's tongue was clipped
  away, a wink on a happy face didn't show, the yawn read as a scream, the
  sneeze squashed too flat, and sleepy eyes were blobs (lids now cut from the
  top).
- **On the site** (Chromium through Playwright, desktop and phone, light and
  dark): the welcome beside the headline, twelve acts (wave, blep, wink,
  hum, sneeze, spin, shake, gulp, yawn, giggle, sparkle, bow), a page
  change (Wisp rode the window through the scroll reset and perched about
  1.3 s later), and a 3,520 px wheel fling (in view throughout, at most 2 px
  of jitter between frames). After a ride Wisp floated half off screen; it
  now hops to a perch near where it is.
- **Loading, on a production preview** (cold, three runs each; the phone
  profile is 390×844 with a 4× slower CPU and Fast 4G):

  |                                                 | Before     | After        |
  | ----------------------------------------------- | ---------- | ------------ |
  | Wisp ready, desktop                             | 938 ms     | 616 ms       |
  | Wisp ready, phone                               | 3,069 ms   | 2,720 ms     |
  | Shader build blocking the page, desktop / phone | 21 / 12 ms | 0.1 / 0.5 ms |
  | First paint, hydration, blocking time           |            | unchanged    |

  On the desktop, Wisp now waits to take the full stop until the headline
  has risen in (about 1.6 s); it used to take it mid-rise. While resting on
  the phone profile, style recalculation fell from 83 to 35 ms and layout
  from 20 to 7 ms per three seconds. Frame pacing stayed at 16.7 ms
  with no slow frames.

- **Captions on a phone:** the welcome used to cover the headline at
  390 and 360 px. It now sits in the gap above the headline or over the
  paragraph below it.
- **Captions under a keyboard or a pinch zoom** (`window.visualViewport`
  swapped for a stand-in, so the same code runs as under a real keyboard):
  - With a 380 px keyboard on a 360 px phone, the caption used to straddle
    the keyboard's edge. It now sits beside Wisp in the visible part.
  - In a zoomed desktop window, it used to run past the right edge. It now
    sits above Wisp, inside the window.
  - The tradeoff: on the small phone, the only visible spots touch the
    headline's last line.

### Independent review, first round (2026-12-10)

Antigravity (Gemini 4 Neon, thought level xhigh) read the redesign and
reported 14 findings: 1 critical, 6 high, 5 medium and 2 low. All were
traced and fixed:

- A run of cues with no words looped forever in `CueStream`.
- Captions off made the presence layer `display: none`, which silenced
  screen readers and hid the keyboard controls.
- The day's spent mark ignored the CMS limit and raced with refunds.
- Studio-voice spend wasn't reserved, so parallel turns could overspend.
- A cough while Wisp talked dropped its sentence.
- Layout was read every frame after writes.
- Timers and listeners outlived dispose.
- Commands bypassed the CMS action and theme switches.
- The on-device ears leaked their worker and left hung promises.
- Queued studio speech wasn't cancelled after an error.
- The director revived its canvas after dispose.
- The visual viewport was ignored, and some touch targets were small.
- A `voiceschanged` listener leaked.
- Raw control tokens could reach the prompt.

### Independent review, second round (2026-12-11)

Antigravity (Gemini 4 Neon, thought level xhigh) read the whole branch
against `main` and reported 22 findings. Each was traced in the code before
anything changed. Twenty were fixed, one was already fixed, and one was
declined.

- **Fixed, and confirmed in the browser:**
  - Development builds run under React StrictMode, which disposed the
    session before mounting it again. With the dev server, Wisp couldn't
    listen and never fetched its ears: both taps ended in `idle`. With the
    fix, the second tap listens and the on-device ears load. The disposal
    now waits a task and is cancelled by the remount.
  - Saying goodbye (a long press) and tapping during the flight home ran the
    flight's landing callback. This curled Wisp up and, 650 ms later, ended
    the conversation the tap had just opened. Interrupted flights now check
    the moment first, and a late goodbye is dropped once Wisp is awake
    again. Both the production preview and the dev server keep the
    conversation open.
  - Captions stay inside the visible part of the window (see above).
- **Fixed in the shader:**
  - `pow()` of a negative number: the waking gloss line, and the rim when
    `normalize()` lands a hair over 1. While asleep the base is always
    negative, and NaN times 0 is still NaN.
  - `atan(0, 0)` at the body's centre and the eye centres.
  - Shaders still compiling when Wisp is disposed are now deleted.
- **Fixed in the body:**
  - While waking, and in a flight's windup, the listening sway added to the
    head's tilt every frame. The tilt is now set afresh each frame.
  - A hum or sparkle running into hiding or going home added to the glow
    target every frame. An act's glow is now added on top, like its sway.
  - A swallowed firefly flew into Wisp's forehead, not its mouth.
  - Under reduced motion, a wink cocked the head and hovering squashed the
    body.
  - After a page jump, the fireflies stayed at the old scroll position.
    They now come along when the ride starts.
- **Fixed in the captions:**
  - Thinking no longer counts as live, so an answer that already faded
    doesn't come back while the next question is transcribed.
  - With nothing showing, the presence layer waits at Wisp, so tabbing to
    its controls doesn't scroll the page to where the last words were.
  - The live regions announce a line repeated word for word. A resumed
    sentence isn't announced twice.
  - Secondary text (the visitor's words, notes, whispers) is 88% ink, which
    keeps it above 4.5:1 over a bright page seen through the glass.
- **Fixed elsewhere:**
  - The CSS fallback hid the headline's full stop while its disc was still
    invisible (asleep).
  - The CSS fallback's disc stretched into a tall oval with dot eyes: its
    padding was a percentage of the page's width, not the disc's.
  - Translucent ink was read twice too bright: `getImageData()` is
    unpremultiplied.
  - The welcome was marked as seen when Wisp was put away while its words
    loaded.
  - A press held while Wisp was disposed could act on the dead instance.
  - Each frame wrote styles that hadn't changed and then read layout for
    the captions. Reads now come first and writes happen only on change.
    The stage bounds are measured a few times a second, not every frame.
  - The creature's springs are listed once, not in a new array every
    frame.
- **Already fixed:** the caption bubble ignored the visual viewport.
- **Declined:** the page watcher in `soul-store.ts` is one debounced
  observer per document by design. It keeps the last case study read while
  Wisp is put away and doesn't grow. The other per-frame allocations (the
  uniforms object, firefly views) were left alone: frame pacing holds at
  16.7 ms on the slowed phone profile.
- **Measured after the fixes** (phone profile, Wisp's live window, 2.85 s,
  171 frames, two traces):
  - script fell from 90 to 84 ms;
  - style recalculation from 35 to about 29 ms;
  - forced style and layout from 23 to 17 ms.

  Ready time, first draw and frame pacing are unchanged.

## Known limits

- **Not tried on real devices.** No real iPhone or Android phone was used,
  and no Firefox. iOS audio handling is tested against fakes
  (`src/test-support/web-audio.ts`).
  - On some iPhones the `play-and-record` audio session may route sound to
    the earpiece.
  - The 1.5 s grace before a stalled audio clock falls back to the browser
    voice is a guess.
- **Safari is single-threaded.** WebKit ignores COEP `credentialless`, so
  the on-device voice runs on one thread there.
- **A phone's peek can touch a card.** Peeking, half of Wisp shows at the
  window's edge. Where a card runs to that edge it can overlap the card's
  rounded border, though never its words.
- **The email's dot hides the ears.** Being the email's dot, Wisp keeps an
  open microphone open, but the light inside its rim is hidden for those six
  seconds.
- **Hide and seek uses what is on screen.** With no full stop in view, Wisp
  says so rather than flying off to hide elsewhere. A dot scrolled under the
  dock is assumed to still be there.
- **Card perches are rare in tight grids.** The gap between rows is smaller
  than Wisp, so clearance usually rejects them; it uses them where there is
  room.
- **Low-end GPUs are untested.** The canvas is small (about 130 CSS px, at
  most 2× pixel density, 1.5× on low-power devices) and frames held at
  16.7 ms on the machine used, but the shader was not run on an old phone's
  GPU.
- **A phone has little room for words.** Beside Wisp on a narrow phone the
  bubble can cover the status label or the paragraph's first lines; it
  keeps off the headline.
- **Large chunk warning.** The build warns that the main client chunk is
  over 500 kB. Only Wisp's small boot code is in it; the shader, voice and
  life engine load lazily.
