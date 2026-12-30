# Motion, interaction and accessibility review (round 7)

## Overall: 8.7/10 (round 6: 8.5, round 5: 8.0, round 4: 7.8, round 3: 7.4, round 2: 6.8, round 1: 6.0)

Three of the five claims hold when measured:

- **Hero tour:** each layer now holds for 1.69-1.74s, and the pass runs once. The corner button reads "Play the layer tour" for the whole wait and turns to "Pause" only once the tour moves.
- **"Copy email":** the label is one line, centered on the icon, at 320, 360 and 390px.
- **Kuno diagram:** it no longer reaches its caption at any width I tried.

The other two hold only in part:

- **Timing tokens:** the pass converted the one-line `transition:` declarations and the `[data-tilting]` duration overrides. It missed every multi-line shorthand list. Computed durations on visitor pages still show the same off-token set below 400ms (160, 220, 240, 260, 320, 360, 380), with 25 distinct values (R6: 26).
- **Wisp docs:** they now say that at rest under `reduce` it "only breathes faintly and blinks". Frame captures show more than that. Its expression changes (closed-eye smile, a wink), a sparkle twinkles, and its glow shifts from blue to warm. Up to 20.6% of the crop changes between frames 500ms apart, the same as R6.

I also have a correction to R6. The /links tiles pass. Their stretched `::after` gives every tile a hit area of at least 70px tall. In R6 I measured the anchors' own 22px boxes.

## Ratings

| Item                                                                                                     | R1  | R6  | R7      | Note                                                                                                                                                                                                                                                           |
| -------------------------------------------------------------------------------------------------------- | --- | --- | ------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Nav dock (desktop)                                                                                       | 8   | 8   | 8       | Unchanged. Every stop is 44px tall with a 2px accent ring                                                                                                                                                                                                      |
| Nav dock (phone)                                                                                         | 7   | 8   | 8       | Unchanged                                                                                                                                                                                                                                                      |
| Hero CTAs                                                                                                | 7   | 8.5 | 8.5     | Unchanged. The "Résumé →" focus ring is still `rgb(210,210,215)`; every other control uses the accent ring `rgb(165,191,244)`                                                                                                                                  |
| Hero StackTrace                                                                                          | 6   | 8.5 | **9**   | Holds about 1.7s per layer (R6 0.75s), so each layer can be read. A full pass is about 10s and the Pause control is present, so WCAG 2.2.2 is met. "Play" shows during the wait (R6 said "Pause"). Hovering it still holds the tour. Never runs under `reduce` |
| Hero trace log                                                                                           | 5   | 6.5 | 6.5     | Unchanged. 12px rows, six on phone                                                                                                                                                                                                                             |
| Wisp in gutter                                                                                           | 6   | 7.5 | 7.5     | Unchanged                                                                                                                                                                                                                                                      |
| Wisp, reduced motion                                                                                     | 5   | 7   | **7**   | Still 8.0 rAF/s at rest, and a pointer brings back every frame (32.5/s, then 8 within 2s). The docs are closer but still understate what changes (see Regressions)                                                                                             |
| Bento                                                                                                    | 5   | 8   | 8       | Unchanged. The Invite hit area is about 78x45. Desktop metric source links are 26px tall                                                                                                                                                                       |
| CountUp / RollingNumber                                                                                  | 4   | 7.5 | 7.5     | Unchanged                                                                                                                                                                                                                                                      |
| Project cards                                                                                            | 5   | 8.5 | 8.5     | Unchanged                                                                                                                                                                                                                                                      |
| Project illustrations                                                                                    | 5   | 6.5 | 6.5     | Unchanged. 16 infinite loops on /work: 0 in view on desktop, 12 on phone                                                                                                                                                                                       |
| Career timeline                                                                                          | 7   | 8   | 8       | Year separators are now plain text. No motion change                                                                                                                                                                                                           |
| Supports (How I work)                                                                                    | 6   | 7.5 | 7.5     | Unchanged. Still no `cursor-grab`                                                                                                                                                                                                                              |
| Contact                                                                                                  | 7   | 8.5 | 8.5     | Unchanged                                                                                                                                                                                                                                                      |
| /work/kuno                                                                                               | 6   | 7   | **7.5** | Gaps from the bottom plane to the caption, at rest / with Release selected: 2/20px at 1440, 13/31 at 768, 26/45 at 390 and 360. The same with motion on. The anatomy loops are unchanged: 12 in view on desktop, all 16 on phone                               |
| /story                                                                                                   | 7   | 8   | 8       | Unchanged. The six phone depth pills are still 36px tall                                                                                                                                                                                                       |
| /resume                                                                                                  | 7   | 8   | **8.5** | The "Copy email" label is one line and centered (label 24px tall, center y=26 in a 52px button, the same as the icon). The button is 135px wide at 320, with no overflow. Still open: the filter input is 304x40 and "Read on LinkedIn" is 286x36 on phone     |
| /links                                                                                                   | 7   | 7   | **8.5** | Correction, not a code change. Each tile's `a::after` (`absolute; inset 0`) covers the whole tile. The smallest measured hit area is 280x102 on phone (X) and 280x70 on desktop. All 14 pass 2.5.5                                                             |
| Timing system                                                                                            | –   | 7.5 | **7.5** | The tokens now reach the one-line declarations and the tilt overrides, but not the multi-line transition lists. See Measurements                                                                                                                               |
| Unchanged: headline 7, map, testimonial, footer, /work index 7.5, field notes, 404, palette, route 7.5-8 |     |     |         |                                                                                                                                                                                                                                                                |

