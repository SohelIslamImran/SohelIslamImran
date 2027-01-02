# Motion, interaction and accessibility review (round 18)

## Overall: 9.8/10 (round 17: 9.7, round 16: 9.7, round 15: 9.6, round 14: 9.6, round 13: 9.5, round 12: 9.3, round 11: 9.2, round 10: 9.2, round 9: 9.0, round 8: 8.9, round 7: 8.7, round 6: 8.5, round 5: 8.0, round 4: 7.8, round 3: 7.4, round 2: 6.8, round 1: 6.0)

Both claims hold when measured. One small edge case remains in each.

**The StackTrace arrow keys now match the column grid.** At 320, 390 and the 1024 stacked hero (`.st-tabs` is a grid with `grid-auto-flow: column`, `aria-orientation="vertical"`), ArrowDown/ArrowUp step one tab, ArrowRight/ArrowLeft jump a column, and Home/End work. Down from Interface now goes to API, not Data, and Right from Interface goes to Security, not API. Every R17 failure is fixed. At 1280 and 1440 the old behaviour is unchanged: Down/Up step and clamp, Right/Left step and wrap. Focus and selection move together on every press (roving tabindex). Two things are still missing:

- The clamp moves diagonally at the column edges. Right from Security (top of the right-hand column) lands on Release (bottom right), because `min(5, 3+3)` clamps to the last index. Left from API should do the same in reverse (`max(0, 1-3)` gives Interface). A grid convention would leave focus where it is.
- No test was added, so the R17 bug could come back unnoticed.

**The headline full stop now sits against "layer".** `lineSpot` takes its edge from text-node rects only. Across 3 samples per viewport, Wisp's body centre sits **35–61px past the "r"** at 1024 to 1920 (claimed: about 48). The old whole-range edge would have pushed it a further 81px at 1280, 47px at 1366, 28px at 1024 and 16px at 1440/1536/1920. That matches the claimed R17 range of 66–129. In the crops at 1280 and 1366, Wisp now reads as the end of the line, not a separate object floating in the gutter.

**Correction to R17:** the 1024x768 CTA overflow I reported (771, 3px over) was measured 600ms after load, during the 16px entrance rise. Once settled (3s), the lowest CTA ends at **762**, 6px inside the fold. At 600ms it is 778, the same as R16. I am removing that item.

## Ratings

| Item                                                                                         | R1  | R17 | R18      | Note                                                                                                                                                                                                                                                                         |
| -------------------------------------------------------------------------------------------- | --- | --- | -------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Nav dock (desktop)                                                                           | 8   | 8   | 8        | Unchanged                                                                                                                                                                                                                                                                    |
| Nav dock (phone)                                                                             | 7   | 8   | 8        | Unchanged                                                                                                                                                                                                                                                                    |
| Hero headline                                                                                | 7   | 9   | **9.5**  | Wisp's centre sits 35–61px past "layer" at every desktop width (it was up to 129px). Settled CTAs fit at 1024x768 (762)                                                                                                                                                      |
| Hero CTAs                                                                                    | 7   | 10  | 10       | Unchanged                                                                                                                                                                                                                                                                    |
| Hero StackTrace                                                                              | 6   | 9.5 | **9.75** | Arrow keys follow the column grid at 320, 390 and 1024 (+). Right/Left clamp diagonally at the column edge (Security→Release, API→Interface), and no test was added (-). Crossfade unchanged: the opacities add up to 1.00, with 0ms where both are under 0.15               |
| Hero trace log                                                                               | 5   | 6.5 | 6.5      | No change. Still hidden at 1280, 1366 and 1536                                                                                                                                                                                                                               |
| Wisp in gutter / perches                                                                     | 6   | 8.5 | 8.5      | Phone: still **4 of 25 on a surface** (both depth tiles 3/3 in resamples, the project card 1/3 at 2100, Kuno `section.grid`). 0px from text: 4 of 25 (R17: 3), but see the measurements: the new hit is glow touching text, not the body                                     |
| Wisp, reduced motion                                                                         | 5   | 9.5 | 9.5      | No code change                                                                                                                                                                                                                                                               |
| Bento                                                                                        | 5   | 9   | 9        | Unchanged                                                                                                                                                                                                                                                                    |
| CountUp / RollingNumber                                                                      | 4   | 7.5 | 7.5      | Unchanged                                                                                                                                                                                                                                                                    |
| Project cards                                                                                | 5   | 8.5 | 8.5      | Unchanged                                                                                                                                                                                                                                                                    |
| Project illustrations                                                                        | 5   | 9.5 | 9.5      | No code change (peak is 20 loops on /work)                                                                                                                                                                                                                                   |
| Career timeline                                                                              | 7   | 8   | 8        | Unchanged                                                                                                                                                                                                                                                                    |
| Supports (How I work)                                                                        | 6   | 9.5 | 9.5      | Same 1/2/3/6 columns at 13 widths, nothing cut off                                                                                                                                                                                                                           |
| Contact                                                                                      | 7   | 8.5 | 8.5      | Unchanged                                                                                                                                                                                                                                                                    |
| /work/kuno                                                                                   | 6   | 8   | 8        | Still 16 loops (no code change)                                                                                                                                                                                                                                              |
| /story                                                                                       | 7   | 8.5 | 8.5      | Unchanged                                                                                                                                                                                                                                                                    |
| /resume                                                                                      | 7   | 9.5 | 9.5      | Unchanged                                                                                                                                                                                                                                                                    |
| /links                                                                                       | 7   | 9   | 9        | Unchanged                                                                                                                                                                                                                                                                    |
| Timing system                                                                                | –   | 10  | 10       | Unchanged                                                                                                                                                                                                                                                                    |
| Docs vs code                                                                                 | –   | 9.5 | 9.5      | `architecture.md` ("the end of each heading's last line") is still true after the text-node change. The `floatSpot` "peeks from a gap between cards" promise still does not happen on the depth tiles. There is still no numeric reduced-motion idle gate in `validation.md` |
| Unchanged: map, testimonial, footer, /work index 7.5, field notes, 404, palette, route 7.5-8 |     |     |          |                                                                                                                                                                                                                                                                              |

