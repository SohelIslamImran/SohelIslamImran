# Motion, interaction and accessibility review (round 22)

## Overall: 9.8/10 (round 21: 9.8, round 20: 9.8, round 19: 9.8, round 18: 9.8, round 17: 9.7, round 16: 9.7, round 15: 9.6, round 14: 9.6, round 13: 9.5, round 12: 9.3, round 11: 9.2, round 10: 9.2, round 9: 9.0, round 8: 8.9, round 7: 8.7, round 6: 8.5, round 5: 8.0, round 4: 7.8, round 3: 7.4, round 2: 6.8, round 1: 6.0)

All three claims hold when measured. The round 21 gap is closed. In a layout sweep of all 221 widths from 360 to 2560 in 10px steps, the headline has exactly two shapes and never a one-word last line. Below 640 it sets "I build products end / to end, secure / at every layer" (28 widths). From 640 it sets "I build products / end to end, / secure at every layer" (193 widths). Wisp ends the headline in 48 of 48 fresh-load samples: every 10px step from 360 to 650, including 470 and 480, and 19 widths from 700 to 2560. Its gap from "layer" is 8–38px, and the body is never on the glyphs. At 1024–1279 the stack tabs stay 63px or more from Wisp. The Kuno anatomy rows now all name one tool or term ("React", "Webhooks", "PostgreSQL", "SSO / OIDC", "AWS", "Playwright · rollback"), with no "Built with" at 360 or 1440. The headline item reaches 10. The score stays at 9.8 because the items that held it there in rounds 18–21 (phone surface rests, the Kuno loops, the laptop trace log, the CountUp key) are unchanged. The new 3.6vw band also costs some type size. At 1024 the headline is 36.9px, smaller than a 420px phone's 41.6px, and it jumps 13% at the xl edge (45.7 to 51.6px).

## Ratings

| Item                                                                                         | R1  | R21  | R22     | Note                                                                                                                                                                                                               |
| -------------------------------------------------------------------------------------------- | --- | ---- | ------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Nav dock (desktop)                                                                           | 8   | 8    | 8       | Unchanged                                                                                                                                                                                                          |
| Nav dock (phone)                                                                             | 7   | 8    | 8       | Unchanged                                                                                                                                                                                                          |
| Hero headline                                                                                | 7   | 9.5  | **10**  | 48/48 samples end the headline (360–650 at every 10px, plus 19 wider widths). No one-word last line at any of 221 widths. Tabs at 63px or more at 1024–1080                                                        |
| Hero CTAs                                                                                    | 7   | 10   | 10      | Unchanged                                                                                                                                                                                                          |
| Hero StackTrace                                                                              | 6   | 10   | 10      | Unchanged                                                                                                                                                                                                          |
| Hero trace log                                                                               | 5   | 6.5  | 6.5     | Still hidden at laptop widths                                                                                                                                                                                      |
| Wisp in gutter / perches                                                                     | 6   | 8.5  | 8.5     | Not re-sampled this round (no perch code changed). R21: 6/25 phone rests on surfaces, 3/25 at 0px                                                                                                                  |
| Wisp, reduced motion                                                                         | 5   | 9.5  | 9.5     | Unchanged                                                                                                                                                                                                          |
| Bento                                                                                        | 5   | 9    | 9       | Unchanged                                                                                                                                                                                                          |
| CountUp / RollingNumber                                                                      | 4   | 9    | 9       | Unchanged. The key is still the display string                                                                                                                                                                     |
| Project cards                                                                                | 5   | 8.5  | 8.5     | Unchanged                                                                                                                                                                                                          |
| Project illustrations                                                                        | 5   | 9.5  | 9.5     | Unchanged                                                                                                                                                                                                          |
| Career timeline                                                                              | 7   | 8    | 8       | Unchanged                                                                                                                                                                                                          |
| Supports (How I work)                                                                        | 6   | 9.5  | 9.5     | Unchanged                                                                                                                                                                                                          |
| Contact                                                                                      | 7   | 9.5  | 9.5     | Unchanged                                                                                                                                                                                                          |
| /work/kuno                                                                                   | 6   | 8    | **8.5** | Anatomy rows use one form: a tool or term in every row, read the same at 360 and 1440. The caption keeps "Built with …" for the active layer, which fits. The 16-loop hero and the 3/7 surface rests are unchanged |
| /story                                                                                       | 7   | 8.5  | 8.5     | Unchanged (the phone rest in the rag at 4200 was not re-sampled)                                                                                                                                                   |
| /resume                                                                                      | 7   | 9.5  | 9.5     | Unchanged                                                                                                                                                                                                          |
| /links                                                                                       | 7   | 9    | 9       | Unchanged                                                                                                                                                                                                          |
| Timing system                                                                                | –   | 10   | 10      | Unchanged                                                                                                                                                                                                          |
| Docs vs code                                                                                 | –   | 9.75 | 9.75    | The numeric reduced-motion idle gate is still missing, and `validation.md` does not yet list the 10px headline sweep as a check                                                                                    |
| Unchanged: map, testimonial, footer, /work index 7.5, field notes, 404, palette, route 7.5-8 |     |      |         |                                                                                                                                                                                                                    |

## Measurements

Scripts are in `/tmp/critic-motion/` and raw outputs are in `o22*.txt`.

