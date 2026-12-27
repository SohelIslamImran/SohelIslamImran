# Motion, interaction and accessibility review (round 13)

## Overall: 9.5/10 (round 12: 9.3, round 11: 9.2, round 10: 9.2, round 9: 9.0, round 8: 8.9, round 7: 8.7, round 6: 8.5, round 5: 8.0, round 4: 7.8, round 3: 7.4, round 2: 6.8, round 1: 6.0)

This round fixed the two oldest structural items. The server HTML for /work now has `data-paused` on all 11 SVG posters (12 hits in all; R12 had 0). At 6x CPU, phone /work peaks at **16** infinite loops before hydration and after it. R12 peaked at 105, and the gate was 16. Under reduced motion, Wisp's two-frame diff fell from a peak of 29.5% to **0.4% at most across 30 pairs** (15 s). The 3% gate is met by a wide margin. `validation.md` now states the check. The phone headline is three lines at every width from 320 to 480 ("I build products / end to end, secure / at every layer."). It scales from 32px at 320 to 41.6px at 430. Two claims are only partly true. First, "one poster at a time" holds at 360x640, but at 390x844 two posters fit in view, so **2 are live in 13 of 28 scroll samples**, with a peak of 33 running infinite loops. Second, /work/kuno still has 16 loops in view on phone, because the hero poster is one host. The phone Wisp-on-card numbers were not re-measured: no perch code changed, and the probe timed out. Remaining: Wisp on phone cards, per-tile play state, hero edge sizes, the log at laptop sizes, and some small polish items.

## Ratings

| Item                                                                                         | R1  | R12 | R13     | Note                                                                                                                                                                                                                |
| -------------------------------------------------------------------------------------------- | --- | --- | ------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Nav dock (desktop)                                                                           | 8   | 8   | 8       | Unchanged                                                                                                                                                                                                           |
| Nav dock (phone)                                                                             | 7   | 8   | 8       | Unchanged                                                                                                                                                                                                           |
| Hero headline                                                                                | 7   | 8   | **9**   | **3 lines at 320, 340, 360, 375, 390, 414, 430 and 480**, all with the same breaks. Font 32 to 41.6px. 768: 2 lines. Wisp sits on the stop at 320 (`r13phone320.png`)                                               |
| Hero CTAs                                                                                    | 7   | 10  | 10      | 44px tall at every phone width. Accent focus                                                                                                                                                                        |
| Hero StackTrace                                                                              | 6   | 9.5 | 9.5     | Not touched. 1366x768 +5, 1024x768 +134 (R12)                                                                                                                                                                       |
| Hero trace log                                                                               | 5   | 6.5 | 6.5     | Not touched. Hidden at 1280, 1366 and 1536                                                                                                                                                                          |
| Wisp in gutter / perches                                                                     | 6   | 8   | 8       | Not re-measured (no perch code changed, and the probe timed out). R12: 14 of 50 phone samples on real cards                                                                                                         |
| Wisp, reduced motion                                                                         | 5   | 7.5 | **9.5** | Idle: 30 pairs 500ms apart, **0.1-0.4%** (max channel delta 34). With a pointer or a press, expressions still snap: single-frame changes of 29.6, 35.2, 40.6 and 23.6%                                              |
| Bento                                                                                        | 5   | 9   | 9       | Unchanged                                                                                                                                                                                                           |
| CountUp / RollingNumber                                                                      | 4   | 7.5 | 7.5     | Unchanged                                                                                                                                                                                                           |
| Project cards                                                                                | 5   | 8.5 | 8.5     | Unchanged                                                                                                                                                                                                           |
| Project illustrations                                                                        | 5   | 7   | **8.5** | SSR paused. The 60% share gate works: no sample had a poster at 90% or more in view and paused. Phone 390: up to 2 live posters (33 loops). Desk: up to 4 live hosts. /work/kuno phone: 16 loops in view, unchanged |
| Career timeline                                                                              | 7   | 8   | 8       | Unchanged                                                                                                                                                                                                           |
| Supports (How I work)                                                                        | 6   | 7.5 | 7.5     | No grab cue                                                                                                                                                                                                         |
| Contact                                                                                      | 7   | 8.5 | 8.5     | Unchanged                                                                                                                                                                                                           |
| /work/kuno                                                                                   | 6   | 8   | 8       | 16 infinite loops in view on phone, 12 on desk, from one poster host                                                                                                                                                |
| /story                                                                                       | 7   | 8.5 | 8.5     | Unchanged                                                                                                                                                                                                           |
| /resume                                                                                      | 7   | 9   | 9       | Filter input still **40px** on phone                                                                                                                                                                                |
| /links                                                                                       | 7   | 9   | 9       | Unchanged                                                                                                                                                                                                           |
| Timing system                                                                                | –   | 9.5 | 9.5     | Unchanged                                                                                                                                                                                                           |
| Docs vs code                                                                                 | –   | 10  | 10      | `architecture.md` and `validation.md` were updated with the change. The validation line is qualitative ("differ only by a blink"). It would be stronger with a number                                               |
| Unchanged: map, testimonial, footer, /work index 7.5, field notes, 404, palette, route 7.5-8 |     |     |         |                                                                                                                                                                                                                     |

