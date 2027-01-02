# Motion, interaction and accessibility review (round 16)

## Overall: 9.7/10 (round 15: 9.6, round 14: 9.6, round 13: 9.5, round 12: 9.3, round 11: 9.2, round 10: 9.2, round 9: 9.0, round 8: 8.9, round 7: 8.7, round 6: 8.5, round 5: 8.0, round 4: 7.8, round 3: 7.4, round 2: 6.8, round 1: 6.0)

All five claims hold. The pillar controls are 1 column below 640px, 2 columns from 640, 3 columns from 768 to 1023, and the six-column strip starts at 1024. Nothing is cut off at any of 13 widths (R15: 3 of 6 labels cut off at 768). With the incoming `.st-panel` delay at 30ms, no 20ms sample now has both panels under 15% opacity (R15: about 60-70ms). The lowest point is now 0.28 instead of about 0.01-0.15. The `floatSpot` peek sits at `vw - 0.25r`, so a phone peek is now a 25px sliver of a 42px body (about 60%) with both eyes on screen (R15: 37-55px). The hero media query is `(min-width:1024px) and (max-height:800px)`, which means at least 1024 wide and at most 800 tall, not "under 1024". It brings 1366x768 inside the fold: the active panel ends at 750 of 768 (R15: 5px over). `architecture.md` now covers the 8px edge clamp for card-top and line-end spots, and the peek ("about half of it showing").

The score goes up a tenth because the one bug found in R15 (tablet truncation) is fixed and the crossfade dip is mostly gone. The older items have not moved. Wisp still lands on a surface in 4 of 25 phone rests and at 0px from text in 4. /work/kuno still runs 16 loops, and one /work poster runs 20. The trace log is still hidden at 1280, 1366 and 1536.

Correction to round 15: the "4 full-body rests 2-4px from the edge" were measuring errors. My diff bounding box picks up Wisp's sparkle particles. When I took three samples of each of those rests (`r16edge`), the measured edge distance moved between 4 and 24px. The crops (`r16edge-montage.png`) show the body itself well clear of the edge, with only sparkles reaching it. That item is withdrawn, and so is the R15 claim that `floatSpot`'s non-peek candidate caused it.

## Ratings