- `r22type.mjs` (`o22type.txt`): one page, reduced motion, viewport stepped 360→2560 by 10px. It records the headline's lines (grouped by word top), the font size and the tablist rect.
- `r22line.mjs` (`o22line.txt`): a fresh load per width, dark theme, touch below 640, a 9s settle, and one sample. It finds the body by canvas-on/off pixel diff and measures it against the right edge and line box of "layer". It also measures the distance to `[role=tablist]`. Stills are `r22line-*.png`, with a montage of 470/1024/1280 in `r22linemont.png`.
- `r22anat.mjs`: the text of the Kuno "Layers of the stack" rows at 360 and 1440.

### Headline shape (`r22type`, 221 widths)

| Band     | Widths | Lines                                                    | One-word last line |
| -------- | ------ | -------------------------------------------------------- | ------------------ |
| 360–630  | 28     | "I build products end / to end, secure / at every layer" | none               |
| 640–2560 | 193    | "I build products / end to end, / secure at every layer" | none               |

| Width     | Font size   | Note                                           |
| --------- | ----------- | ---------------------------------------------- |
| 420–630   | 41.6px      | capped                                         |
| 1020      | 73.4px      | single column                                  |
| 1030–1270 | 37.1–45.7px | `lg:max-xl` 3.6vw. Smaller than the phone size |
| 1290      | 51.6px      | 13% step up at xl                              |
| 1440+     | 57.6px      | capped                                         |

### Wisp rest on the headline (`r22line`, gap = body left − "layer" right)

| Viewport                           | Gap (px)                   | Ends headline?                                 |
| ---------------------------------- | -------------------------- | ---------------------------------------------- |
| 360–410 (6 widths)                 | 23–34                      | yes, 6/6                                       |
| 420–520 (11 widths)                | 12–35                      | yes, 11/11. **470: 14, 480: 35** (R21: no, no) |
| 530–630 (11 widths)                | 13–35                      | yes, 11/11                                     |
| 640 / 650 / 700 / 768 / 850 / 1000 | 35 / 8 / 33 / 37 / 32 / 34 | yes                                            |
| 1024x768 / 1050 / 1080             | 33 / 10 / 34               | yes. Tabs 63 / 72 / 75px away                  |
| 1110 / 1150 / 1200 / 1240 / 1270   | 12 / 12 / 16 / 20 / 21     | yes. Tabs 362–433px away                       |
| 1280 / 1366 / 1440 / 1536          | 18 / 33 / 21 / 19          | yes                                            |
| 1920 / 2560                        | 9 / 38                     | yes                                            |
| Total                              |                            | **48/48** (R21: 15/17)                         |

The body's vertical centre sits inside the line box of "layer" in every sample. The tightest gaps (8–12px, at 650, 1050, 1110, 1150 and 1920) are measured from the glow-inclusive diff box. They are clear of the glyphs in the stills. These are single samples, so drift over time was not re-measured. R21 had about 67px at one 1440 sample.

### Kuno anatomy rows (`r22anat`)

Interface React · API Webhooks · Data PostgreSQL · Security SSO / OIDC · Infrastructure AWS · Release Playwright · rollback. The rows are identical at 360 and 1440. "Built with" remains only in the active-layer caption and in the page's "Built with" h3, where it reads correctly.

## Regressions and bugs

- **Minor, new: laptop headline size.** At 1024–1279 the 3.6vw rule makes the headline 36.9–45.7px. At 1024 it is smaller than on a 420px phone (41.6px) and well below the previous 44px floor. At 1280→1290 it steps 45.7→51.6px. This solves Wisp's clearance from the tabs, but it gives up some hierarchy at the most common small-laptop width.
- Still open from R21: depth tiles 2/2, Kuno surfaces 3/7, "Layers ·" at 0px, the /story rag rest, the CountUp key is the display string, the trace log is hidden at laptop widths, and the Kuno 16-loop hero / 20-loop /work poster.

## What each item below 10 needs (ranked)

1. **Wisp on phone surfaces (6/25) and body-on-text rests (3/25).** Refuse `line`/`edge` spots inside depth tiles and Kuno `section.grid` when a gutter spot exists. Give "Layers ·" and the /story rag the 8px clearance. Gate: 2 or fewer on surfaces, and 0 body-on-glyph rests.
2. **/work/kuno hero (16 loops from one host) and the 20-loop /work poster.** Give each tile its own play state, and trim the poster to 16 loops or fewer.
3. **Hero trace log at laptop widths** (1280/1366/1536). A compact two-row log fits.
4. **Laptop headline size.** Keep the tab clearance without dropping below the phone size. One option is `clamp(2.75rem, 3.6vw, 3.6rem)` with the tabs nudged down a row at 1024–1099, where they are 63px away. Another is to keep 3.6vw only where the tabs actually share the line's band (1024–1099). Either way, the xl step should be 5% or less. Gate: the 48-width Wisp sweep stays 48/48.
5. **CountUp, last mile, and docs.** Prime off-screen counters to 0 on mount, or observe with a positive bottom rootMargin. Key session memory by route + label, not by value. Add the numeric reduced-motion idle gate and the 10px headline sweep (360–2560, no one-word last line, Wisp ends the line) to `validation.md`. Add a 150–200ms fade for engaged expression swaps under reduced motion, and re-measure the headline's breathing drift (about 67px at one 1440 sample in R21).