## Measurements vs round 6

All scripts are in `/tmp/critic-motion/`: the R6 ones reused, plus `r7links.mjs`, `r7kuno*.mjs`, `r7copy2.mjs`, `r7wframes.mjs` and `r7anim.mjs`. I polled every 50-100ms, so times are ±100ms.

- **Tour, desktop, no input:** it starts at **6.28s** (R6 4.39s; `AUTO_RUN_IDLE_MS` 4000 plus hydration). It then holds each layer:

  | Layer   | Starts at |
  | ------- | --------- |
  | Act 0   | 6.28s     |
  | Act 1   | 7.96s     |
  | Act 2   | 9.67s     |
  | Act 3   | 11.36s    |
  | Act 4   | 13.10s    |
  | Release | 14.77s    |

  The tour is idle at **16.23s**, with 0 `st-*` animations. One pass takes about 9.95s (R6 5.3s).

- **Tour after a nudge:**

  | Nudge                        | Tour starts after          |
  | ---------------------------- | -------------------------- |
  | 40px wheel scroll            | 0.44s                      |
  | Shift key                    | 0.94s                      |
  | Pointer in the hero          | 1.18s                      |
  | Pointer in the window corner | 0.72s                      |
  | Pointer resting on the trace | Never, within 5s (correct) |

  On phone, after a 300px scroll or a scroll into view, it starts after 0.53-0.55s, then runs the same 1.7s steps and stops at 11.4s.

- **Corner button and send label** (`r6lbl.mjs`):
  - At 1s and 5s (waiting), the corner button reads **"Play the layer tour"** (R6 "Pause").
  - At 8s and 14s (running), it reads "Pause the layer tour" and the send button's visible label is "Pause".
  - Under `reduce` it stays on "Play" and "Send a request".
- **Running animations** at 2.5s:

  | Page               | R7                            | R6   |
  | ------------------ | ----------------------------- | ---- |
  | Home desktop       | 4 running, 2 infinite in view | Same |
  | /work desktop      | 16 infinite, 0 in view        | Same |
  | /work phone        | 16 infinite, 12 in view       | Same |
  | /work/kuno desktop | 16 infinite, 12 in view       | Same |
  | /work/kuno phone   | 16 infinite, 16 in view       | Same |
  | /story             | 7, 0 infinite                 | Same |

  R6 counted 17 because it included one non-infinite `chrome-wordmark-rise`.

