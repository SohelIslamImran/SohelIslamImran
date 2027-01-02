# Motion, interaction and accessibility review (round 8)

## Overall: 8.9/10 (round 7: 8.7, round 6: 8.5, round 5: 8.0, round 4: 7.8, round 3: 7.4, round 2: 6.8, round 1: 6.0)

Most of this round's claims hold when measured. Some hold only in part, and one fails.

What holds:

- **Transition tokens:** sub-400ms transitions are on the four tokens. Computed sub-400ms transition durations on the visitor pages went from seven off-token values to one: a 220ms arrow nudge on /links that comes from a Tailwind class, not a stylesheet. There are now 20 distinct durations (R7: 25).
- **Story depth pills:** 44px tall on phone.
- **Hero Résumé ring:** the accent ring.
- **Hero trace card:** fits 1440x900 with 29px to spare.
- **Supports status line:** sans, 14px.
- **Kuno diagram:** clearer of its caption at every width. This came with the extra 16px of stack height.

What holds only in part:

- **Metric source links:** 42px boxes, which give about 44px of hit area.
- **Wisp perches:** behave on desktop. In 49 samples Wisp never sat centred on a card, and the only text it touches is the line ends it is designed to perch on. On phone it often rests on cards: 26 of 59 samples. Most of these are right-edge peeks over a card, because the code exempts peeks from the card check. Fireflies and drifting motes still cross text on phone.

What fails:

- **"Read on LinkedIn":** 39px tall, not 44.

Nothing visitors feel has regressed.

## Ratings

| Item                                                                                                     | R1  | R7  | R8      | Note                                                                                                                                                                                                                                                                                                                                                           |
| -------------------------------------------------------------------------------------------------------- | --- | --- | ------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Nav dock (desktop)                                                                                       | 8   | 8   | 8       | Unchanged                                                                                                                                                                                                                                                                                                                                                      |
| Nav dock (phone)                                                                                         | 7   | 8   | 8       | Unchanged                                                                                                                                                                                                                                                                                                                                                      |
| Hero CTAs                                                                                                | 7   | 8.5 | **9**   | "Résumé →" is now a 101x44 pill with a 2px accent ring at offset 2 (`rgb(165,191,244)` dark, `rgb(0,102,214)` light). Correction to R7: the "ink ring" I reported was the first frame of `transition-colors`, which also animates `outline-color`. The ring still fades in from ink over 200ms (see Regressions)                                               |
| Hero StackTrace                                                                                          | 6   | 9   | 9       | Fits 1440x900 (card bottom 871 of 900). It is still a fixed 779px tall, so it is cut at 1536x864 (7px), 1280x800 (73px) and 1366x768 (104px). The tour now starts at 5.0s with no input (R7 6.3s), then holds each layer about 1.6-1.8s and goes idle at 15.2s. Play/Pause labels are correct, and the tour never runs under `reduce`                          |
| Hero trace log                                                                                           | 5   | 6.5 | 6.5     | Now in two columns on desktop. Rows are still 12px mono, and six are visible on phone                                                                                                                                                                                                                                                                          |
| Wisp in gutter / perches                                                                                 | 6   | 7.5 | **8**   | Desktop: the body is never centred on a filled or bordered surface (49 samples on 5 pages). One sample straddles the map card's right edge at the end of "…then Paris.". Phone: 26/59 samples are on a surface (8 of them on the résumé sheet), mostly right-edge peeks. 7/59 are within 8px of a text line box, 4 of them line-end perches (see Measurements) |
| Wisp, reduced motion                                                                                     | 5   | 7   | 7       | Unchanged. 8.0 rAF/s at rest. Frames 500ms apart still differ by up to 22.7% of pixels (R7 20.6%). The docs sentence ("only breathes faintly and blinks") is unchanged and still not true                                                                                                                                                                      |
| Bento                                                                                                    | 5   | 8   | **8.5** | Metric source links are 203x42 and 159x42 boxes, with a hit area of about 44 (`-my-2 py-3`). The Invite hit area is still about 78x45                                                                                                                                                                                                                          |
| CountUp / RollingNumber                                                                                  | 4   | 7.5 | 7.5     | Unchanged                                                                                                                                                                                                                                                                                                                                                      |
| Project cards                                                                                            | 5   | 8.5 | 8.5     | Unchanged                                                                                                                                                                                                                                                                                                                                                      |
| Project illustrations                                                                                    | 5   | 6.5 | 6.5     | Unchanged. 16 infinite loops on /work: 0 in view on desktop, 12 on phone. /work/kuno: 12 on desktop, 16 on phone                                                                                                                                                                                                                                               |
| Career timeline                                                                                          | 7   | 8   | 8       | Unchanged                                                                                                                                                                                                                                                                                                                                                      |
| Supports (How I work)                                                                                    | 6   | 7.5 | 7.5     | The status line is sans 14px, and the two closing lines are merged into one 21px lead. Pillars still have `cursor: auto`, with no grab cue                                                                                                                                                                                                                     |
| Contact                                                                                                  | 7   | 8.5 | 8.5     | Unchanged                                                                                                                                                                                                                                                                                                                                                      |
| /work/kuno                                                                                               | 6   | 7.5 | **8**   | Gap from the bottom plane to the caption, at rest / with Release selected: 18/36 at 1440 (R7 2/20), 29/47 at 768, 42/61 at 390 and 360. The anatomy loops are unchanged                                                                                                                                                                                        |
| /story                                                                                                   | 7   | 8   | **8.5** | All six phone depth pills (and the six chapter rows) are 44px tall. The desktop rail links are 230x34, which is fine for a pointer                                                                                                                                                                                                                             |
| /resume                                                                                                  | 7   | 8.5 | 8.5     | "Read on LinkedIn" is 120x39 at both widths (`py-2.5` on an 18.85px line), so the 44px claim fails. The filter input is still 304x40 on phone (324x28 on desktop). Dates are now sans 14px                                                                                                                                                                     |
| /links                                                                                                   | 7   | 8.5 | 8.5     | Unchanged. Stretched tiles. The arrow nudge is the last off-token transition (220ms)                                                                                                                                                                                                                                                                           |
| Timing system                                                                                            | –   | 7.5 | **8.5** | Transitions are done: one off-token value live. Keyframe animations below 400ms are still literals (see Measurements)                                                                                                                                                                                                                                          |
| Unchanged: headline 7, map, testimonial, footer, /work index 7.5, field notes, 404, palette, route 7.5-8 |     |     |         |                                                                                                                                                                                                                                                                                                                                                                |

