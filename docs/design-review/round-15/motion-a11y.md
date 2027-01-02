# Motion, interaction and accessibility review (round 15)

## Overall: 9.6/10 (round 14: 9.6, round 13: 9.5, round 12: 9.3, round 11: 9.2, round 10: 9.2, round 9: 9.0, round 8: 8.9, round 7: 8.7, round 6: 8.5, round 5: 8.0, round 4: 7.8, round 3: 7.4, round 2: 6.8, round 1: 6.0)

All four claims hold. Below 640px the pillar controls are one column (6 buttons of 280-588 x 68px, no labels cut off). At 640px they switch to two columns. The automatic stack tour now ends on **Interface** at 1440 (15.1s) and at 390 (10.7s), and nothing is announced. The `.st-panel` crossfade now leaves about 60-70ms with both panels under 15% opacity; at 170ms that dip was about 150ms. The 8px edge clamp is in `edgeSpots` and `lineSpot`. At 390 the headline rest is now 13px from the edge (R14: 9px), and every /work/kuno rest is 10px or more from it (R14: three at 1-3px). The score stays the same because these are small fixes and the older items have not moved. Wisp still lands on a surface in 6 of 25 phone rests and touches text in 4. Four full-body rests are still 2-4px from the edge. They come from `floatSpot`'s non-peek `bounds.right - 1.85r` candidate, which the clamp does not cover. /work/kuno still runs 16 loops from one host, and one /work poster runs 20. New this round: at 768px the six pillar controls are 105px wide and three labels are cut off ("Migra…", "Secur…", "Rollb…").

Correction to round 14: the two rests I logged at 1px from the edge on phone project cards are the intended edge **peek** (`floatSpot` with `peek`, `x = vw - 0.85r`). Their measured bodies are 37 and 55px wide because half of Wisp is off screen, and `README.md` documents this. They are no longer counted as defects.

## Ratings

| Item                                                                                         | R1  | R14 | R15   | Note                                                                                                                                                                                                                                                |
| -------------------------------------------------------------------------------------------- | --- | --- | ----- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Nav dock (desktop)                                                                           | 8   | 8   | 8     | Unchanged                                                                                                                                                                                                                                           |
| Nav dock (phone)                                                                             | 7   | 8   | 8     | Unchanged                                                                                                                                                                                                                                           |
| Hero headline                                                                                | 7   | 9   | 9     | Wisp's headline rest is 13px from the right edge at 390 (R14: 9) and 22px from "products"                                                                                                                                                           |
| Hero CTAs                                                                                    | 7   | 10  | 10    | Unchanged                                                                                                                                                                                                                                           |
| Hero StackTrace                                                                              | 6   | 9.5 | 9.5   | The tour ends on Interface on both widths. Under reduced motion it stays on Interface with no tour. The crossfade dip is shorter but still there: the outgoing panel is at 0.13 by about 100ms and the incoming one reaches 0.15 at about 140-170ms |
| Hero trace log                                                                               | 5   | 6.5 | 6.5   | Not touched. Still hidden at 1280, 1366 and 1536                                                                                                                                                                                                    |
| Wisp in gutter / perches                                                                     | 6   | 8   | 8     | 25 rests at 390: **6 on a surface** (24%, same as R14), **4 at 0px from text** ("Where things stand.", "Layers ·", the /work/kuno lede, "Built onboarding…"). Full-body rests 4px or less from the edge: **4** (R14: 6). The rest are peeks         |
| Wisp, reduced motion                                                                         | 5   | 9.5 | 9.5   | No code change                                                                                                                                                                                                                                      |
| Bento                                                                                        | 5   | 9   | 9     | Unchanged                                                                                                                                                                                                                                           |
| CountUp / RollingNumber                                                                      | 4   | 7.5 | 7.5   | Unchanged                                                                                                                                                                                                                                           |
| Project cards                                                                                | 5   | 8.5 | 8.5   | Unchanged                                                                                                                                                                                                                                           |
| Project illustrations                                                                        | 5   | 9.5 | 9.5   | Still at most 1 live poster across 279 samples. Peak loops are 20, the same as R14                                                                                                                                                                  |
| Career timeline                                                                              | 7   | 8   | 8     | Unchanged                                                                                                                                                                                                                                           |
| Supports (How I work)                                                                        | 6   | 7.5 | **8** | One column below 640 with 68px rows and no truncation. At 768, 6 columns of 105px cut 3 of 6 labels. No grab cue is needed because the controls are buttons (`cursor-pointer`, `aria-pressed`)                                                      |
| Contact                                                                                      | 7   | 8.5 | 8.5   | Unchanged                                                                                                                                                                                                                                           |
| /work/kuno                                                                                   | 6   | 8   | 8     | 16 loops at every width. Wisp no longer rests within 3px of the edge here                                                                                                                                                                           |
| /story                                                                                       | 7   | 8.5 | 8.5   | Unchanged                                                                                                                                                                                                                                           |
| /resume                                                                                      | 7   | 9.5 | 9.5   | Unchanged                                                                                                                                                                                                                                           |
| /links                                                                                       | 7   | 9   | 9     | Unchanged                                                                                                                                                                                                                                           |
| Timing system                                                                                | –   | 9.5 | 9.5   | The 90ms delay brings the panel crossfade close to overlapping                                                                                                                                                                                      |
| Docs vs code                                                                                 | –   | 10  | 9.5   | The 8px clamp is not in `architecture.md`, which still describes the stage edge spots without it. The reduced-motion line in `validation.md` still has no number                                                                                    |
| Unchanged: map, testimonial, footer, /work index 7.5, field notes, 404, palette, route 7.5-8 |     |     |       |                                                                                                                                                                                                                                                     |