## Measurements vs round 17

Scripts are in `/tmp/critic-motion/` and raw outputs are in `o18*.txt`.

- `r18keys.mjs` checks 16 key presses at 5 widths under reduced motion.
- `r18line.mjs` checks Wisp's body (pixel diff with the canvas shown and hidden) against the headline's last text rect, 3 samples per viewport.
- `r18crop.mjs` saves the `r18line-*.png` crops.
- `r18cta.mjs` measures CTA bottoms at 600ms and 3s.
- `r18ph.mjs` saves the phone perch crops.
- `r17check`, `r17perch` and `r17edge` were rerun unchanged.

### Arrow keys (`r18keys`, reduced motion)

| Key        | From      | 320 / 390 / 1024 (grid)                | R17 at 390     | 1280 / 1440 (stack) |
| ---------- | --------- | -------------------------------------- | -------------- | ------------------- |
| ArrowDown  | Interface | **API**                                | Data           | API                 |
| ArrowDown  | API       | **Data**                               | Security       | Data                |
| ArrowDown  | Data      | Security (DOM order, matches vertical) | Infrastructure | Security            |
| ArrowDown  | Release   | Release (clamp)                        | –              | Release             |
| ArrowUp    | Security  | **Data**                               | API            | Data                |
| ArrowRight | Interface | **Security**                           | API            | API                 |
| ArrowRight | API       | **Infrastructure**                     | –              | Data                |
| ArrowRight | Data      | **Release**                            | Security       | Security            |
| ArrowRight | Security  | Release (**diagonal clamp**)           | –              | Infrastructure      |
| ArrowLeft  | Security  | **Interface**                          | Data           | Data                |
| ArrowLeft  | Release   | Data                                   | –              | Infrastructure      |
| ArrowRight | Release   | Release                                | –              | Interface (wrap)    |
| Home / End | –         | Interface / Release                    | –              | same                |

All three narrow widths behave identically. In the grid layouts the tab x positions are col 1 = 20 / 20 / 538 and col 2 = 163 / 198 / 764. Selection always follows focus.

### Headline rest (`r18line`, distance from the "r" of "layer")

| Viewport  | Body edge gap (3 samples) | Body centre gap | Old range edge beyond the text edge |
| --------- | ------------------------- | --------------- | ----------------------------------- |
| 1024x768  | 16, -2, 22                | 44, 39, 57      | +28                                 |
| 1280x800  | 10, 8, -2                 | 41, 45, 41      | **+81**                             |
| 1366x768  | 2, 23, -1                 | 38, 61, 38      | **+47**                             |
| 1440x900  | 5, 25, 1                  | 39, 56, 39      | +16                                 |
| 1536x864  | 22, 3, 4                  | 47, 42, 51      | +16                                 |
| 1920x1080 | -2, 9, 6                  | 35, 53, 45      | +16                                 |

