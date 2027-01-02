# Motion, interaction and accessibility review (round 10)

## Overall: 9.2/10 (round 9: 9.0, round 8: 8.9, round 7: 8.7, round 6: 8.5, round 5: 8.0, round 4: 7.8, round 3: 7.4, round 2: 6.8, round 1: 6.0)

Every claim this round holds when measured. The biggest win is the fireflies on phone: they were over text in about 30% of polls, and now it is 1-3%. The glint no longer fires under reduced motion; the frames show no rim sweep. On phone, Wisp sits on 11 of 50 real cards (R9: 16 of 51). On the résumé it now perches at the end of role headings, as the full stop it is meant to be. Loops outside the window are paused: desktop /work runs 1 animation at load (R9: 17). The popover, anatomy-excerpt and poster-tilt timings now read from tokens. The headline is three lines at every width from 1024 to 1920.

Three things keep this from a 10:

- The in-view loop count on /work and /work/kuno phone has not changed (12 and 16).
- Under `reduce`, Wisp's halo colour shift still changes up to 27% of pixels within half a second.
- The hero trace card is still cut at three common laptop sizes.

Nothing regressed. One new weakness turned up: `useOffscreenPause` starts unpaused. While the CPU was busy, 98 loops ran on phone /work before the first observer callback arrived.

## Ratings

| Item                                                                                         | R1  | R9  | R10     | Note                                                                                                                                                                                                                                                                                                 |
| -------------------------------------------------------------------------------------------- | --- | --- | ------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Nav dock (desktop)                                                                           | 8   | 8   | 8       | Unchanged                                                                                                                                                                                                                                                                                            |
| Nav dock (phone)                                                                             | 7   | 8   | 8       | Unchanged                                                                                                                                                                                                                                                                                            |
| Hero headline                                                                                | 7   | 7   | **7.5** | Three lines at 1024, 1280, 1366, 1440, 1536, 1920 and 390. The size is 48-68px, `clamp(3rem,4.6vw,4.25rem)`                                                                                                                                                                                          |
| Hero CTAs                                                                                    | 7   | 9   | 9       | Not touched in source. The focus ring still fades from ink to accent (`transition-colors` includes `outline-color`)                                                                                                                                                                                  |
| Hero StackTrace                                                                              | 6   | 9   | 9       | Still 779px tall, so the bottom is cut at 1280x800 (873), 1366x768 (872) and 1536x864 (871)                                                                                                                                                                                                          |
| Hero trace log                                                                               | 5   | 6.5 | 6.5     | Unchanged                                                                                                                                                                                                                                                                                            |
| Wisp in gutter / perches                                                                     | 6   | 8   | **8.5** | Phone: 20 of 59 samples on a surface, 9 of them the résumé sheet, so 11 of 50 are real cards (R9: 16 of 51). Fireflies over text on phone: 1 of 85 and 2 of 61 (R9: 27 of 94 and 30 of 96). Desktop: 0 of 77 and 0 of 90                                                                             |
| Wisp, reduced motion                                                                         | 5   | 7.5 | **8**   | No glint in the 16 frames (`r10wmontage.png`), where R9's frames 4-6 showed one. The pixel diff still peaks at 27.2% and 24.5% (R9: 20.4 and 22.3), from the warm halo shift and the expression swap                                                                                                 |
| Bento                                                                                        | 5   | 9   | 9       | Unchanged                                                                                                                                                                                                                                                                                            |
| CountUp / RollingNumber                                                                      | 4   | 7.5 | 7.5     | Unchanged                                                                                                                                                                                                                                                                                            |
| Project cards                                                                                | 5   | 8.5 | 8.5     | Poster tilt is on `--motion-control`                                                                                                                                                                                                                                                                 |
| Project illustrations                                                                        | 5   | 6.5 | **7**   | Loops outside the window are paused. Desktop /work runs 1 animation, 0 infinite (R9: 17 / 16). Phone home runs 2, 0 infinite (R9: 4 / 2). In view is unchanged: 12 on phone /work, 16 on phone /work/kuno and 12 on desktop /work/kuno, because `StackAnatomy` pauses the whole stack as one element |
| Career timeline                                                                              | 7   | 8   | 8       | Unchanged                                                                                                                                                                                                                                                                                            |
| Supports (How I work)                                                                        | 6   | 7.5 | 7.5     | Unchanged. No grab cue, and `hw-crack` is still 260ms                                                                                                                                                                                                                                                |
| Contact                                                                                      | 7   | 8.5 | 8.5     | Unchanged                                                                                                                                                                                                                                                                                            |
| /work/kuno                                                                                   | 6   | 8   | 8       | `anatomy-excerpt-in` is now on `--motion-control`. 16 loops in view on phone                                                                                                                                                                                                                         |
| /story                                                                                       | 7   | 8.5 | 8.5     | Unchanged                                                                                                                                                                                                                                                                                            |
| /resume                                                                                      | 7   | 9   | **9**   | Wisp now perches at role-heading line ends ("Lead Full Stack Engineer", "Mobile Application Developer", "Bugfixers") instead of the sheet's right edge, which reads as designed. The filter input is still 40px on phone                                                                             |
| /links                                                                                       | 7   | 9   | 9       | Unchanged                                                                                                                                                                                                                                                                                            |
| Timing system                                                                                | –   | 9   | **9.5** | Popover in/out, `anatomy-excerpt` and poster tilt are on tokens. The only visitor-page literals left are `.st-panel` 170ms and `hw-crack` 260ms. `/apps` still has 160, 250, 320 and 350                                                                                                             |
| Unchanged: map, testimonial, footer, /work index 7.5, field notes, 404, palette, route 7.5-8 |     |     |         |                                                                                                                                                                                                                                                                                                      |