- **rAF rate** in 2s windows:

  | Case                     | rAF/s                         |
  | ------------------------ | ----------------------------- |
  | `reduce`, home           | 5.5, then 8.0 8.0 7.5 8.0 8.0 |
  | `reduce`, home at y=2500 | 8.0                           |
  | `reduce`, phone          | 8.0                           |
  | `reduce`, /work          | 8.0                           |
  | `reduce`, pointer burst  | 32.5, then 8.0 within 2s      |
  | `no-preference`, home    | 52-66                         |
  | `no-preference`, /work   | 60-80                         |

  Same as R6. 0 CSS animations run under `reduce`.

- **Wisp pixels under `reduce`** (170px crop, after 6s idle, no pointer):
  - 500ms apart, changed pixels (more than 8 levels): 0.8%, 0.6%, 0.2%, **8.6%, 20.6%** (max delta 166).
  - With `no-preference`: 18-31%.
  - 24 frames 250ms apart (montage at `/tmp/critic-motion/wmontage.png`) show:
    - A blink, which the docs mention.
    - A switch to a closed-eye smile that holds about 1.5s.
    - A wink.
    - A sparkle that travels around the top-right of the body.
    - The halo going from blue to warm white and back.

  So it does more than "breathe faintly and blink". The new `validation.md` step only checks the frame rate, so it would pass this.

- **Transition durations** (computed, 8 visitor pages, Wisp excluded):
  - On the tokens: 150ms (4 uses), 200ms (114), 300ms (59).
  - Off the tokens, live below 400ms: **160** (`st-panel`, skill chip press, link tile and link row press), **220** (13 uses: `.st-pull`, `.st-tab`, the map `path`), **240** (`st-panel` translate, `hw-readout`, `hw-reset`), **260** (`st-tab-lead`, `.resume-entry`, skill chip opacity), **320** (`.st-plane`), **360**, **380**.
  - **25 distinct values** (R6 26).
  - In source, the round-7 diff changed about 25 lines, all one-line declarations or `[data-tilting]` overrides. Still hard-coded:

    | File               | Lines                                       | Values      |
    | ------------------ | ------------------------------------------- | ----------- |
    | `home.css`         | 146-147                                     | 220         |
    | `home.css`         | 364-367 (`.st-pull`)                        | 220         |
    | `home.css`         | 533-536 (`.st-plane`)                       | 320         |
    | `home.css`         | 724-725 (`.st-tab`)                         | 220         |
    | `home.css`         | 763-764                                     | 260/360     |
    | `home.css`         | 76, 85                                      | 380/360     |
    | `resume-links.css` | 134-145 (`.resume-entry`)                   | 260         |
    | `resume-links.css` | 615                                         | 160         |
    | `tailwind.css`     | 1979-1981                                   | 260/160     |
    | `tailwind.css`     | 1995-1996                                   | 320         |
    | `tailwind.css`     | 2026                                        | 160         |
    | `tailwind.css`     | 659-684 (theme cross-fade on 26 properties) | 240         |
    | `tailwind.css`     | 156-158 (popover in/out, fade-in)           | 240/180/320 |
    | `capabilities.css` | (5 uses)                                    | 220         |

    Visitor CSS has 33 off-token sub-400ms values outside `animation`.
- **/links hit areas** (`r7links.mjs`): I scrolled each anchor to the center and scanned `elementFromPoint`.

  | Viewport | Anchor boxes   | Hit areas        |
  | -------- | -------------- | ---------------- |
  | Phone    | 10-186 x 22    | 280-348 x 84-154 |
  | Desktop  | 10-275 x 22-25 | 272-544 x 70-218 |

  Every tile passes.