## Measurements vs round 14

Scripts are in `/tmp/critic-motion/` and raw outputs are in `o15*.txt`. Load average was about 0.5-1.0.

- Reused: `r15scroll` and `r15perch` (copies of the r14 scripts).
- New:
  - `r15check.mjs`: pillar grid columns at 11 widths, the 30s auto tour at 1440, and panel opacity sampled every 30ms after a tab click.
  - `r15tourphone.mjs`: the phone tour, the reduced-motion tour, and a 768 pillar strip (`r15pillars768.png`).
  - `r15spot.mjs`: `__wisp` is not exposed in this build, so spot kinds were inferred from geometry.
- `r14slow` and `r11focus` were not rerun because nothing in their scope changed.

### Pillar controls (`r15check`)

| Width                 | Columns | Button size   | Labels cut off                                             |
| --------------------- | ------- | ------------- | ---------------------------------------------------------- |
| 320 / 360 / 390 / 430 | 1       | 280-390 x 68  | 0                                                          |
| 600 / 639             | 1       | 552-588 x 68  | 0                                                          |
| 640 / 700             | 2       | 290-318 x 68  | 0                                                          |
| **768**               | 6       | **105 x 102** | **3** (Migrations 51/72px, Security 51/57, Rollback 51/61) |
| 1024 / 1440           | 6       | 141-183 x 85  | 0                                                          |

### Auto tour and crossfade

- 1440: Interface, then API at 6.7s, Data 8.4, Security 10.1, Infrastructure 11.9 and Release 13.6, then **Interface at 15.1s**, where it stays.
- 390 (scrolled into view): starts at 2.4s and ends on **Interface at 10.7s**.
- 1440 with reduced motion: no tour, and it stays on Interface.
- Opacity after clicking tab 3 to tab 4 at 1440 (outgoing/incoming): `60ms 1.00/0.00`, `118ms 0.13/0.00`, `169ms 0.01/0.15`, `218ms 0.00/0.67`, `298ms 0.00/0.95`. At 390 the incoming panel is at 0.36 by 167ms. The low point lasts about 60-70ms. That is half the R14 gap, but it is not yet a true crossfade.

### Posters while scrolling (`r15scroll`)

