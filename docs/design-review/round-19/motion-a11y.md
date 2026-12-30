# Motion, interaction and accessibility review (round 19)

## Overall: 9.8/10 (round 18: 9.8, round 17: 9.7, round 16: 9.7, round 15: 9.6, round 14: 9.6, round 13: 9.5, round 12: 9.3, round 11: 9.2, round 10: 9.2, round 9: 9.0, round 8: 8.9, round 7: 8.7, round 6: 8.5, round 5: 8.0, round 4: 7.8, round 3: 7.4, round 2: 6.8, round 1: 6.0)

Both claims hold when measured. The StackTrace keyboard is now finished. The perch change works on desktop, but the phone numbers did not improve.

**StackTrace: the column edges now hold, and there is a test.** At 320, 390 and the 1024 stacked grid, Right from Security now stays on Security, Left from API stays on API, and Left from Interface stays on Interface. In R18, the first two moved diagonally to Release and Interface. The other 13 of the 16 key cases match R18 exactly at all five widths, and 1280/1440 still step and wrap. `tab-step.test.ts` covers the single list, the two-column reading order, the edge hold and other keys. It would have caught the R17 bug. Nothing is left on this item, so it moves to 10.

**Heading-end perches: the claim is verified on desktop, but phone is unchanged.** On /work/kuno at 1440x900, Wisp rests after "Kuno" in 3 of 3 samples. The body box starts 5, 17 and 7px past the "o" (text right = 350, body left = 355/367/357). In the crop, the face sits clear of the glyph with an even gap, and it reads as the title's full stop. At 390x844 it also rests after "Kuno" (body box 111–194, glyph right edge at 116). The script reports 0px there, but the crop shows only the glow overlapping. The face sits well clear of the "o".

On phone, this did not reduce surface rests or text contact. **5 of 25 rests are on a surface (R18: 4)** and **4 of 25 are 0px from text (R18: 4)**. The new surface rest is Kuno y=1400 on `section.grid`, next to "Six layers, from the int…". It looks like a heading-end perch that now passes even though it sits inside a surface. The home headline full stop barely moved. Its centre sits 40–63px past "layer" (R18: 35–61), which matches the expected +2–3px from 1.7r+9 versus 1.85r+4 at the small home radius.

## Ratings

| Item                                                                                         | R1  | R18  | R19    | Note                                                                                                                                                                                 |
| -------------------------------------------------------------------------------------------- | --- | ---- | ------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Nav dock (desktop)                                                                           | 8   | 8    | 8      | Unchanged                                                                                                                                                                            |
| Nav dock (phone)                                                                             | 7   | 8    | 8      | Unchanged                                                                                                                                                                            |
| Hero headline                                                                                | 7   | 9.5  | 9.5    | Centre 40–63px past "layer" at 1024–1440 (R18: 35–61), within sampling noise                                                                                                         |
| Hero CTAs                                                                                    | 7   | 10   | 10     | Unchanged                                                                                                                                                                            |
| Hero StackTrace                                                                              | 6   | 9.75 | **10** | Right/Left hold at the column edge (Security stays, API stays) at 320/390/1024. Unit test added. Stack layout unchanged                                                              |
| Hero trace log                                                                               | 5   | 6.5  | 6.5    | No change. Still hidden at 1280, 1366 and 1536                                                                                                                                       |
| Wisp in gutter / perches                                                                     | 6   | 8.5  | 8.5    | Desktop heading-end perch after "Kuno" works, 3/3 (+). Phone: 5 of 25 rest on a surface (R18: 4), with a new Kuno `section.grid` rest at 1400 (-). 0px from text: 4 of 25, unchanged |
| Wisp, reduced motion                                                                         | 5   | 9.5  | 9.5    | No code change                                                                                                                                                                       |
| Bento                                                                                        | 5   | 9    | 9      | Unchanged                                                                                                                                                                            |
| CountUp / RollingNumber                                                                      | 4   | 7.5  | 7.5    | Unchanged                                                                                                                                                                            |
| Project cards                                                                                | 5   | 8.5  | 8.5    | Unchanged                                                                                                                                                                            |
| Project illustrations                                                                        | 5   | 9.5  | 9.5    | No code change (peak is 20 loops on /work)                                                                                                                                           |
| Career timeline                                                                              | 7   | 8    | 8      | Unchanged                                                                                                                                                                            |
| Supports (How I work)                                                                        | 6   | 9.5  | 9.5    | Unchanged                                                                                                                                                                            |
| Contact                                                                                      | 7   | 8.5  | 8.5    | Unchanged                                                                                                                                                                            |
| /work/kuno                                                                                   | 6   | 8    | 8      | Wisp now perches after the title (nice), but still 16 loops from one host                                                                                                            |
| /story                                                                                       | 7   | 8.5  | 8.5    | Unchanged                                                                                                                                                                            |
| /resume                                                                                      | 7   | 9.5  | 9.5    | Unchanged                                                                                                                                                                            |
| /links                                                                                       | 7   | 9    | 9      | Unchanged                                                                                                                                                                            |
| Timing system                                                                                | –   | 10   | 10     | Unchanged                                                                                                                                                                            |
| Docs vs code                                                                                 | –   | 9.5  | 9.5    | `architecture.md` now describes the 1px clearance correctly. Still false: "peeks from a gap between cards". Still missing: the numeric reduced-motion idle gate in `validation.md`   |
| Unchanged: map, testimonial, footer, /work index 7.5, field notes, 404, palette, route 7.5-8 |     |      |        |                                                                                                                                                                                      |

## Measurements vs round 18

Scripts are in `/tmp/critic-motion/` and raw outputs are in `o19*.txt`.

