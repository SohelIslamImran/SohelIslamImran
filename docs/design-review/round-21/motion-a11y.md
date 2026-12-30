# Motion, interaction and accessibility review (round 21)

## Overall: 9.8/10 (round 20: 9.8, round 19: 9.8, round 18: 9.8, round 17: 9.7, round 16: 9.7, round 15: 9.6, round 14: 9.6, round 13: 9.5, round 12: 9.3, round 11: 9.2, round 10: 9.2, round 9: 9.0, round 8: 8.9, round 7: 8.7, round 6: 8.5, round 5: 8.0, round 4: 7.8, round 3: 7.4, round 2: 6.8, round 1: 6.0)

Four of the five claims hold when measured. The headline claim does not hold for the whole range. Wisp ends the home headline at 360, 390, 414, 460, 485, 492, 500, 600, 768, 1024, 1280, 1366, 1440, 1920 and 2560. It does **not** end it at 470 or 480. At those widths it rests beside the status row about 125px above the headline, in every sample (3 of 3 at 480 and 3 of 3 at 470). At 470 the new greedy wrap also leaves "layer" alone on the last line ("to end, secure at every / layer"), which is a typographic regression. So a new 461–480px band (large phones in landscape, small tablets, split-screen) lost both the full stop and the line break. CountUp's entry flash has shrunk from about a second of the final value to a few frames on a sliver. The copy hint now stays gone across reloads in the same tab. The story chapter header's shadow is gone (`box-shadow: none` on all headers). Phone surface rests are unchanged at 6 of 25. The score stays at 9.8: two items improved, but the new 470/480 band costs about the same.

## Ratings

| Item                                                                                         | R1  | R20  | R21     | Note                                                                                                     |
| -------------------------------------------------------------------------------------------- | --- | ---- | ------- | -------------------------------------------------------------------------------------------------------- |
| Nav dock (desktop)                                                                           | 8   | 8    | 8       | Unchanged                                                                                                |
| Nav dock (phone)                                                                             | 7   | 8    | 8       | Unchanged                                                                                                |
| Hero headline                                                                                | 7   | 9.5  | 9.5     | Ends the headline at 15 of 17 widths, 360–2560. Fails at 470 and 480. Orphan "layer" at 470              |
| Hero CTAs                                                                                    | 7   | 10   | 10      | Unchanged                                                                                                |
| Hero StackTrace                                                                              | 6   | 10   | 10      | Unchanged                                                                                                |
| Hero trace log                                                                               | 5   | 6.5  | 6.5     | Still hidden at laptop widths                                                                            |
| Wisp in gutter / perches                                                                     | 6   | 8.5  | 8.5     | Phone: 6/25 on a surface (same as R20), 3/25 at 0px (R20: 2). Other heading perches hold                 |
| Wisp, reduced motion                                                                         | 5   | 9.5  | 9.5     | No change                                                                                                |
| Bento                                                                                        | 5   | 9    | 9       | Unchanged                                                                                                |
| CountUp / RollingNumber                                                                      | 4   | 8.5  | **9**   | Final→0 now lasts about 66ms (2→23px in view) instead of about 1s. The key is still the display string   |
| Project cards                                                                                | 5   | 8.5  | 8.5     | Unchanged                                                                                                |
| Project illustrations                                                                        | 5   | 9.5  | 9.5     | Unchanged                                                                                                |
| Career timeline                                                                              | 7   | 8    | 8       | Unchanged                                                                                                |
| Supports (How I work)                                                                        | 6   | 9.5  | 9.5     | Unchanged                                                                                                |
| Contact                                                                                      | 7   | 9    | **9.5** | Hint stays gone after a reload in all three configs. A new tab teaches again (sessionStorage is per tab) |
| /work/kuno                                                                                   | 6   | 8    | 8       | Unchanged (3/7 phone rests on surfaces)                                                                  |
| /story                                                                                       | 7   | 8.5  | 8.5     | Shadow gone, as claimed. Phone rest at 4200 overlaps the right edge of the paragraph's words             |
| /resume                                                                                      | 7   | 9.5  | 9.5     | Unchanged                                                                                                |
| /links                                                                                       | 7   | 9    | 9       | Unchanged                                                                                                |
| Timing system                                                                                | –   | 10   | 10      | Unchanged                                                                                                |
| Docs vs code                                                                                 | –   | 9.75 | 9.75    | `architecture.md` describes the drop. Still missing: the numeric reduced-motion idle gate                |
| Unchanged: map, testimonial, footer, /work index 7.5, field notes, 404, palette, route 7.5-8 |     |      |         |                                                                                                          |

## Measurements

Scripts are in `/tmp/critic-motion/` and raw outputs are in `o21*.txt`.

- Rerun: `r18line` (headline, 3 parallel batches), `r17perch` (390: `/`, `/work/kuno`, `/story`, `/work`).
- New: `r21count.mjs`/`r21count2.mjs` (entry frames under smooth scroll), `r21copy.mjs` (copy hint after reload and in a new tab), `r21w480.mjs` (headline stills from 440 to 500, `r21w480mont.png`, `r21edgemont.png`), and `r21crop.mjs` (`r21cropmont.png`).

### Headline rest (`r18line`, centre gap from the final glyph; t=7s / 10s)