## Measurements vs round 9

Scripts are in `/tmp/critic-motion/` and raw outputs are in `o10*.txt`.

- Reused: `r8motes`, `r8perch_body`, `r7anim`, `r9wdiff`, `r9kf`.
- New this round:
  - `r10hl.mjs`: headline lines and trace fit at 7 viewports.
  - `r10pause.mjs`: `data-paused` state per poster and section, and who owns each running loop.
  - `r10wframes.mjs`: 16 frames under `reduce`, assembled into `r10wmontage.png`.
  - `r10res.mjs`: résumé on phone, `r10res-montage.png`.

### Fireflies and motes (`r8motes`, two runs)

| Viewport | Motes over text             | Fireflies over text  | R9 flies           |
| -------- | --------------------------- | -------------------- | ------------------ |
| Desktop  | 2 of 81, 1 of 70 ("secure") | 0 of 77, 0 of 90     | 2 of 80, 4 of 95   |
| Phone    | 0 of 7, 0 of 6              | **1 of 85, 2 of 61** | 27 of 94, 30 of 96 |

The few phone hits are timeline dates and the map's "New Jersey". They are caught mid-fade: a fly is checked every 0.2s and fades at 5/s, so up to about 0.4s over text is expected. The source matches the claim (`habitat.ts`): there is a 5 Hz `overText` check at the fly's current position, `clear` fades and the retarget is pulled in to 0.4s, and the near-Wisp branch now tries 5 times.

### Wisp positions on phone 390x844 (`r8perch_body`)

|                     | R9       | R10                                   |
| ------------------- | -------- | ------------------------------------- |
| Samples             | 58       | 59                                    |
| On a surface        | 23       | 20                                    |
| On the résumé sheet | 7        | 9 (now treated as the page by design) |
| On real cards       | 16 of 51 | **11 of 50**                          |
| Within 8px of text  | 9        | 9                                     |

- The real-card cases are 6 project cards, 2 depth tiles, 2 `/work` section headers and 1 Kuno surface card. 5 of the 6 project cards are on `/work`.
- The 0px text cases are the "Where things stand." and "Layers ·" line-end perches (designed), plus the "In 2020…", "In March 2026…" and "Built onboarding…" ledes, the same ledes as R9.
- **Source note:** `stage.ts` ignores a surface only if it is at least 85% of the page's width and at least 1.5 windows tall. The architecture doc says "as wide as the page and taller than the window". The behaviour is fine, but the doc is looser than the code.

### Wisp under `reduce` (`r9wdiff`, 15 pairs 500ms apart)

| Run           | Pixels changed                                                                        |
| ------------- | ------------------------------------------------------------------------------------- |
| R10           | 0.3, 0.3, 0.3, 7.2, **27.2**, 4.4, 2.2, **24.5**, 10.0, 3.5, 1.4, 0.6, 0.4, 0.2, 0.3% |
| R9            | 1.0, 1.2, 0.4, 8.6, 20.4, 8.0, 3.9, 22.3, 10.9, 3.6, 1.0, 0.8, 0.5, 0.2, 0.7%         |
| No preference | 6.5-86%                                                                               |

The montage shows the swap to happy closed eyes, then a warm halo that fades back over about 2s. There is no rim glint. `creature.glint()` now returns early when `#calm` is set.

### Running animations at 2.5s (`r7anim`, run alone)

