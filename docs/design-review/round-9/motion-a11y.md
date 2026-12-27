# Motion, interaction and accessibility review (round 9)

## Overall: 9.0/10 (round 8: 8.9, round 7: 8.7, round 6: 8.5, round 5: 8.0, round 4: 7.8, round 3: 7.4, round 2: 6.8, round 1: 6.0)

The target and timing claims hold when measured. The Wisp claims hold only in part.

What holds:

- **"Read on LinkedIn":** now 120x47 on both widths (R8: 39).
- **Metric source links:** 46px boxes with a 48px hit area on desktop. On phone the label wraps, so they are 142x64.
- **`/links` arrow:** computes to 0.2s, which is `--motion-control`.
- **Short keyframe animations:** route outlet, recede and rise; `home-rise`, `st-print`, `st-dot-in`, `ws-pop`, `resume-paper`, the theme wash and `rmap-arrive` are all on tokens now.
- **Wisp at rest under `reduce`:** the fizz is gone. The docs now name what still changes (blinks, expression, colour), which is mostly true.

What holds only in part:

- **Wisp's card check** now samples a 3x3 grid over the whole footprint and applies to peeks. Desktop is still clean.
  - On phone, 23 of 58 samples still have the body's centre on a surface. 7 of those are the résumé sheet, which covers the whole page, so 16 of 51 are real cards (R8: 18 of 51).
  - When it can, Wisp now peeks out of the gap between two cards. But on a 390px page there is often no clear spot, and then it still sits on a card's right edge.
- **Fireflies** do pick clear targets, but on phone they are over text more often than before: 27 of 94 and 30 of 96 polls (R8: 13 of 87).
  - The targets are viewport points. When the page scrolls, text moves under a parked fly.
  - Flies also cross text on the way to a target, and the 20% of targets chosen near Wisp are never tested.
  - Motes are fine: 0 or 1 over text per run.
- **"No sparkle under reduced motion":** the fizz is gone, but the rim glint still sweeps around the body when Wisp turns happy (`creature.glint()` runs regardless of `calm`; see `r9wzoom.png`).
  - Frames 500ms apart still differ by up to 22.3% of pixels (R8: 22.7%).
  - Most of that is the halo's hue shift and the expression swap. Both are now documented, but in a 0.5s window the colour shift is not "slow".
- **Keyframe tokens:** these sub-400ms literals remain on visitor pages:

  | Where                                                    | Duration  |
  | -------------------------------------------------------- | --------- |
  | `--animate-popover-in` / `-out` (`tailwind.css:156-157`) | 240 / 180 |
  | `anatomy-excerpt-in` (`stack-anatomy.css:86`)            | 220       |
  | Poster tilt (`project-poster.css`)                       | 240       |
  | `.st-panel[data-active]` (`home.css:909`)                | 170       |
  | `.hw[data-broken] .hw-crack` (`capabilities.css:82`)     | 260       |

  `apps.css` (/apps only) has 160, 250, 320 and 350.

Nothing visitors feel has regressed. The 44px links reach their size with negative margins, so their boxes overlap the neighbouring line by 3-10px (the metric number, the reference author line). That is harmless, because no other target is within 20px.

## Ratings

