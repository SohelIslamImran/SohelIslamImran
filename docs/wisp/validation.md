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

Use the pinned Bun canary (`AGENTS.md`): older Bun builds lack test APIs the
suite relies on, such as `vi.unstubAllGlobals`, and `scripts/ci/*` stop
early on any other Bun.

What the Wisp tests cover:

| Area                                                               | Tests                                                                                      |
| ------------------------------------------------------------------ | ------------------------------------------------------------------------------------------ |
| Body: poses, ears, waking, uniforms, every face has a pose         | `lib/wisp/creature.test.ts`                                                                |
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

- **Asleep:** before Wisp loads, the headline's full stop is an ordinary
  glyph. It breathes while Wisp loads.
- **Waking:** the gloss sweep and swell. Wisp never covers the last letter,
  and the glyph is hidden once Wisp is out.
- **Perches:** Wisp sits at heading ends and card edges, never on text or
  controls. On a phone it peeks from the right edge and the call to action
  stays clear.
- **Every phase:** listening (light inside the rim, a head tilt), thinking
  (`…`), speaking (the mouth), `?` and `!`.
- **Actions:** the email's dot pops out after a few seconds. Scroll stops at
  sections. Hiding tucks Wisp into a full stop on screen (never in the stack
  trace's tour), exactly on the glyph; the dot twinkles every 7 s, and a tap
  or Enter on the focused Wisp finds it. With no full stop on screen, Wisp
  says so.
- **Reduced motion:** no hops or bounce, and the spotlight simply appears.
- **The page:** `document.documentElement.scrollWidth - clientWidth` is 0,
  and the console shows no errors.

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
- **Commands ignore some CMS switches.** Visitors' own commands still run
  when the CMS turns page actions or theme control off; those switches only
  limit Wisp's replies.
- **Duplicated demo list.** `server/wisp/knowledge.server.ts` keeps its own
  copy of which projects have demos (from `routes/work_.$slug.tsx`). Update
  both together.
- **Large chunk warning.** The build warns that the main client chunk is
  over 500 kB. Only Wisp's small boot code is in it; the shader, voice and
  life engine load lazily.