## Measurements vs round 7

All scripts are in `/tmp/critic-motion/`. I reused the R6/R7 scripts (`r6dur`, `r6tap`, `r6foc`, `r6raf`, `r6wdiff2`, `r6tour`, `r6lbl`, `r7anim`, `r7kuno2`). New this round: `r8res.mjs` (Résumé ring), `r8rule2.mjs` (matched outline rules), `r8hit.mjs` (hit areas), `r8hero.mjs` (trace fit, supports font), `r8perch.mjs` / `r8perch_body.mjs` (Wisp position against text and surfaces), `r8motes.mjs`, `r8shot.mjs` and `r8misc.mjs`. Raw outputs are in `o8*.txt`.

- **Transition durations** (computed, 8 visitor pages, Wisp excluded):

  | Duration                       | Uses                                                                 | R7       |
  | ------------------------------ | -------------------------------------------------------------------- | -------- |
  | 150ms                          | 8                                                                    | 4        |
  | 200ms                          | 129                                                                  | 114      |
  | 220ms                          | 1 (`/links` arrow, `duration-[220ms]` in `src/routes/links.tsx:148`) | 13       |
  | 300ms                          | 83                                                                   | 59       |
  | 160, 240, 260, 320, 360, 380ms | 0                                                                    | all live |
  - 20 distinct values (R7: 25).
  - In source, the sub-400ms transition literals left in `src/styles` are delays (`home.css:605`, `capabilities.css:87,124`) and the 120ms reduced-motion fallbacks (`tailwind.css:2033-2078`).
  - Outside `src/styles`:
    - `src/components/work/project-poster.css:56` has `transition-duration: 240ms, 700ms` on tilt. This is off-token.
    - `stack-anatomy.css:9-12` has `300ms` written out, not `var(--motion-…)`.
  - Still literal in keyframe `animation` shorthands, which the claim did not cover:

    | Animation                                      | Duration        |
    | ---------------------------------------------- | --------------- |
    | popover in / out                               | 240 / 180       |
    | `fade-in`                                      | 320             |
    | route outlet / recede / rise                   | 240 / 240 / 280 |
    | `home-rise`, `st-print`, `st-dot-in`, `ws-pop` | 360             |
    | `resume-paper`                                 | 340             |
    | `theme-fallback-wash`                          | 260             |
    | `rmap-arrive`                                  | 240             |
    | `anatomy-excerpt-in`                           | 220             |