| Item                                                                                                     | R1  | R8  | R9      | Note                                                                                                                                                                                                                                                                                                                                                                                                                         |
| -------------------------------------------------------------------------------------------------------- | --- | --- | ------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Nav dock (desktop)                                                                                       | 8   | 8   | 8       | Unchanged                                                                                                                                                                                                                                                                                                                                                                                                                    |
| Nav dock (phone)                                                                                         | 7   | 8   | 8       | Unchanged                                                                                                                                                                                                                                                                                                                                                                                                                    |
| Hero CTAs                                                                                                | 7   | 9   | 9       | Unchanged. The focus ring still fades in from ink: `rgb(210,210,215)` at 0ms, `(175,195,237)` at 120ms, accent `(165,191,244)` from 250ms. `transition-colors` includes `outline-color`                                                                                                                                                                                                                                      |
| Hero StackTrace                                                                                          | 6   | 9   | 9       | Unchanged. It is still a fixed 779px tall, so it is cut at 1536x864, 1366x768 and 1280x800                                                                                                                                                                                                                                                                                                                                   |
| Hero trace log                                                                                           | 5   | 6.5 | 6.5     | Unchanged                                                                                                                                                                                                                                                                                                                                                                                                                    |
| Wisp in gutter / perches                                                                                 | 6   | 8   | 8       | Desktop: 0 of 47 samples on a surface. The only text contacts are the designed line-end perches ("Bugfixers", the hero line). Phone: 23 of 58 on a surface, or 16 of 51 without the résumé sheet (R8: 18 of 51). Visually Wisp peeks from gaps where it can, and otherwise straddles a card's right edge. 5 phone samples are 0px from a lede's line box. Fireflies over text on phone: 27 of 94 and 30 of 96 (R8: 13 of 87) |
| Wisp, reduced motion                                                                                     | 5   | 7   | **7.5** | No fizz. It stays at 8 rAF/s at rest and goes back to 8 within 2s of a pointer move. The docs are now mostly honest. The rim glint still sweeps on happy moods, and the pixel diff still peaks at 22.3%                                                                                                                                                                                                                      |
| Bento                                                                                                    | 5   | 8.5 | **9**   | Source links are 203x46 / 159x46 with a 48px hit area on desktop, and 142x64 on phone. The Invite hit area is still 78x45                                                                                                                                                                                                                                                                                                    |
| CountUp / RollingNumber                                                                                  | 4   | 7.5 | 7.5     | Unchanged                                                                                                                                                                                                                                                                                                                                                                                                                    |
| Project cards                                                                                            | 5   | 8.5 | 8.5     | Unchanged                                                                                                                                                                                                                                                                                                                                                                                                                    |
| Project illustrations                                                                                    | 5   | 6.5 | 6.5     | Unchanged. In view on phone: 12 infinite loops on /work and 16 on /work/kuno. 12 on /work/kuno desktop                                                                                                                                                                                                                                                                                                                       |
| Career timeline                                                                                          | 7   | 8   | 8       | Unchanged                                                                                                                                                                                                                                                                                                                                                                                                                    |
| Supports (How I work)                                                                                    | 6   | 7.5 | 7.5     | Unchanged. The pillars still have no grab cue, and `hw-crack` is still a literal 260ms                                                                                                                                                                                                                                                                                                                                       |
| Contact                                                                                                  | 7   | 8.5 | 8.5     | Unchanged                                                                                                                                                                                                                                                                                                                                                                                                                    |
| /work/kuno                                                                                               | 6   | 8   | 8       | The layer list now names a tool before "In the highlights", which is clearer. `anatomy-excerpt-in` is still 220ms                                                                                                                                                                                                                                                                                                            |
| /story                                                                                                   | 7   | 8.5 | 8.5     | Unchanged. Pills and chapter rows are all 44px on phone                                                                                                                                                                                                                                                                                                                                                                      |
| /resume                                                                                                  | 7   | 8.5 | **9**   | "Read on LinkedIn" is 120x47. The filter input is still 304x40 on phone, which passes AA (24px) but not the site's own 44                                                                                                                                                                                                                                                                                                    |
| /links                                                                                                   | 7   | 8.5 | **9**   | The arrow nudge is on `--motion-control` (0.2s computed)                                                                                                                                                                                                                                                                                                                                                                     |
| Timing system                                                                                            | –   | 8.5 | **9**   | Transitions are done, and most short keyframes are done. Six visitor-page literals remain (see above)                                                                                                                                                                                                                                                                                                                        |
| Unchanged: headline 7, map, testimonial, footer, /work index 7.5, field notes, 404, palette, route 7.5-8 |     |     |         | Route enter is now on tokens (200/300, reduce → 150)                                                                                                                                                                                                                                                                                                                                                                         |

## Measurements vs round 8

Scripts are in `/tmp/critic-motion/` and raw outputs are in `o9*.txt`.

- Reused from earlier rounds: `r8perch_body`, `r8motes`, `r7anim`, `r6raf`, `r8res`.
- New this round:
  - `r9hit.mjs`: R8 hit-area probe on both widths.
  - `r9wdiff.mjs`: 16-frame pixel diff.
  - `r9wframes.mjs`: reduce frames, `r9wmontage.png`, `r9wzoom.png`.
  - `r9kf.mjs`: every CSSStyleRule on 8 visitor pages, sub-400ms literals.
  - `r9ring.mjs`: focus-ring colour over time, plus the `/links` arrow.
  - `r9ovl.mjs`: overlap of the enlarged link boxes.
  - `r9shot.mjs`: phone stills, `r9phone-montage.png`.

- **Targets** (`r9hit.mjs`, scanned with `elementFromPoint`):

  | Target                    | Desktop                 | Phone              | R8          |
  | ------------------------- | ----------------------- | ------------------ | ----------- |
  | Read on LinkedIn          | 120x47                  | 120x47             | 120x39      |
  | npm / GitHub source links | 203x46, 159x46 (hit 48) | 142x64             | 42 (hit 44) |
  | Invite                    | hit 78x45               | hit 78x45          | same        |
  | /resume filter            | 324x28                  | 304x40             | same        |
  | Story pills / rows        | –                       | 50-111x44 / 336x44 | same        |

- **Wisp under `reduce`:**
  - rAF per 2s window: 8.5 7.5 8.0 8.0 7.5 8.0 at rest. It spikes to 33 with a pointer, then drops back to 8. There are 0 CSS animations.
  - Pixel diff, 15 pairs 500ms apart: 1.0, 1.2, 0.4, 8.6, **20.4**, 8.0, 3.9, **22.3**, 10.9, 3.6, 1.0, 0.8, 0.5, 0.2 and 0.7%.
  - Without `reduce`, the same window gives 10-71%.
  - The frames show the expression swap to happy closed eyes, a warm halo shift, and a star glint that sweeps the rim over about 1s (frames 4-6).
