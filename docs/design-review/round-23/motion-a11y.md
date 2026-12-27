# Motion, interaction and accessibility review (round 23)

## Overall: 9.8/10 (round 22: 9.8, round 21: 9.8, round 20: 9.8, round 19: 9.8, round 18: 9.8, round 17: 9.7, round 16: 9.7, round 15: 9.6, round 14: 9.6, round 13: 9.5, round 12: 9.3, round 11: 9.2, round 10: 9.2, round 9: 9.0, round 8: 8.9, round 7: 8.7, round 6: 8.5, round 5: 8.0, round 4: 7.8, round 3: 7.4, round 2: 6.8, round 1: 6.0)

All the claims hold when measured. The source change is two classes in `HomeHero.tsx`: the 3.6vw override is gone, and `lg:max-xl` uses a 1.4fr/1fr grid. At 1030–1270 the headline is now 44–50.8px (R22: 37.1–45.7px). It is never smaller than the 41.6px phone cap. The xl edge is continuous: 50.8px at 1270, 51.2px at 1280 and 51.6px at 1290 (R22 jumped 13%). The 221-width sweep still finds exactly two headline shapes and no one-word last line. Wisp ends the headline in 26 of 26 fresh-load samples, including 10 widths from 1024 to 1270. At 1024–1050 the stack tabs stay 61–69px from Wisp, about the same as R22's 63–75px. The stack illustration and trace panel do not clip or overflow at any width from 1024 to 1279. The page has 0px horizontal overflow, every tab is at least 183×44, and no visible text is truncated. Closing the R22 laptop-size regression is real progress. The overall score stays at 9.8 because nothing else changed this round, and the items that have held it there since round 18 are still open. There is one new, small cost. The larger headline pushes the hero CTAs to the fold at 1240–1279×768. At 1279×768 their bottom edge is at 770px, so 2px is cut off.

## Ratings

| Item                                                                                         | R1  | R22  | R23     | Note                                                                                                                                                                    |
| -------------------------------------------------------------------------------------------- | --- | ---- | ------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Nav dock (desktop)                                                                           | 8   | 8    | 8       | Unchanged                                                                                                                                                               |
| Nav dock (phone)                                                                             | 7   | 8    | 8       | Unchanged                                                                                                                                                               |
| Hero headline                                                                                | 7   | 10   | 10      | Still 2 shapes, no one-word last line (221 widths). 26/26 samples end the headline. Laptop size restored: 44px at 1024, and no step at xl                               |
| Hero CTAs                                                                                    | 7   | 10   | **9.5** | At 1279×768 the CTA bottom is at 770px, 2px past the fold. At 1240×768 it is at 761px, with 7px to spare. At 1280×768 the row is at 694px                               |
| Hero StackTrace                                                                              | 6   | 10   | 10      | At 1024–1279: no clipping, 0px page overflow, tabs 183–233×44, two columns. The glow span bleeds 37–52px past the column, but it is decorative and the section clips it |
| Hero trace log                                                                               | 5   | 6.5  | 6.5     | Still hidden at laptop widths. At 1024–1279×768 the detail panel crosses the fold (bottom at 816–905px). At 1280×768 its bottom is at 751px                             |
| Wisp in gutter / perches                                                                     | 6   | 8.5  | 8.5     | Not re-sampled (no perch code changed). R21: 6/25 phone rests on surfaces, 3/25 at 0px                                                                                  |
| Wisp, reduced motion                                                                         | 5   | 9.5  | 9.5     | Unchanged                                                                                                                                                               |
| Bento                                                                                        | 5   | 9    | 9       | Unchanged                                                                                                                                                               |
| CountUp / RollingNumber                                                                      | 4   | 9    | 9       | Unchanged. The key is still the display string                                                                                                                          |
| Project cards                                                                                | 5   | 8.5  | 8.5     | Unchanged                                                                                                                                                               |
| Project illustrations                                                                        | 5   | 9.5  | 9.5     | Unchanged                                                                                                                                                               |
| Career timeline                                                                              | 7   | 8    | 8       | Unchanged                                                                                                                                                               |
| Supports (How I work)                                                                        | 6   | 9.5  | 9.5     | Unchanged                                                                                                                                                               |
| Contact                                                                                      | 7   | 9.5  | 9.5     | Unchanged                                                                                                                                                               |
| /work/kuno                                                                                   | 6   | 8.5  | 8.5     | Unchanged (16-loop hero, 3/7 surface rests)                                                                                                                             |
| /story                                                                                       | 7   | 8.5  | 8.5     | Unchanged                                                                                                                                                               |
| /resume                                                                                      | 7   | 9.5  | 9.5     | Unchanged                                                                                                                                                               |
| /links                                                                                       | 7   | 9    | 9       | Unchanged                                                                                                                                                               |
| Timing system                                                                                | –   | 10   | 10      | Unchanged                                                                                                                                                               |
| Docs vs code                                                                                 | –   | 9.75 | 9.75    | `validation.md` still has no numeric reduced-motion idle gate and no 10px headline sweep. This round's commit changed only `HomeHero.tsx` and the review docs           |
| Unchanged: map, testimonial, footer, /work index 7.5, field notes, 404, palette, route 7.5-8 |     |      |         |                                                                                                                                                                         |