- **Hero Résumé focus** (`r8res.mjs`, screenshot `r8res-dark.png`):
  - Immediately after Tab, the computed `outline-color` is `rgb(210,210,215)`.
  - 600ms later it is `rgb(165,191,244)`.
  - The matched rules (`r8rule2.mjs`) all resolve to `var(--theme-focus)`. The ink comes from the `transition-colors` list, which includes `outline-color`, starting from `currentColor`.
  - Shape: a pill ring, `radius full`, offset 2px.
- **Targets under 44px on phone** (`r6tap.mjs` + `r8hit.mjs`, scanned with `elementFromPoint`):

  | Page                                    | R8                                             | R7              |
  | --------------------------------------- | ---------------------------------------------- | --------------- |
  | Home                                    | None (Invite hit area 78x45)                   | None            |
  | /story (bar open)                       | None: pills 50-111 x 44, chapter rows 336x44   | Six pills at 36 |
  | /resume                                 | Filter input 304x40, "Read on LinkedIn" 120x39 | 40 and 36       |
  | /links, /work, /work/kuno, /field-notes | None                                           | None            |

  Desktop metric links are 42 boxes with a 44 hit area (R7: 26). Footer links are still 29-40 wide by 44 tall.

- **Hero trace fit** (`r8hero.mjs`): the trace card runs from y=92 to 871 at every desktop size, with no `vh` scaling.

  | Viewport | Card         |
  | -------- | ------------ |
  | 1440x900 | Fits         |
  | 1536x864 | Cut by 7px   |
  | 1280x800 | Cut by 73px  |
  | 1366x768 | Cut by 104px |

- **Tour, desktop:**

  | Case               | Tour starts at                                                            |
  | ------------------ | ------------------------------------------------------------------------- |
  | No input           | 5.01s (layers at 6.81, 8.45, 10.20, 11.83, Release 13.60; idle at 15.18s) |
  | Pointer at 1.1s    | 2.97s                                                                     |
  | 40px wheel at 0.9s | 2.18s                                                                     |
  | Shift at 1.0s      | 2.24s                                                                     |

  Labels: the corner button reads "Play the layer tour" while waiting and "Pause the layer tour" while running. Under `reduce` it stays on "Play" and "Send a request".

- **Running animations at 2.5s** (`r7anim.mjs`):

  | Page       | Desktop                       | Phone                 |
  | ---------- | ----------------------------- | --------------------- |
  | Home       | 9 running, 2 infinite in view | 2 infinite, 0 in view |
  | /work      | 16 infinite, 0 in view        | 12 in view            |
  | /work/kuno | 12 in view                    | 16 in view            |
  | /story     | 0 infinite                    | 0 infinite            |

  The same as R7, apart from the home desktop running count (4 → 9).

- **rAF and pixels under `reduce`:**
  - rAF per 2s window: 8.0 8.0 8.0 8.0 7.5 8.0, with 0 CSS animations.
  - Changed pixels between frames 500ms apart: 0.6%, 0.5%, 0.4%, 0.9%, **22.7%** (max delta 178). R7: 20.6%.
- **Wisp positions** (`r8perch_body.mjs`):
  - Method: scroll in 700px steps and wait 3.5s. Find the body by diffing the canvas region with it hidden; a threshold of 110 drops most of the halo. Then take the distance to the nearest visible text line box, and walk up from the body's centre for a filled (alpha > 0.04) or bordered ancestor.
  - Desktop 1440x900: 49 samples, **0** on a surface.
    - With the 40 threshold (halo included), 2 samples come within 10px of text. Both are designed line-end perches: the headline full stop, and after "Bugfixers" (`r8-_-4900-1440-6000.png`).
    - One sample (`r8-_-3500-1440-6000.png`) is not counted as on a card, because its centre is 17px outside it, but it covers the map card's border at the end of "Teams in New Jersey, then Paris.". `onCard` tests only the centre point.
  - Phone 390x844: 59 samples.
    - **26 on a surface:** 8 on the résumé sheet, which covers the page; 11 on project and depth cards; 7 others (story planes, a figure, list items, the contact card). Most have a body width of 38-56px, which means a right-edge peek. Peeks are exempt from the card penalty in `floatSpot` (`!candidate.peek && onCard`).
    - **7 within 8px of a text line box.** The 0px cases are next to the "In 2020…" lede on /story, "A B2B learning platform…" on /work/kuno and "I joined as an intern…" on /résumé. Visually the body sits beside the last word of the line, inside its line box. The halo covers body text in most phone samples (`r8phone-montage*.png`).