- **Kuno anatomy:** see the table row for the clearances. The stack box now ends 32-40px above the caption (`ROW * 6 + 32`). Desktop at rest has only 2px between the bottom plane's box and the caption. It is clear, but a glow or shadow under that plane can get close.
- **Copy email:**

  | Width | Button |
  | ----- | ------ |
  | 320   | 135x52 |
  | 360   | 155x52 |
  | 390   | 170x52 |

  Alternate labels: "Copy email" 81px, "Copied" 52px, "Couldn't copy" 101px, all on one line. `scrollWidth` equals `clientWidth` and the page has no horizontal overflow. The R6/R7 stills (`phone-dark-resume-00.jpg`) show the fix.

- **Focus (first 30 Tabs on home):** every stop has a 2px ring, all accent except "Résumé →" (ink). The order is unchanged.
- **Phone targets under 44px:**

  | Page                            | Targets under 44px                |
  | ------------------------------- | --------------------------------- |
  | Home                            | None (Invite hit area 45)         |
  | /links                          | None (stretched tiles)            |
  | /resume                         | Filter input 40, LinkedIn link 36 |
  | /story                          | Six depth pills at 36 (bar open)  |
  | /work, /work/kuno, /field-notes | None                              |

  Footer links are 29-40px wide by 44px tall, as in R6.

## Regressions and bugs

- **No motion or accessibility regressions.**
- **Wisp docs still overstate how still it is under `reduce`.** At rest it changes expression (smile, wink), twinkles a sparkle and shifts its glow color, all stepped at 8fps. Either:
  - suppress idle expression changes, the sparkle and the hue drift under `reduce`, so that only the blink and a breath stay; or
  - list them in `docs/wisp/architecture.md:105-107`.

  Also make the `validation.md` step compare two frames, not only count rAF calls.

- **The token claim is overstated.** The one-line declarations moved to the tokens; the multi-line transition lists did not. The visible hover and press timings on the hero trace (`.st-pull`, `.st-tab` 220ms, `.st-plane` 320ms), `.resume-entry` (260ms) and the tile and chip press (160ms) are the same as in R6.
- **Still open from R6:** the "Résumé →" ink focus ring, and the 36px phone story pills, /resume filter input and LinkedIn link.

## What each item below 10 needs (ranked)

1. **Per-element play state for illustrations** (/work, /work/kuno): toggle `animation-play-state` per poster or anatomy tile with an `IntersectionObserver`, and on phone let only one anatomy tile animate at a time. 12-16 infinite loops are in view on phone. This is the largest motion load and is unchanged for five rounds.
2. **Finish the token pass in the multi-line lists.** These are the hover and press timings visitors feel:

   | Selector                                                   | Now     | Should be |
   | ---------------------------------------------------------- | ------- | --------- |
   | `.st-pull`, `.st-tab`, map path, capabilities              | 220     | 200       |
   | `.st-plane`, `[data-slot="footer-wordmark"]` area, fade-in | 320     | 300       |
   | `.resume-entry`, `st-tab-lead`, skill chip opacity         | 260     | 300       |
   | Tile and chip press                                        | 160     | 150       |
   | Popover                                                    | 240/180 | 200/150   |

   Decide whether the 240ms theme cross-fade gets its own token. Visitor sub-400ms durations would drop from 7 off-token values to 0.

3. **Wisp at rest under `reduce`:** keep only a blink (preferably a fade) and a faint breath. No expression swaps, sparkle or hue drift. Then make the docs sentence true and add a pixel-diff step to validation.
4. **Remaining sub-44px targets:**
   - /story phone depth pills: `min-h-11`.
   - /resume phone: filter input `min-h-11`, and pad "Read on LinkedIn" (36px tall on phone, 17px on desktop).
   - Desktop metric source links: 26px.
5. **Supports drag cue:** `cursor: grab`/`grabbing` and a small hover lift on the pillars.

Smaller items:

- Use the accent focus ring on the hero "Résumé →" link.
- Trace log: 3 rows on phone.
- CountUp: show the final value on a return visit.
- Contact: show the hint once on first view.
- Wisp's rest point at 1280px and below.
- Optional: the tour is idle for 6.3s on a desktop load with no input (R6 4.4s). That is fine for motion but late for discovery. The Play button covers it.