| Viewport                  | R21                                                     | Ends headline?                                                                  |
| ------------------------- | ------------------------------------------------------- | ------------------------------------------------------------------------------- |
| 360x740                   | 48, 46                                                  | yes                                                                             |
| 390x844                   | 44, 39                                                  | yes                                                                             |
| 414x896                   | 52, 45                                                  | yes                                                                             |
| 440 / 460                 | still                                                   | yes (`r21edgemont`)                                                             |
| **470x900**               | 315, 297                                                | **no**: rests by the status row. The last line is "layer" alone                 |
| **480x900**               | 19, 20 horizontally, but body y112–161 vs line y237–291 | **no**: the status row again, 3/3 samples                                       |
| 485 / 492                 | 24, 23 / 21, 26                                         | yes, tight (gap −14 to +3px on the glow box, clear of the glyphs in the stills) |
| 500 / 600 / 768           | still / 46, 52 / 50, 52                                 | yes                                                                             |
| 1024 / 1280 / 1366 / 1440 | 55, 44 / 45, 48 / 33, 58 / 67, 55                       | yes. 1440 drift is still about 67px at one sample                               |
| 1920 / 2560               | 57, 56 / 54, 58                                         | yes                                                                             |

The likely cause at 480: from 480px the 8em lead puts "secure at every layer" on its own line, about 415px wide. With the gutter, `room` (`stageBounds().right − 1.7r − 8`) is smaller than `edge + 1.25r`, so the line spot cannot fit and the scorer chooses another perch. At 470 the greedy wrap leaves "layer" alone; the line above ("…secure at every") reaches the footprint at every drop, so `first` is pushed far right and loses.

### CountUp (`r21count`, smooth scroll on)

| Entry depth | 1440                                                                          | 390              |
| ----------- | ----------------------------------------------------------------------------- | ---------------- |
| 2px         | final shown, then 0, then counts (16 frames)                                  | same (67 frames) |
| 30px        | traced: final at 2px in (968ms), **0 at 23px in (1034ms)**, counts to 204,483 | same pattern     |
| 120px       | same                                                                          | same             |

The flash is now 1–4 frames, on the top ~20px of the figure. Keys are still `count-up:204,483` and `count-up:302`. Note that the seeded npm figure changed this round (204,483), so the earlier session key from 79,185 no longer matches. A value change re-counts, which is correct, but the key should be an identity.

### Copy hint (`r21copy`)

| Step                  | 1440 mouse                          | 390 touch | 1440 reduced |
| --------------------- | ----------------------------------- | --------- | ------------ |
| Rest / hover / focus  | hint                                | hint      | hint         |
| Copy +0.3s / +2.9s    | announced / empty                   | same      | same         |
| Second copy           | announced                           | same      | same         |
| **After reload**      | **empty**, and stays empty on hover | **empty** | **empty**    |
| New tab, same context | hint back                           | hint back | hint back    |
| Live region height    | 20px throughout                     | 20px      | 20px         |

### Wisp rests at 390x844 (`r17perch`)

| Page                  | Samples | On a surface                                                                                                                                                      | 0px from text                                                                                |
| --------------------- | ------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------- |
| /                     | 18      | 3 (project card 2100, depth tiles 4900 and 5600)                                                                                                                  | 2 ("secure" at 0, a line-box touch only, clear in the still; "Layers ·" at 7000)             |
| /work/kuno            | 7       | 3 (`section.grid` 1400 and 2800, `li` 2100)                                                                                                                       | 1 ("Built onboarding…" 2100)                                                                 |
| Total                 | 25      | **6** (R20: 6)                                                                                                                                                    | **3** (R20: 2)                                                                               |
| /story (new baseline) | 11      | 1 (end card, top-edge spot beside its h2)                                                                                                                         | 1 ("In March 2026…" 4200: Wisp sits in the rag and its glow covers the ends of "the"/"each") |
| /work (new baseline)  | 13      | 1 real (project card 4900). The 2 `header.mb-6` hits are a 1px top rule, not a surface: these are clean heading-end perches after "Open source" and "Experiments" | 1 ("Open source" 1px, a heading perch)                                                       |

The other heading perches checked (story end h2, /work section h2s, "Where things stand.", "Work I've shipped.") show no regression from the `lineSpot` change.

## Regressions and bugs

- **New: 461–480px headline band.** At 470 the last line is the orphan "layer", and at 470 and 480 Wisp does not end the headline. This contradicts the commit message and the README claim "every width from 360px to 2560px".
- Minor: a /story phone rest at 4200 sits in the paragraph's rag, touching words (glow over "the").
- Still open: depth tiles 2/2, Kuno surfaces 3/7, "Layers ·" at 0px, the CountUp key is the display string, and the trace log is hidden at laptop widths.

## What each item below 10 needs (ranked)

1. **Close the 461–480 band.** Move the block-line/8em breakpoint so the last line plus `edge + 1.7r + 9` always fits (for example, `min-width: 500px`), or keep `balance` between 440 and 499. Then make `lineSpot` fall back to a lower drop or a smaller gap before giving up, and add 470 and 480 to the width sweep in `validation.md`. Gate: Wisp ends the headline at every 10px step from 360 to 2560, with no single-word last line.
2. **Wisp on phone surfaces (6/25) and body-on-text rests (3/25).** Refuse `line`/`edge` spots inside depth tiles and Kuno `section.grid` when a gutter spot exists. Give "Layers ·" and the /story rag the 8px clearance. Gate: 2 or fewer on surfaces, and 0 body-on-glyph rests.
3. **/work/kuno hero (16 loops from one host) and the 20-loop /work poster.** Give each tile its own play state, and trim the poster to 16 loops or fewer.
4. **Hero trace log at laptop widths** (1280/1366/1536). A compact two-row log fits.
5. **CountUp, last mile.** Prime off-screen counters to 0 on mount (or observe with a positive bottom rootMargin) so not even a few frames of the final value show. Key the session memory by route + label, not the value. Then the small edges: the numeric reduced-motion idle gate in `validation.md`, a 150–200ms fade for engaged expression swaps under reduced motion, and the headline's breathing drift (still about 67px at one 1440 sample).