- **Motes and fireflies** (`r8motes.mjs`, 60 polls 250ms apart, element centre hit-tested against text glyph boxes):

  | Viewport | Motes over text | Fireflies over text |
  | -------- | --------------- | ------------------- |
  | Desktop  | 0 of 94         | 0 of 74             |
  | Phone    | 4 of 8          | 13 of 87            |

  Phone motes were over "secure" in the headline. The fireflies crossed timeline dates and card copy. Motes are tested only where they spawn, and they drift. Fireflies are not tested at all.

- **Kuno:** see the table row. The stack box now ends 32-40px above the caption, and planes have 18px or more of clearance at rest at every width.
- **Focus:** the order is unchanged (one backward jump, from the hero CTAs up to the trace controls, as in R7). Every stop has a 2px accent ring once its transition settles.

## Regressions and bugs

- **No regressions visitors would feel.**
- **The "Read on LinkedIn" 44px claim fails.** It measures 39px (`inline-block py-2.5` on an 18.85px line). Use `py-3` with `-my-1`, or `min-h-11 inline-flex items-center`.
- **Focus rings fade in from the text colour.** Any control with `transition-colors` also animates `outline-color` from `currentColor`. The ring shows ink or grey for the first ~150-200ms, then turns accent. It is harmless, but it is the reason R7 reported an ink ring. Either set `outline-color: var(--theme-focus)` outside `:focus-visible`, or drop `outline-color` from the transition list.
- **Wisp perches on phone.** Peeks are exempt from the card check, so "never sits on cards" is not true on phone: 26/59 samples were on a surface. The 8px text clearance is enforced on a 3x3 sample grid. Body-to-line-box gaps of 0-3px still occur beside ledes. Fireflies are never tested against text, and motes only where they spawn.
- **The trace card is still a fixed 779px tall.** It fits 1440x900 but is cut on the commonest laptop sizes below it (1536x864, 1366x768, 1280x800).
- **Still open from R7:**
  - Wisp under `reduce` changes expression, twinkles and shifts hue. The docs say otherwise.
  - 12-16 infinite illustration loops are in view on phone.
  - The /resume filter input is 40px tall.
  - Supports has no grab cue.

## What each item below 10 needs (ranked)

1. **Per-element play state for illustrations** (/work, /work/kuno). Toggle `animation-play-state` per poster or anatomy tile with an `IntersectionObserver`, and on phone let one anatomy tile animate at a time. 12-16 infinite loops in view on phone is still the largest motion load, and it has not changed in six rounds.
2. **Wisp at rest under `reduce`.** Keep only a blink and a faint breath: no expression swaps, sparkle or hue drift. Then the docs sentence (`docs/wisp/architecture.md:103-106`) becomes true. Add a two-frame pixel-diff step to `validation.md`; it should stay under ~3%.
3. **Wisp on phone:**
   - Apply `onCard` to peeks too, or test the whole footprint and not only its centre.
   - Skip fireflies whose position crosses a text box, and fade motes as they drift over text.
   - Keep the halo off body copy, or dim it while Wisp floats beside a paragraph.
4. **Finish the last sub-44px targets:**
   - "Read on LinkedIn": 39 → 44.
   - /resume filter input: 40 → 44 (`min-h-11`).
5. **Tokens in keyframes and component CSS.** Move the sub-400ms `animation` durations to tokens:

   | Now     | Animations                        | Token   |
   | ------- | --------------------------------- | ------- |
   | 240/180 | popover                           | 200/150 |
   | 320     | `fade-in`                         | 300     |
   | 240/280 | route rise / recede               | 200/300 |
   | 360     | `home-rise`, `st-print`, `ws-pop` | 300     |
   | 340     | `resume-paper`                    | 300     |
   | 260     | wash                              | 300     |
   | 220     | `anatomy-excerpt`                 | 200     |

   Also:
   - `project-poster.css:56` (240 → 200).
   - `/links` arrow (220 → `--motion-control`).
   - The literal 300ms in `stack-anatomy.css`.

Smaller items:

- Keep the focus ring's colour constant (see Regressions).
- Supports: `cursor: grab` / `grabbing` and a small hover lift on the pillars.
- Trace card height: scale it with `min(…, 100svh - top)` so it also fits 1366x768 and 1536x864.
- Trace log: 13px rows, and 3 rows on phone.
- CountUp: show the final value on a return visit.
- Contact: show the hint once, on first view.