| Page             | R9 running / infinite / in view | R10           |
| ---------------- | ------------------------------- | ------------- |
| desk /           | 4 / 2 / 2                       | 4 / 2 / 2     |
| desk /work       | 17 / 16 / 0                     | **1 / 0 / 0** |
| desk /work/kuno  | 17 / 16 / 12                    | 17 / 16 / 12  |
| phone /          | 4 / 2 / 0                       | **2 / 0 / 0** |
| phone /work      | 17 / 16 / 12                    | 17 / 16 / 12  |
| phone /work/kuno | 17 / 16 / 16                    | 17 / 16 / 16  |

- `r10pause`: all 7 home sections and all 3 home posters are `data-paused` when out of view. On phone /work, only the first poster (top at 693px) runs.
- **While the CPU was busy** (4 Playwright runs at once), the same script found 29 infinite loops on phone home and 98 on phone /work at 2.5s. `useOffscreenPause` starts with `visible = true`, so everything runs until the first `IntersectionObserver` callback arrives. A slow phone gets the full load during first paint.

### Hero (`r10hl`)

| Viewport  | Headline        | Trace top-bottom | Cut |
| --------- | --------------- | ---------------- | --- |
| 1024x768  | 3 lines, 48px   | 92-1073          | yes |
| 1280x800  | 3 lines, 58.9px | 92-873           | yes |
| 1366x768  | 3 lines, 62.8px | 92-872           | yes |
| 1440x900  | 3 lines, 66.2px | 92-871           | no  |
| 1536x864  | 3 lines, 68px   | 92-871           | yes |
| 1920x1080 | 3 lines, 68px   | 129-907          | no  |
| 390x844   | 3 lines, 41.6px | stacked          | n/a |

### Stylesheet literals below 400ms (`r9kf`, delays and reduced-motion fallbacks left out)

| Value              | Where                                                                |
| ------------------ | -------------------------------------------------------------------- |
| 170                | `.st-panel[data-active]`                                             |
| 260                | `hw-crack`                                                           |
| 160, 250, 320, 350 | `/apps`                                                              |
| 120                | `.appearance-pop`, command palette, `motion-reduce:duration-[120ms]` |

Popover 240/180, `anatomy-excerpt` 220 and poster tilt 240 are gone.

## Regressions and bugs

- **No regressions visitors would feel.**
- **Offscreen pause starts unpaused** (`motion/hooks.ts:49`, `let visible = true`). Start paused, or derive the first state synchronously from `getBoundingClientRect` before the observer fires, so a slow first paint does not run 30-100 loops.
- **Doc and code disagree on the sheet rule** (85% width and 1.5x height in the code, "as wide as the page and taller than the window" in the docs). Align one with the other.
- Still open from R8 and R9: the focus ring fades from ink to accent over about 200ms.

## What each item below 10 needs (ranked)

1. **Per-tile play state on /work/kuno, and a cap on phone.** `StackAnatomy` pauses the whole stack as one element, so all 16 tile loops run while any part of it is in view. Observe each tile, or let only the tile nearest the centre animate on phone. Phone /work still has 12 in view from a single poster. Consider letting one poster loop at a time, and holding the others on their resting frame. This has been the largest motion load for eight rounds.
2. **Wisp's colour under `reduce`.** The halo hue drift and the expression swap still change up to 27% of pixels in 0.5s.
   - Hold the hue, or ease it over 3s or more, so a 500ms pair differs by less than about 3%.
   - Swap expressions only on input.
   - Add the two-frame diff to `docs/wisp/validation.md` as a gate.
3. **Hero trace card height.** Use `max-height: calc(100svh - top - gap)` with an internal fit, so the card is not cut at 1280x800, 1366x768 and 1536x864, the commonest laptop sizes.
4. **Wisp on phone /work.** 5 of the 11 remaining card hits are `/work` project cards. Prefer a heading line-end perch, as /resume now does, or the gap above a card, over a card's right edge. Also keep it off the three ledes it still touches at 0px ("In 2020…", "In March 2026…", "Built onboarding…").
5. **Offscreen pause starts paused** (see Regressions), plus focus-ring and timing cleanup:
   - Pin `outline-color` outside `:focus-visible`, or drop it from `transition-colors`, so the ring appears in accent at 0ms.
   - `.st-panel` 170 → `--motion-quick`, and `hw-crack` 260 → `--motion-surface`.

Smaller items:

- /resume filter input to 44px on phone.
- Supports pillars: a `cursor: grab` / `grabbing` cue.
- Trace log: 13px rows.
- CountUp: show the final value on a return visit.
- Contact: show the hint once.
- Align the résumé-sheet rule between the code and `architecture.md`.