The body box includes the glow and the breathing, so small negative edge gaps are glow over the hidden `data-wisp-home` "." and not overlap with "layer" (checked in the crops). At 390, Wisp rests in the top-right gutter (y≈110) and not on the headline, the same as before.

### Hero geometry (`r17check`, `r18cta`)

| Viewport | Lowest CTA at 600ms | Settled (3s) | Fold      |
| -------- | ------------------- | ------------ | --------- |
| 1024x768 | 778                 | **762**      | 768, fits |
| 1366x768 | 714                 | 698          | fits      |
| 1440x900 | 786                 | 770          | fits      |

The pillars are unchanged: 1/1/1/2/2/3/3/3/3/6/6/6/6 columns from 320 to 1440, nothing cut off. The crossfade's brighter panel was at its lowest at 0.56 (R17: 0.60, a sampling-phase difference), and no sample had both panels under 0.15. One 390 sample began late (at 526ms) under CPU contention, so I discarded it.

### Wisp rests at 390x844 (`r17perch` plus `r17edge` resamples)

| Page       | Samples | On a surface                                   | 0px from text                                                              |
| ---------- | ------- | ---------------------------------------------- | -------------------------------------------------------------------------- |
| /          | 18      | 3 (card at 2100, depth tiles at 4900 and 5600) | 3 ("Where things stand." at 4200, "Bugfixers" at 6300, "Layers ·" at 7000) |
| /work/kuno | 7       | 1 (`section.grid` at 2100)                     | 1 ("Built onboarding…" at 2100)                                            |
| Total      | 25      | **4** (R17: 4)                                 | **4** (R17: 3)                                                             |

Resamples (3 each):

- Depth tiles at 4900 and 5600: on a tile 3/3 each.
- Card at 2100: on the card 1/3.
- "Layers ·": 0px 3/3.
- "Where things stand.": 0px 3/3. The crop shows Wisp above-right of the heading, with only its sparkles reaching the cap height. The face does not touch the glyphs.
- "Bugfixers": 0px 1/3 (4–5px otherwise). It is a proper line-end perch.

The +1 is metric noise from the glow, not a regression from `glyphRects`.

## Regressions and bugs

- No new regressions measured.
- Minor: in the narrow grid, Right on Security and Left on API clamp to a tab in another row (Release, Interface). Expected: focus stays put.
- Still open: no test covers `onTabKeyDown` at either layout.
- Still open: the `floatSpot` card cost has no effect on the depth tiles.
- Withdrawn: the 1024x768 CTA overflow. It was an entrance-animation artifact, and the settled bottom is 762.

## What each item below 10 needs (ranked)

1. **Wisp on phone surfaces (4 of 25) and the line-end text gap.** This is unchanged since R16. The peek footprint's left probe (x≈366) sits inside the full-width depth tiles (right edge 370), so every candidate pays the card cost and the weight cannot change the winner. Let `onCard` ignore probes beyond the content column's edge, or shift the peek so it clears the 20px margin. Add an 8px glyph gap to `blocked` for line perches ("Layers ·", Kuno 2100). Then make `architecture.md`'s "peeks from a gap between cards" true. Gate: 2 or fewer of 25 on surfaces, and 0 rests where the body (not the glow) touches text.
2. **/work/kuno hero (16 loops from one host) and the 20-loop /work poster.** Give each anatomy tile its own play state, and trim that poster to 16 loops or fewer.
3. **Hero trace log at laptop widths.** It is hidden at 1280, 1366 and 1536. A compact two-row log fits at 1366x768: the panel ends at 750, the CTAs settle at 698, and there are 18px to spare.
4. **StackTrace keyboard edges and a test.** In the column grid, make Right/Left a no-op when the target is outside the grid (`index + 3 < count`, `index - 3 >= 0`), not a clamp. Add a component test that presses ArrowDown on Interface and ArrowRight on Interface at a 390px container, expecting API and Security. It would also have caught the R17 bug.
5. **Small edges and docs.** Write the numeric reduced-motion idle gate in `validation.md`. Fade Wisp's engaged expression swaps over 150–200ms under reduced motion. Make CountUp show its final value on a return visit, and show the contact hint only once. The headline rest could come in another 5–10px at 1366 and 1440, where one sample in three lands about 60px out (centre), during breathing drift.