- **Wisp positions** (`r8perch_body.mjs`, same method as R8):

  | Viewport         | Samples | Body centre on a surface | Within 8px of text                                  |
  | ---------------- | ------- | ------------------------ | --------------------------------------------------- |
  | Desktop 1440x900 | 47      | 0                        | 2 (hero "layer" at 8px; "Bugfixers" line-end perch) |
  | Phone 390x844    | 58      | 23                       | 9                                                   |
  - The 23 phone surfaces: 7 résumé sheet, 7 project cards, 2 depth tiles, 2 section headers, 2 Kuno list items, 1 Kuno surface card, 1 contact card, 1 story plane.
  - The 0px phone cases are the "Android updates…" card copy, "Layers ·", "In 2020…", "In March 2026…" and "Built onboarding…".
  - The body width is 38-85px, which is a right-edge peek in most cases.

- **Motes and fireflies** (`r8motes.mjs`, two runs):

  | Viewport | Motes over text   | Fireflies over text    | R8 (motes / flies) |
  | -------- | ----------------- | ---------------------- | ------------------ |
  | Desktop  | 0 of 157, 0 of 20 | 2 of 80, 4 of 95       | 0 of 94 / 0 of 74  |
  | Phone    | 1 of 9, 0 of 5    | **27 of 94, 30 of 96** | 4 of 8 / 13 of 87  |

  On phone the flies sat over card copy, timeline dates and the map's "New Jersey".

- **Running animations at 2.5s:** identical to R8, apart from home desktop (4 running, R8 9).
- **Stylesheet literals below 400ms** (`r9kf.mjs`, delays and reduced-motion fallbacks left out):

  | Value              | Where                                                                         |
  | ------------------ | ----------------------------------------------------------------------------- |
  | 240 / 180          | popover                                                                       |
  | 220                | `anatomy-excerpt`                                                             |
  | 240                | poster tilt                                                                   |
  | 170                | `.st-panel`                                                                   |
  | 260                | `hw-crack`                                                                    |
  | 160, 250, 320, 350 | `/apps`                                                                       |
  | 120                | `.appearance-pop`, command palette, Tailwind `motion-reduce:duration-[120ms]` |

## Regressions and bugs

- **No regressions visitors would feel.**
- **Fireflies on phone are over text about 30% of the time** (R8: 15%). Retargeting checks only the destination, and only in viewport space. Re-test a parked fly after scroll, or test along the path, and fade it while it is over text, as motes now do. Apply the same test to the near-Wisp branch.
- **The rim glint fires under reduced motion.** `docs/wisp/architecture.md:105` says Wisp "does not … sparkle", but `creature.glint()` is not gated on `calm`. Gate it, or add "a glint" to the docs list.
- **The focus ring fades from ink to accent over about 200ms** (still open from R8).
- **The phone card check has no fallback that avoids cards.** When every candidate scores 1 or more, the least-covered spot wins even if it is on a card. On a 390px page that is common.

## What each item below 10 needs (ranked)

1. **Per-element play state for illustrations** (/work, /work/kuno). Use an `IntersectionObserver` to set `animation-play-state` per poster or anatomy tile, and on phone let one anatomy tile animate at a time. 12-16 infinite loops in view on phone is still the largest motion load, and it has not changed in seven rounds.
2. **Fireflies off text on phone.** Fade or retarget a fly when `overText` is true at its current position, checked a few times a second as motes are. Test the near-Wisp targets as well. The aim is under 5% of polls over text.
3. **Wisp at rest under `reduce`:**
   - Gate `glint()` on `calm`.
   - Slow the halo hue drift, or hold it, so that two frames 500ms apart differ by less than about 3%.
   - Consider holding expression swaps until there is input.
   - Add the two-frame diff to `docs/wisp/validation.md`.
4. **Wisp on phone, when no spot is clear:**
   - Prefer the gutter above or below a card, or a perch at a heading's line end, over a card edge.
   - Dim the halo while Wisp is beside body copy.
   - Treat the résumé sheet as the page (it is the page) so the check stops penalising it, or give the sheet a margin Wisp can use.
5. **The last timing literals:**

   | Now       | Where                | Token                                 |
   | --------- | -------------------- | ------------------------------------- |
   | 240 / 180 | popover in / out     | `--motion-control` / `--motion-quick` |
   | 220       | `anatomy-excerpt-in` | `--motion-control`                    |
   | 240       | poster tilt          | `--motion-control`                    |
   | 170       | `.st-panel`          | `--motion-quick`                      |
   | 260       | `hw-crack`           | `--motion-surface`                    |

   Then drop `outline-color` from `transition-colors` on focusable controls, or pin `outline-color: var(--theme-focus)` outside `:focus-visible`.

Smaller items:

- /resume filter input to 44px on phone (`min-h-11`).
- Trace card height `min(779px, 100svh - top)`, so it fits 1366x768 and 1536x864.
- Supports: a `cursor: grab` / `grabbing` cue and a hover lift on the pillars.
- Trace log: 13px rows, and 3 rows on phone.
- CountUp: show the final value on a return visit.
- Contact: show the hint once, on first view.
