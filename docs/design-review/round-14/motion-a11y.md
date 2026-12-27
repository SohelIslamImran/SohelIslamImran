# Motion, interaction and accessibility review (round 14)

## Overall: 9.6/10 (round 13: 9.5, round 12: 9.3, round 11: 9.2, round 10: 9.2, round 9: 9.0, round 8: 8.9, round 7: 8.7, round 6: 8.5, round 5: 8.0, round 4: 7.8, round 3: 7.4, round 2: 6.8, round 1: 6.0)

All three claims hold. The shared `useSoloPlayer` (`src/components/motion/hooks.ts`) keeps **at most 1 live poster at every one of 278 scroll samples**, across 3 viewports (390x844, 360x640, 1440x900) and 3 pages. In R13, phone /work had up to 2 live posters and desk /work up to 4. Peak running infinite loops fell from 33 to **20** on phone /work and from 28 to **20** on desk /work. The server HTML is still paused (12 `data-paused` on /work, 7 on /). Fully visible posters that lose the "nearest the middle" vote now sit paused (8 such samples on phone /work, 10 on desk /work). That follows the rule and reads as a calm choice, not a freeze, because the live one is always the more central. The résumé year slider is **44px** tall at 390 with touch (R13 40px). The line-end perch now clamps to `stageBounds().right - 1.7r`: on the phone home headline Wisp's body ends 9px from the edge. Docs moved with the code (`architecture.md`). What remains is older work: Wisp still lands on phone cards and touches text, /work/kuno's hero still runs 16 loops from one host, one /work poster alone runs 20 loops, the laptop hero edges, and the reduced-motion expression snap.

## Ratings

| Item                                                                                         | R1  | R13 | R14     | Note                                                                                                                                                                                                                         |
| -------------------------------------------------------------------------------------------- | --- | --- | ------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Nav dock (desktop)                                                                           | 8   | 8   | 8       | Unchanged                                                                                                                                                                                                                    |
| Nav dock (phone)                                                                             | 7   | 8   | 8       | Unchanged                                                                                                                                                                                                                    |
| Hero headline                                                                                | 7   | 9   | 9       | Unchanged. Wisp's body is 9px from the right edge at 390, 28px from "products"                                                                                                                                               |
| Hero CTAs                                                                                    | 7   | 10  | 10      | Unchanged                                                                                                                                                                                                                    |
| Hero StackTrace                                                                              | 6   | 9.5 | 9.5     | Not touched                                                                                                                                                                                                                  |
| Hero trace log                                                                               | 5   | 6.5 | 6.5     | Not touched. Still hidden at 1280, 1366 and 1536                                                                                                                                                                             |
| Wisp in gutter / perches                                                                     | 6   | 8   | 8       | Re-measured at 390 (25 samples): **6 on a surface** (24%; R12 28%) and **4 at 0px from text** ("Layers ·", "I wrote my first code on", the /work/kuno lede, "Built onboarding…"). Two rests have only 1px to the screen edge |
| Wisp, reduced motion                                                                         | 5   | 9.5 | 9.5     | No code change. Engaged expression swaps still happen in a single frame                                                                                                                                                      |
| Bento                                                                                        | 5   | 9   | 9       | Unchanged                                                                                                                                                                                                                    |
| CountUp / RollingNumber                                                                      | 4   | 7.5 | 7.5     | Unchanged                                                                                                                                                                                                                    |
| Project cards                                                                                | 5   | 8.5 | 8.5     | Unchanged                                                                                                                                                                                                                    |
| Project illustrations                                                                        | 5   | 8.5 | **9.5** | **1 live poster at most in all 278 samples**, every page and width. SSR paused. Peak loops 20 (R13: 33). One poster alone runs 20, which is over the 16 gate                                                                 |
| Career timeline                                                                              | 7   | 8   | 8       | Unchanged                                                                                                                                                                                                                    |
| Supports (How I work)                                                                        | 6   | 7.5 | 7.5     | Still no grab cue                                                                                                                                                                                                            |
| Contact                                                                                      | 7   | 8.5 | 8.5     | Unchanged                                                                                                                                                                                                                    |
| /work/kuno                                                                                   | 6   | 8   | 8       | 16 loops in view, from one hero host, at every width                                                                                                                                                                         |
| /story                                                                                       | 7   | 8.5 | 8.5     | Unchanged                                                                                                                                                                                                                    |
| /resume                                                                                      | 7   | 9   | **9.5** | Year slider is **44px** on touch (`pointer: coarse`), 304px wide, with `aria-valuetext`                                                                                                                                      |
| /links                                                                                       | 7   | 9   | 9       | Unchanged                                                                                                                                                                                                                    |
| Timing system                                                                                | –   | 9.5 | 9.5     | Unchanged                                                                                                                                                                                                                    |
| Docs vs code                                                                                 | –   | 10  | 10      | `architecture.md` describes the 1.85 to 1.25 radius change. The reduced-motion line in `validation.md` still has no number                                                                                                   |
| Unchanged: map, testimonial, footer, /work index 7.5, field notes, 404, palette, route 7.5-8 |     |     |         |                                                                                                                                                                                                                              |

## Measurements vs round 13