## Measurements

The scripts are in `/tmp/critic-motion/`, and the raw outputs are in `o23*.txt`.

- `r23type.mjs` (`o23type.txt`): this reuses `r22type`. It loads one page with reduced motion and steps the viewport from 360 to 2560 in 10px steps. For each width it records the headline lines, the font size and the tablist rect.
- `r23line.mjs` (`o23lineA.txt`, `o23lineB.txt`): this reuses `r22line`. Each width gets a fresh load in the dark theme, with touch below 640px. It waits 9s, then takes one sample. A canvas-on/off pixel diff gives Wisp's body, which is measured against the word "layer" and against `[role=tablist]`.
- `r23clip.mjs` (new): measures `.hero-side` at 1024, 1050, 1100, 1150, 1200, 1240 and 1279×768, plus 1024×1366, 1180×820 and 1280×800. It lists descendants that cross the column edge and visible text where scrollWidth is greater than clientWidth. It also records the tab sizes and the page's horizontal overflow. The stills are `r23side-1024/1150/1279.png`.
- `r23cta.mjs` (new): measures the bottom of the hero CTAs and the tab panel at 768px height, from 1024 to 1366.

### Headline size (`r23type`)

| Width                | R22                           | R23                           |
| -------------------- | ----------------------------- | ----------------------------- |
| 420–630              | 41.6px                        | 41.6px                        |
| 1020 (single column) | 73.4px                        | 73.4px                        |
| 1030–1100            | 37.1–39.6px                   | **44px** (clamp floor)        |
| 1150 / 1200 / 1250   | 41.4 / 43.2 / 45.0px          | **46 / 48 / 50px**            |
| 1270 → 1280 → 1290   | 45.7 → 51.2 → 51.6 (13% step) | **50.8 → 51.2 → 51.6** (0.8%) |
| 1440+                | 57.6px                        | 57.6px                        |

Shapes: "I build products end / to end, secure / at every layer" at 360–630 (28 widths), and "I build products / end to end, / secure at every layer" at 640–2560 (193 widths). The ONEWORD count is 0. The 1020→1030 drop (73.4→44px) is the switch from one column to two, as before.

### Wisp rest on the headline (`r23line`, gap = body left − right edge of "layer")

| Viewport                          | Gap (px)                    | Tabs distance         | Ends?     |
| --------------------------------- | --------------------------- | --------------------- | --------- |
| 360 / 400 / 470 / 480 / 520 / 600 | 10 / 27 / 25 / 18 / 13 / 35 | 495–875               | 6/6       |
| 640 / 700 / 768 / 850 / 1000      | 35 / 21 / 34 / 25 / 15      | 376–391               | 5/5       |
| 1024×768 / 1030 / 1050            | 36 / 25 / 20                | **63 / 61 / 69**      | 3/3       |
| 1080 / 1100 / 1110                | 11 / 35 / 8                 | 115 / 117 / 110       | 3/3       |
| 1150 / 1200 / 1240 / 1270         | 16 / 16 / 12 / 30           | 137 / 134 / 146 / 164 | 4/4       |
| 1280 / 1366 / 1440 / 1920 / 2560  | 9 / 13 / 26 / 26 / 23       | 328–390               | 5/5       |
| Total                             |                             |                       | **26/26** |