| Item                                                                                         | R1  | R15 | R16     | Note                                                                                                                                                                                                                                                                          |
| -------------------------------------------------------------------------------------------- | --- | --- | ------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Nav dock (desktop)                                                                           | 8   | 8   | 8       | Unchanged                                                                                                                                                                                                                                                                     |
| Nav dock (phone)                                                                             | 7   | 8   | 8       | Unchanged                                                                                                                                                                                                                                                                     |
| Hero headline                                                                                | 7   | 9   | 9       | The short-laptop margins work at 1366x768 and 1280x800. At 1024x768 (stacked layout) the lowest CTA ends at 778, 10px below the fold                                                                                                                                          |
| Hero CTAs                                                                                    | 7   | 10  | 10      | Unchanged                                                                                                                                                                                                                                                                     |
| Hero StackTrace                                                                              | 6   | 9.5 | 9.5     | No sample has both panels under 15%. The low point is 0.28 (0.28/0.05 at 1440, 0.13/0.28 at 390) for about one 20-40ms sample, so it is close to a crossfade but not yet one. Under reduced motion it stays on Interface                                                      |
| Hero trace log                                                                               | 5   | 6.5 | 6.5     | Still `display:none` at 1280x800, 1366x768 and 1536x864. Shown at 1440 and from 1680                                                                                                                                                                                          |
| Wisp in gutter / perches                                                                     | 6   | 8   | **8.5** | 25 rests at 390: **4 on a surface** (R15: 6), **4 at 0px from text** (R15: 4). The peek is now about 60% visible with the face on screen. The surface count is partly sampling noise. The depth-tile rest at y=4900 repeats on resample (twice on a tile, 6px from text once) |
| Wisp, reduced motion                                                                         | 5   | 9.5 | 9.5     | No code change                                                                                                                                                                                                                                                                |
| Bento                                                                                        | 5   | 9   | 9       | Unchanged                                                                                                                                                                                                                                                                     |
| CountUp / RollingNumber                                                                      | 4   | 7.5 | 7.5     | Unchanged                                                                                                                                                                                                                                                                     |
| Project cards                                                                                | 5   | 8.5 | 8.5     | Unchanged                                                                                                                                                                                                                                                                     |
| Project illustrations                                                                        | 5   | 9.5 | 9.5     | Still at most 1 live poster across 279 samples. Peak loops are still 20                                                                                                                                                                                                       |
| Career timeline                                                                              | 7   | 8   | 8       | Unchanged                                                                                                                                                                                                                                                                     |
| Supports (How I work)                                                                        | 6   | 8   | **9.5** | 1/2/3 columns up to 1023 and six from 1024. The smallest button is 141x85, nothing is cut off, and every control is a 68px-or-taller button with `aria-pressed`                                                                                                               |
| Contact                                                                                      | 7   | 8.5 | 8.5     | Unchanged                                                                                                                                                                                                                                                                     |
| /work/kuno                                                                                   | 6   | 8   | 8       | 16 loops at every width                                                                                                                                                                                                                                                       |
| /story                                                                                       | 7   | 8.5 | 8.5     | Unchanged                                                                                                                                                                                                                                                                     |
| /resume                                                                                      | 7   | 9.5 | 9.5     | Unchanged                                                                                                                                                                                                                                                                     |
| /links                                                                                       | 7   | 9   | 9       | Unchanged                                                                                                                                                                                                                                                                     |
| Timing system                                                                                | –   | 9.5 | 9.5     | The 30ms delay removes the dark gap. The incoming panel uses `--motion-surface` and the outgoing one `--motion-quick`, so their combined opacity still dips to about 0.33                                                                                                     |
| Docs vs code                                                                                 | –   | 9.5 | 9.5     | The clamp and the peek are documented and match the code. `validation.md` still has no number for the reduced-motion idle gate                                                                                                                                                |
| Unchanged: map, testimonial, footer, /work index 7.5, field notes, 404, palette, route 7.5-8 |     |     |         |                                                                                                                                                                                                                                                                               |

## Measurements vs round 15

Scripts are in `/tmp/critic-motion/` and raw outputs are in `o16*.txt`.

- `r16scroll` and `r16perch` are copies of the r15 scripts.
- `r16check.mjs` measures pillar columns at 13 widths and samples the crossfade every 20ms (two tab pairs at 1440 and at 390). It also runs the reduced-motion tour and checks hero geometry at 10 viewports.
- `r16edge.mjs` takes three samples at each edge rest and saves crops.
- `r16log.mjs` checks whether the trace log is shown.

### Pillar controls

| Width             | Columns | Button       | Cut off (R15) |
| ----------------- | ------- | ------------ | ------------- |
| 320 / 390 / 639   | 1       | 280-588 x 68 | 0 (0)         |
| 640 / 700         | 2       | 290-318 x 68 | 0 (0)         |
| **768**           | **3**   | **230 x 68** | **0 (3)**     |
| 900 / 1000 / 1023 | 3       | 271-309 x 68 | 0             |
| 1024 / 1100       | 6       | 141-153 x 85 | 0             |
| 1280 / 1440       | 6       | 183 x 85     | 0             |

### Crossfade (outgoing/incoming opacity, ms after the click)

- 1440, tab 3 to tab 4: `71 1.00/0.00`, `131 0.06/0.47`, `192 0.00/0.82`, `257 0.00/0.98`. Lowest of the two at any sample: 0.47.
- 1440, tab 1 to tab 2: `47 1.00/0.00`, `77 0.28/0.05`, `141 0.01/0.74`, `185 0.00/0.88`. Lowest: 0.28.
- 390, tab 3 to tab 4: `94 1.00/0.00`, `135 0.13/0.28`, `171 0.01/0.74`. Lowest: 0.28.
- 390, tab 1 to tab 2: `131 0.56/0.00`, `169 0.06/0.47`, `210 0.00/0.82`. Lowest: 0.47.
- Time with both panels under 0.15: **0ms in all four** (R15: about 60-70ms).