Scripts are in `/tmp/critic-motion/` and raw outputs are in `o14*.txt`. Load average was about 0.4-1.0.

- Reused: `r13scroll` (as `r14scroll`, now with 360x640 added for all 3 pages), `r13slow` (as `r14slow`) and `r11focus`.
- New:
  - `r14perch.mjs`: a lighter `r8perch_body`, with a 2.5s wait and a distance-to-right-edge column.
  - `r14gap.mjs`: checks the vote at desk /work's in-between scroll positions, and the size of the résumé slider.

### Posters while scrolling (`r14scroll`)

| Viewport / page     | Samples | Max live (R13) | Max running infinite (R13) | Fully visible but paused |
| ------------------- | ------- | -------------- | -------------------------- | ------------------------ |
| 390x844 /work       | 28      | **1** (2)      | **20** (33)                | 8                        |
| 390x844 /           | 43      | 1 (2)          | 19 (21)                    | 1                        |
| 390x844 /work/kuno  | 18      | 1 (1)          | 16 (16)                    | 0                        |
| 1440x900 /work      | 21      | **1** (4)      | **20** (28)                | 10                       |
| 1440x900 /          | 33      | 1 (3)          | 16 (25)                    | 3                        |
| 1440x900 /work/kuno | 16      | 1              | 16                         | 0                        |
| 360x640 /work       | 37      | 1 (2)          | 20 (27)                    | 0                        |
| 360x640 /           | 58      | 1              | 16                         | 0                        |
| 360x640 /work/kuno  | 24      | 1              | 16                         | 0                        |

- At desk /work y=1575, one sample showed 0 live while two posters were 63% in view. In `r14gap`, at 1500, 1575 and 1650, the vote always made exactly one live, at shares of 0.632, 0.629 and 0.838. That sample was caught mid-settle, not a bug.
- On desk, two posters share a row and the left one wins.
- Past the last poster (phone /work y≥6499), 0 posters are live and 6-7 non-poster loops run.

### SSR and hydration (`r14slow`, phone 390x844, CPU slowed 6x)

| Page      | ~1.5s            | ~4.3s   | ~7s     | ~10s    |
| --------- | ---------------- | ------- | ------- | ------- |
| /         | 7 inf / 3 paused | 0 / 17  | 2 / 15  | 2 / 15  |
| /work     | 7 / 11           | 16 / 13 | 16 / 13 | 16 / 13 |
| /work R13 | 0 / 14           | 16 / 13 | 16 / 13 | 16 / 13 |

`curl -L /work`: 12 `data-paused`. `curl -L /`: 7. The 7 loops at 1.5s on /work come from earlier hydration with the first poster in view (73%) starting, as intended.

### Wisp rests at 390x844 (`r14perch`)

| Page       | Samples | On a surface                       | 0px from text                              | ≤1px from right edge      |
| ---------- | ------- | ---------------------------------- | ------------------------------------------ | ------------------------- |
| /          | 18      | 4 (2 project cards, 2 depth tiles) | 2 ("Layers ·", "I wrote my first code on") | 2 (both on project cards) |
| /work/kuno | 7       | 2 (surface card, section grid)     | 2 (lede, "Built onboarding…")              | 1                         |
| Total      | 25      | **6 (24%)**; R12 14 of 50 (28%)    | 4                                          | 3                         |

The headline rest is `300,109 81x41`, 9px from the edge and 28px from "products". The line-end clamp works where it applies. The rests that go wrong are the `[data-perch]` top-edge spots, not the headings.

### Focus and targets (`r11focus`)

Accent focus on every stop is unchanged. The /resume slider (`input[type=range]`) is 44px tall.

## Regressions and bugs

- No new regressions.
- One /work poster alone runs 20 infinite loops (phone y≈3249, desk y≈2520-2835). With one live poster, this is now the single peak over the 16 gate.
- Wisp's body sits within 1px of the screen edge in 3 of 25 phone rests, all on top-edge card perches. Line perches got a clamp this round; card perches did not.

## What each item below 10 needs (ranked)

1. **Wisp on phone cards and text (6 of 25 on surfaces, 4 at 0px).** This is the oldest open item. Score the whole body footprint against `onCard`, prefer the line ends that now clamp, keep a gap of at least 8px from text, and apply the same `stageBounds().right - 1.7r` clamp to the `[data-perch]` spots. Target: 2 or fewer of 25 on surfaces, 0 at 0px.
2. **/work/kuno hero: per-tile play state (16 loops from one host).** Register each anatomy tile with `useSoloPlayer`, or a nested solo, so that only the centred tile loops. Also trim the 20-loop poster on /work to 16 or fewer. Gate: 16 or fewer at every scroll sample.
3. **Hero at laptop edges.** 1366x768 is 5px over the fold and 1024x768 is 134px over. The trace log is hidden at 1280, 1366 and 1536. A compact two-row log would bring it back.
4. **Reduced-motion expression crossfade and a numeric gate.** Engaged swaps still change 24-41% of Wisp's pixels in one frame. Fade them over 150-200ms. Write "under 1% of pixels between two frames 500ms apart while idle" in `validation.md`.
5. **Small polish:** a `cursor: grab` / `grabbing` cue on the Supports pillars, the final value for CountUp on a return visit, and a contact hint shown only once.