| Viewport / page     | Samples | Max live (R14) | Max running infinite (R14) | Fully visible but paused |
| ------------------- | ------- | -------------- | -------------------------- | ------------------------ |
| 390x844 /work       | 28      | 1 (1)          | 20 (20)                    | 8                        |
| 390x844 /           | 43      | 1 (1)          | 19 (19)                    | 1                        |
| 390x844 /work/kuno  | 18      | 1 (1)          | 16 (16)                    | 0                        |
| 1440x900 /work      | 21      | 1 (1)          | 20 (20)                    | 10                       |
| 1440x900 /          | 33      | 1 (1)          | 16 (16)                    | 3                        |
| 1440x900 /work/kuno | 16      | 1              | 16                         | 0                        |
| 360x640 /work       | 37      | 1              | 20                         | 0                        |
| 360x640 /           | 59      | 1              | 16                         | 0                        |
| 360x640 /work/kuno  | 24      | 1              | 16                         | 0                        |

Every figure matches R14.

### Wisp rests at 390x844 (`r15perch`)

| Page       | Samples | On a surface                                  | 0px from text                         | Full body 4px or less from the edge      | Peeks |
| ---------- | ------- | --------------------------------------------- | ------------------------------------- | ---------------------------------------- | ----- |
| /          | 18      | 3 (1 peek over a project card, 2 depth tiles) | 2 ("Where things stand.", "Layers ·") | 4 (y=4900 R4, 5600 R4, 7700 R2, 9100 R3) | 2     |
| /work/kuno | 7       | 3 (surface card, `li`, section grid)          | 2 (lede, "Built onboarding…")         | 0 (R14: 3)                               | 0     |
| Total      | 25      | **6 (24%)**, same as R14                      | 4 (R14: 4)                            | **4** (R14: 6)                           | 2     |

The headline is a line spot at `300,109 77x48`, with R=13. Wisp's radius on a phone is 21, so the clamped edge or line spot puts the body's right edge at about 10-15px. The four rests at 2-4px have body centres at about 350-356px. That is outside the clamp's maximum of 340px. It matches `floatSpot`'s fixed candidate `bounds.right - radius * 1.85` (about 345), plus bob. Two of them (y=4900 and 5600) are float rests on depth tiles: when every other spot covers text, `onCard` adds only +1 to the score.

## Regressions and bugs

- No regressions from this round's changes.
- Bug found this round (it was there before): at 768px the Supports controls are 105px wide and 3 of 6 labels are cut off. `md:` switches to `repeat(var(--n))` six columns at a width where two or three columns fit.
- The clamp does not reach `floatSpot`'s non-peek candidate. Four phone rests still sit 2-4px from the edge.

## What each item below 10 needs (ranked)

1. **Wisp on phone surfaces and text (6 of 25 on surfaces, 4 at 0px).** This has been the top item for many rounds. Give the non-peek `floatSpot` candidate the same `- 8` clamp (`bounds.right - radius * 1.85 - 8`). Treat `onCard` as a hard reject before coverage is compared, or score it above any small text overlap; if nothing fits, use the peek. Add an 8px text gap to `blocked` for perches. Target: 2 or fewer of 25 on surfaces, 0 at 0px, 0 full-body rests within 8px of the edge.
2. **/work/kuno hero (16 loops from one host) and the 20-loop /work poster.** Give each anatomy tile its own solo play state, and trim that poster to 16 loops or fewer. Gate: 16 or fewer at every scroll sample.
3. **Supports at tablet widths.** Hold `grid-cols-2` or `grid-cols-3` up to `lg`, or switch to six columns only when each button is at least 140px. Gate: 0 labels cut off at 768 and 900.
4. **Hero at laptop edges.** The trace log is hidden at 1280, 1366 and 1536. 1366x768 is 5px over the fold. A compact two-row log would fix both.
5. **True panel crossfade and the reduced-motion expression fade.** Drop the incoming `.st-panel` delay to about 0-40ms so the panels overlap instead of dipping. Fade Wisp's engaged expression swaps over 150-200ms under reduced motion. Write the numeric idle gate in `validation.md`, and add the 8px clamp to `architecture.md`. Smaller items: CountUp should show its final value on a return visit, and the contact hint should appear only once.