## Measurements vs round 12

Scripts are in `/tmp/critic-motion/` and raw outputs are in `o13*.txt`. The machine's load average was about 0.4-1.2, much quieter than R12's 16.

- Reused: `r11slow` (as `r13slow`), `r7anim`, `r9wdiff` (as `r13wdiff`, with 30 pairs), `r12hl2` (as `r13hl2`, at 9 widths) and `r11focus`.
- New:
  - `r13scroll.mjs`: scrolls in steps of 0.35 of the viewport and records the live posters, running infinite animations and each poster's visible share.
  - `r13engaged.mjs`: reduced motion with the pointer circling 60px from Wisp, then a press.
- `r8perch_body` (phone) timed out at 200s and printed nothing. It was not re-run.

### SSR and offscreen pause (`r13slow`, phone 390x844, CPU slowed 6x)

| Page      | ~1.6-1.8s             | ~4s         | ~7s     | ~10s    |
| --------- | --------------------- | ----------- | ------- | ------- |
| /         | 7 infinite / 3 paused | 4 / 4       | 2 / 15  | 2 / 15  |
| /work     | **0 / 14**            | **16 / 13** | 16 / 13 | 16 / 13 |
| /work R12 | 26 / 0                | 105 / 0     | 98 / 3  | 98 / 3  |

`curl -L /work`: 12 `data-paused` attributes and 11 `data-poster` hosts. Gate (16 or fewer at every sample): **met**.

### Posters while scrolling (`r13scroll`)

| Viewport / page    | Samples | Max live posters               | Max running infinite | Samples with 2+ live |
| ------------------ | ------- | ------------------------------ | -------------------- | -------------------- |
| 390x844 /work      | 28      | **2**                          | **33**               | 13                   |
| 360x640 /work      | 37      | 2                              | 27                   | 2                    |
| 390x844 /          | 43      | 2                              | 21                   | 3                    |
| 390x844 /work/kuno | 18      | 1                              | 16                   | 0                    |
| 1440x900 /work     | 21      | 4 (2 per row, appear in pairs) | 28                   | most                 |
| 1440x900 /         | 33      | 3                              | 25                   | 4                    |

No sample had a poster at 90% or more in view and still paused, so nothing looks frozen while it is being looked at. At the top of desk /work, no poster is live and there are 0 infinite loops. The first poster starts at 71%.

### Running animations at 2.5s (`r7anim`)