In every sample, the vertical centre of the body is inside the line box of "layer". The tightest gaps (8–10px at 1110, 1280 and 360) come from the diff box, which includes the glow. In the stills the body is clear of the glyphs. At 1080–1270 the tabs are now 110–164px away (R22: 75–433px). The headline is bigger and the stack column is narrower, but the narrowest distance is still the 61–69px at 1024–1050.

### Stack side at 1024–1279 (`r23clip`, `r23cta`)

| Viewport | Side column      | Tabs               | Overflow / clip  | Panel bottom | CTA bottom |
| -------- | ---------------- | ------------------ | ---------------- | ------------ | ---------- |
| 1024×768 | 612–984 (372px)  | 183×44, 2 columns  | none (glow only) | 816          | 715        |
| 1100×768 | 658–1060 (402px) | 198×44             | none             | 841          | 728        |
| 1180×768 | 706–1140 (434px) | 214×44             | none             | 870          | 747        |
| 1240×768 | 742–1200 (458px) | 226×44             | none             | 891          | 761        |
| 1279×768 | 766–1239 (473px) | 233×44             | none             | 905          | **770**    |
| 1280×768 | 672–1240 (568px) | 74–156×40, one row | none             | 751          | 694        |

`document.scrollWidth − innerWidth` is 0 at every width. The only element crossing the column edge is `span.st-glow`, a decorative halo inside the clipped hero. The only text with scrollWidth greater than clientWidth is the visually hidden "Play the layer tour" label (1px, on purpose). In the stills, the isometric stack draws whole, from the top plate to the bottom plate. "Infrastructure" fits its tab with room to spare. "STACK TRACE / Send a request / Pull apart" sits on one row without collision at 1024.

## Regressions and bugs

- **Minor, new: CTA fold at 1240–1279×768.** Bigger type adds about 55px to the copy column. At 1279×768 the CTA row ends 2px below the fold, and at 1240 it has 7px of clearance. At 1280 the row comes back to 694px because the xl layout is shorter. This is a 768px-tall band, and the existing `max-height:800px` tightening only reaches the margins. A slightly smaller `mt-12`→`mt-8` at `lg:max-xl` with max-height 800px, or `mt-6` before the intro, would recover about 20px.
- **Fixed:** the R22 laptop headline size (36.9px at 1024, and the 13% xl step).
- Still open from R22: phone surface rests 6/25 and body-on-text rests 3/25, Kuno surfaces 3/7, "Layers ·" at 0px, the /story rag rest, the CountUp key being the display string, the trace log hidden at laptop widths, and the Kuno 16-loop hero / 20-loop /work poster.

## What each item below 10 needs (ranked)

1. **Wisp on phone surfaces (6/25) and body-on-text rests (3/25).** Refuse `line`/`edge` spots inside depth tiles and Kuno `section.grid` when a gutter spot exists. Give "Layers ·" and the /story rag the 8px clearance. Gate: 2 or fewer on surfaces, and 0 body-on-glyph rests.
2. **/work/kuno hero (16 loops from one host) and the 20-loop /work poster.** Give each tile its own play state, and trim the poster to 16 loops or fewer.
3. **Hero trace log at laptop widths.** It is hidden at 1280/1366/1536, and at 1024–1279×768 the detail panel crosses the fold (816–905px). A compact two-row log, or a shorter panel at `lg:max-xl` on short viewports, fits.
4. **CTA fold at 1240–1279×768.** Tighten the intro/CTA margins in the `lg:max-xl` + `max-height:800px` band so the CTA row ends at 750px or above across 1024–1279×768. Gate: rerun `r23cta`, and keep the 26-width Wisp sweep at 26/26.
5. **CountUp, last mile, and docs.** Prime off-screen counters to 0 on mount, or observe with a positive bottom rootMargin. Key session memory by route + label, not by value. Add the numeric reduced-motion idle gate and the 10px headline sweep (360–2560, no one-word last line, Wisp ends the line, tabs 60px or more) to `validation.md`. Add a 150–200ms fade for engaged expression swaps under reduced motion.