- `r18keys`, `r18line`, `r17perch` and `r17edge` were rerun unchanged.
- New: `r19h1.mjs` (heading last-text-rect geometry on /work/kuno) and `r19kcrop.mjs` (crops `r19kuno-390.png` and `r19kuno-1440.png`).

### Arrow keys (`r18keys`, reduced motion)

| Key        | From      | 320 / 390 / 1024 (grid) R19 | R18                | 1280 / 1440 (stack) |
| ---------- | --------- | --------------------------- | ------------------ | ------------------- |
| ArrowDown  | Interface | API                         | API                | API                 |
| ArrowDown  | Data      | Security                    | Security           | Security            |
| ArrowUp    | Security  | Data                        | Data               | Data                |
| ArrowRight | Interface | Security                    | Security           | API                 |
| ArrowRight | Data      | Release                     | Release            | Security            |
| ArrowRight | Security  | **Security (hold)**         | Release (diagonal) | Infrastructure      |
| ArrowLeft  | Security  | Interface                   | Interface          | Data                |
| ArrowLeft  | Interface | **Interface (hold)**        | Interface (clamp)  | Release (wrap)      |
| ArrowRight | Release   | Release                     | Release            | Interface (wrap)    |
| Home / End | –         | Interface / Release         | same               | same                |

All three grid widths behave identically. Selection follows focus on every press. Left from API was not in the 16-case set, but `tabStep("ArrowLeft", 1, 6, 2) === 1` is asserted in the new test.

### Heading-end perch on /work/kuno (`r17edge` at y=0, 3 samples)

| Viewport | "Kuno" glyph right | Body box left (3 samples) | Gap                                                       |
| -------- | ------------------ | ------------------------- | --------------------------------------------------------- |
| 1440x900 | 350                | 355, 367, 357             | **5, 17, 7px**. Rests after the title 3/3                 |
| 390x844  | 116                | 111 (one sample)          | -5px box. The crop shows glow only, and the face is clear |

At 1440, y=2100, Wisp rests in the right gutter beside "Added enterprise single…" (35–53px), not on a surface.

### Headline rest (`r18line`, centre gap from the "r" of "layer")

| Viewport | R19 (3 samples) | R18        |
| -------- | --------------- | ---------- |
| 1024x768 | 43, 60, 45      | 44, 39, 57 |
| 1280x800 | 45, 59, 44      | 41, 45, 41 |
| 1366x768 | 49, 48, 50      | 38, 61, 38 |
| 1440x900 | 40, 63, 52      | 39, 56, 39 |

The body-edge gap was -3 to 27px. The single -3 (1280, t=10s) is glow, the same as in R18.

### Wisp rests at 390x844 (`r17perch` plus `r17edge` resamples)

| Page       | Samples | On a surface                                           | 0px from text                                           |
| ---------- | ------- | ------------------------------------------------------ | ------------------------------------------------------- |
| /          | 18      | 3 (project card at 2800, depth tiles at 4900 and 5600) | 2 ("Where things stand." at 4200, "Layers ·" at 7000)   |
| /work/kuno | 7       | **2** (`section.grid` at 1400 _new_, and at 2100)      | 2 ("Kuno" at 0, glow only. "Built onboarding…" at 2100) |
| Total      | 25      | **5** (R18: 4)                                         | **4** (R18: 4)                                          |

Resamples (3 each):

- Project card at 2800: 2/3 on the card.
- Depth tiles at 4900 and 5600: 3/3 each, unchanged.
- "Where things stand.": 1/3 at 0px (R18: 3/3), with 12–13px otherwise. This is the one improvement that is consistent with the new clearance.
- "Layers ·": still 0px 3/3.

## Regressions and bugs

- Minor, likely a side effect: more heading perches now pass, and one of them is inside a surface. Kuno at 390, y=1400 rests on `section.grid` next to the "Six layers…" heading. That raises the phone surface count from 4 to 5 of 25.
- Fixed: the StackTrace diagonal clamp at the column edge.
- Fixed: there was no test for the tab stepping.
- Still open: the depth tiles absorb 6 of 6 resamples. The `floatSpot` card cost still has no effect there.
- Still open: "Layers ·" touches text 3/3.

## What each item below 10 needs (ranked)

1. **Wisp on phone surfaces (5 of 25) and the "Layers ·" contact.** The depth tiles are still the main cause, because the peek footprint's left probe sits inside the full-width tile, so the card cost never separates the candidates. Let `onCard` ignore probes past the content column's edge, or move the peek clear of the 20px margin. Now that heading perches pass more often, refuse a `line` perch whose footprint lands inside a `[data-perch]`/`section.grid` surface (Kuno 1400 and 2100). Give "Layers ·" the same clearance that now works for "Kuno". Gate: 2 or fewer of 25 on surfaces, and 0 rests where the body (not the glow) touches text.
2. **/work/kuno hero (16 loops from one host) and the 20-loop /work poster.** Give each anatomy tile its own play state, and trim the poster to 16 loops or fewer.
3. **Hero trace log at laptop widths.** It is hidden at 1280, 1366 and 1536. A compact two-row log fits at 1366x768: CTAs settle at 698, with 18px spare above the panel.
4. **Docs truth.** Either make "peeks from a gap between cards" happen (item 1), or reword it. Write the numeric reduced-motion idle gate in `validation.md`.
5. **Small edges.** Fade Wisp's engaged expression swaps over 150–200ms under reduced motion. Make CountUp show its final value on a return visit. Show the contact hint only once. Tighten the headline rest's breathing drift, which still has one sample in three landing about 60px out at 1024–1440.