|                  | R12 (infinite / in view) | R13                                      |
| ---------------- | ------------------------ | ---------------------------------------- |
| desk /           | 2 / 2                    | 2 / 2                                    |
| desk /work       | 17 / 16 / 12             | **0 / 0**                                |
| desk /work/kuno  | 16 / 12                  | 16 / 12                                  |
| phone /work      | 16 / 12                  | 16 / 12 (first poster live, as intended) |
| phone /work/kuno | 16 / 16                  | 16 / 16                                  |
| /story both      | 0                        | 0                                        |

### Headline (`r13hl2`)

| Width   | 320 | 340  | 360  | 375  | 390  | 414  | 430  | 480  | 768  |
| ------- | --- | ---- | ---- | ---- | ---- | ---- | ---- | ---- | ---- |
| Font px | 32  | 33.7 | 35.6 | 37.1 | 38.6 | 41.0 | 41.6 | 41.6 | 55.3 |
| Lines   | 3   | 3    | 3    | 3    | 3    | 3    | 3    | 3    | 2    |

### Wisp under `reduce`

| Run                                                              | Pixels changed between frames 500ms apart                                 |
| ---------------------------------------------------------------- | ------------------------------------------------------------------------- |
| R13 idle (30 pairs)                                              | 0.1-**0.4%**, mean about 0.2%                                             |
| R12 (15 pairs)                                                   | peaks 22.6 and 29.5%                                                      |
| R13 no preference                                                | 4.7-46.7% (lively, as expected)                                           |
| R13 engaged (pointer within 60px, then press, about 250ms apart) | baseline 1.2-2.9%, swaps of **29.6, 35.2, 40.6, 23.6%** in one frame each |

Code: `#feel` returns early when reduced and not `#engaged` (press, voice not closed, or pointer within 3s). In `creature.ts`, colour phase easing is `0.3/s` when `calm`, and `calm` is `#reduced`. No-preference behaviour is unchanged.

### Focus (`r11focus`)

14 of 14 stops are accent `rgb(165,191,244)`. "Résumé →" transitions only `color`. The /resume filter input is **40px** on phone.

## Regressions and bugs

- None found that are new.
- "One poster at a time" is not literally true at 390x844. Two posters that are both 100% visible fit in one viewport (13 of 28 samples), for a peak of 33 loops. That is still a third of R12's 105. Picking the poster nearest the centre would make the claim hold.
- Under reduced motion, an engaged expression change is a one-frame swap of 30-40% of Wisp's pixels. That is input-driven and allowed, but a 150-200ms crossfade would be gentler and in keeping with the colour easing.
- The new `validation.md` line has no number. "Under 1% of pixels change between two frames 500 ms apart" would make it a gate a script can check.

## What each item below 10 needs (ranked)

1. **Wisp on phone cards (R12: 14 of 50).** This is untouched for several rounds and is now the biggest visible item. Score the whole footprint against `onCard`, prefer line-end perches before edge peeks, and keep Wisp off text it touches at 0px ("In 2020…", the /work/kuno lede, "Layers ·"). Target: 5 or fewer of 50.
2. **Per-tile play state on /work/kuno, and one live poster.** The phone /work/kuno hero still runs 16 loops in view from one host (12 on desk). Observe each anatomy tile, or cap the hero to its two or three signature loops. On /work, let only the poster with the greatest visible share (or the one nearest the centre) play, so 390x844 stays at one. Gate: 16 or fewer running infinite loops at every scroll sample.
3. **Hero at the edges.** 1366x768 is 5px over the fold and 1024x768 is 134px over. The trace log is `display: none` at 1280, 1366 and 1536, the most common laptop sizes. A compact two-row log would bring it back.
4. **Reduced-motion expression crossfade.** Fade engaged expression swaps over about 150-200ms instead of one frame. Put a numeric threshold in `validation.md`.
5. **/resume filter input at 44px on phone.** It is still 40px, a one-line fix.

Smaller items:

- Supports pillars: a `cursor: grab` / `grabbing` cue.
- CountUp: show the final value on a return visit.
- Contact: show the hint once.