### Hero geometry (`r16check`, `r16log`)

| Viewport         | Lowest CTA bottom   | Active panel bottom           | Trace log |
| ---------------- | ------------------- | ----------------------------- | --------- |
| 1024x768 (MQ)    | **778 (10px over)** | 879 (stacked)                 | –         |
| 1024x800 (MQ)    | 770                 | 879 (stacked)                 | –         |
| 1024x801 (no MQ) | 789                 | 879                           | –         |
| 1280x800 (MQ)    | 710                 | 751                           | hidden    |
| 1366x768 (MQ)    | 702                 | **750, fits (R15: 5px over)** | hidden    |
| 1440x900         | 779                 | 749                           | 765-848   |
| 1536x864         | 735                 | 749                           | hidden    |

The media query saves about 19px at 1024 (789 to 770).

### Posters while scrolling (`r16scroll`)

All nine figures match R15 exactly. Max live posters is 1 everywhere. Max running infinite animations: /work 20, / 19 on phone and 16 on desktop, /work/kuno 16.

### Wisp rests at 390x844 (`r16perch` and `r16edge`)

| Page       | Samples | On a surface                       | 0px from text                                      | Peeks                 |
| ---------- | ------- | ---------------------------------- | -------------------------------------------------- | --------------------- |
| /          | 18      | 2 (depth tiles at y=4900 and 5600) | 3 ("Where things stand.", "Bugfixers", "Layers ·") | 2 (25px visible, R=1) |
| /work/kuno | 7       | 2 (`surface-card`, `section.grid`) | 1 ("Built onboarding…")                            | 0                     |
| Total      | 25      | **4** (R15: 6)                     | **4** (R15: 4)                                     | 2                     |

When I resampled the peeks, one in four showed a 33-46px slice and the rest 25px. A peek at y=2800 is counted on a `project-card` in one of two samples, because the peek's left half overlaps the card's right edge.

## Regressions and bugs

- No regressions from this round's changes.
- New, minor: at 1024x768 the hero stacks and the lowest CTA ends 10px below the fold. The media query only saves 19px at this size.
- The R15 bug at 768 (cut-off pillar labels) is fixed.

## What each item below 10 needs (ranked)

1. **Wisp on phone surfaces and text (4 of 25 on surfaces, 4 at 0px).** Make `onCard` a hard reject in `floatSpot` (or weight it above any text coverage) so the depth-tile float rests at y=4900 and 5600 go to the peek instead. Add an 8px text gap to `blocked` for perches. "Bugfixers", "Layers ·" and "Where things stand." are all touched at 0px. Gate: 2 or fewer of 25 on surfaces and 0 at 0px.
2. **/work/kuno hero (16 loops from one host) and the 20-loop /work poster.** Give each anatomy tile its own play state and trim that poster to 16 loops or fewer. Gate: 16 or fewer at every scroll sample.
3. **Hero trace log at laptop widths.** It is hidden at 1280, 1366 and 1536, which covers most laptops. A compact two-row log now fits at 1366x768, which has 18px to spare below the panel.
4. **A true panel crossfade.** Give both panels the same duration (or delay 0ms with the outgoing panel at `--motion-surface`) so the combined opacity stays at 0.85 or more. It currently dips to about 0.33. Also fade Wisp's engaged expression swaps over 150-200ms under reduced motion.
5. **Small edges and docs.** Fit the CTAs at 1024x768 by extending the media query to the stacked layout, or tightening by 12px or more. Write the numeric reduced-motion idle gate in `validation.md`. Make CountUp show its final value on a return visit, and show the contact hint only once.
