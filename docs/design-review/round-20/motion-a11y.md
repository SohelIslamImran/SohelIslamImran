# Motion, interaction and accessibility review (round 20)

## Overall: 9.8/10 (round 19: 9.8, round 18: 9.8, round 17: 9.7, round 16: 9.7, round 15: 9.6, round 14: 9.6, round 13: 9.5, round 12: 9.3, round 11: 9.2, round 10: 9.2, round 9: 9.0, round 8: 8.9, round 7: 8.7, round 6: 8.5, round 5: 8.0, round 4: 7.8, round 3: 7.4, round 2: 6.8, round 1: 6.0)

All three claims hold when measured. This round closed two small edges from my R19 list (item 5) and one docs item (item 4, first half). It did not touch the items that hold the score below 10: phone surface rests, loop counts on /work and /work/kuno, and the hidden trace log at laptop widths. Wisp's code did not change (`git show 18d4cf3` touches only `CountUp.tsx`, `ContactSection.tsx` and `architecture.md`), so the score stays at 9.8.

**CountUp counts once per session.** On the home bento at 1440 and 390, the first view gives 8 distinct frames, then two `count-up:<value>` keys appear in sessionStorage. A reload in the same session gives 1 frame with the final value. A fresh context counts again (6–9 frames). Reduced motion and counters visible on mount return before the key is written, so they never burn a key. Two remaining flaws. (a) The key is the value string, not the counter's identity. `302` and `79,185` appear on both the home bento and /work/expo-in-app-updates, so whichever page is seen first spends the count for the other. These are the same stats, so this is fine today, but two different stats that share a string would collide. (b) Pre-existing: with the `-8%` bottom rootMargin, a counter in the bottom 72px of the viewport shows its final value (`79,185` at 30px in). When it crosses the line it snaps to 0 (`39,572` at the first 50ms sample) and counts up again. So the visitor sees final, then a reset, then the count.

**The copy hint teaches once.** At 1440 (mouse), 390 (touch) and 1440 with reduced motion, the sequence was: hint at rest/hover/focus → Enter or tap → "Email address copied." → after 2.9s the live region is empty, and hover and keyboard focus no longer bring the hint back. A second copy still announces. The clipboard holds the address. The `<p>` stays at 20px in every state, so nothing shifts. The hint returns on reload, because `taught` is component state, not stored. That is acceptable, but it is inconsistent with CountUp's per-session memory.

**The peek doc is now true for what I sampled.** On phone, the project card at 2100 and the Kuno card at 2100 are right-edge peeks over the card's border, with the face clear of words (`r20cropmont.png`). The depth-tile rests at 4900 and 5600 are not peeks. They are heading-end perches inside the tile, after "…in Paris." and "…one API.". The doc's next sentence ("even inside a card") covers them, and they read as the heading's full stop. `validation.md` still has no numeric reduced-motion idle gate.

## Ratings

| Item                                                                                         | R1  | R19 | R20      | Note                                                                                                          |
| -------------------------------------------------------------------------------------------- | --- | --- | -------- | ------------------------------------------------------------------------------------------------------------- |
| Nav dock (desktop)                                                                           | 8   | 8   | 8        | Unchanged                                                                                                     |
| Nav dock (phone)                                                                             | 7   | 8   | 8        | Unchanged                                                                                                     |
| Hero headline                                                                                | 7   | 9.5 | 9.5      | No code change. Centre 43–60px past "layer" at settled samples                                                |
| Hero CTAs                                                                                    | 7   | 10  | 10       | Unchanged                                                                                                     |
| Hero StackTrace                                                                              | 6   | 10  | 10       | Unchanged                                                                                                     |
| Hero trace log                                                                               | 5   | 6.5 | 6.5      | Still hidden at 1280, 1366 and 1536                                                                           |
| Wisp in gutter / perches                                                                     | 6   | 8.5 | 8.5      | No code change. Phone: 6/25 on a surface (R19: 5), 2/25 at 0px (R19: 4), both within sampling noise           |
| Wisp, reduced motion                                                                         | 5   | 9.5 | 9.5      | No code change                                                                                                |
| Bento                                                                                        | 5   | 9   | 9        | Unchanged                                                                                                     |
| CountUp / RollingNumber                                                                      | 4   | 7.5 | **8.5**  | Once per session, verified. Still has the final→0 snap in the bottom 8% band, and the key is the value string |
| Project cards                                                                                | 5   | 8.5 | 8.5      | Unchanged                                                                                                     |
| Project illustrations                                                                        | 5   | 9.5 | 9.5      | No code change                                                                                                |
| Career timeline                                                                              | 7   | 8   | 8        | Unchanged                                                                                                     |
| Supports (How I work)                                                                        | 6   | 9.5 | 9.5      | Unchanged                                                                                                     |
| Contact                                                                                      | 7   | 8.5 | **9**    | Hint gone after a successful copy, at all three configs. No layout shift. Comes back on reload                |
| /work/kuno                                                                                   | 6   | 8   | 8        | Unchanged (16 loops from one host)                                                                            |
| /story                                                                                       | 7   | 8.5 | 8.5      | Unchanged                                                                                                     |
| /resume                                                                                      | 7   | 9.5 | 9.5      | Unchanged                                                                                                     |
| /links                                                                                       | 7   | 9   | 9        | Unchanged                                                                                                     |
| Timing system                                                                                | –   | 10  | 10       | Unchanged                                                                                                     |
| Docs vs code                                                                                 | –   | 9.5 | **9.75** | Peek sentence now matches the crops. Still missing: the numeric reduced-motion idle gate in `validation.md`   |
| Unchanged: map, testimonial, footer, /work index 7.5, field notes, 404, palette, route 7.5-8 |     |     |          |                                                                                                               |

## Measurements vs round 19

Scripts are in `/tmp/critic-motion/` and raw outputs are in `o20*.txt`.

- `r17perch` (390) and `r18line` were rerun unchanged. They ran at the same time, so the t=4s headline samples caught Wisp mid-arrival and are left out.
- New: `r20count.mjs` (CountUp session behaviour), `r20snap.mjs` (bottom-band snap), `r20copy.mjs` (copy hint) and `r20crop.mjs` (phone surface crops, `r20cropmont.png`).

### CountUp (`r20count`, `r20snap`)

| Case                         | 1440                                                                   | 390                      |
| ---------------------------- | ---------------------------------------------------------------------- | ------------------------ |
| Home, first view in session  | 8 distinct frames, counts                                              | 8 frames, counts         |
| Home, reload in same session | **1 frame, final value**                                               | **1 frame, final value** |
| Home, new session            | 6 frames, counts                                                       | 9 frames, counts         |
| Shared values                | `302`, `79,185` on home and /work/expo-in-app-updates (one key each)   | same                     |
| Bottom 30px of viewport      | shows `79,185`, then 0 → counts over ~1.2s after crossing the -8% line | –                        |

Counters by page: home `79,185 | 302`, expo-in-app-updates `302 | 79,185`, ghosttime `87`. The other 9 projects (kuno included) have no CountUp.

### Copy hint (`r20copy`)

| Step                   | 1440 mouse              | 390 touch       | 1440 reduced    |
| ---------------------- | ----------------------- | --------------- | --------------- |
| Rest                   | hint, opacity 0         | hint, opacity 1 | hint, opacity 0 |
| Hover / keyboard focus | opacity 1               | opacity 1       | opacity 1       |
| Copy +0.3s             | "Email address copied." | same            | same            |
| Copy +2.9s             | **empty**               | **empty**       | **empty**       |
| Hover / focus again    | empty                   | empty           | empty           |
| Second copy            | "Email address copied." | same            | same            |
| Live region height     | 20px throughout         | 20px            | 20px            |
| After reload           | hint back               | hint back       | hint back       |

### Headline rest (`r18line`, centre gap from the "r" of "layer", t=7s / 10s)

| Viewport | R20    | R19        |
| -------- | ------ | ---------- |
| 1024x768 | 48, 49 | 43, 60, 45 |
| 1280x800 | 43, 57 | 45, 59, 44 |
| 1366x768 | 60, 44 | 49, 48, 50 |
| 1440x900 | 60, 46 | 40, 63, 52 |

### Wisp rests at 390x844 (`r17perch`)

| Page       | Samples | On a surface                                              | 0px from text                                                                     |
| ---------- | ------- | --------------------------------------------------------- | --------------------------------------------------------------------------------- |
| /          | 18      | 4 (project card 2100 and 2800, depth tiles 4900 and 5600) | 1 ("Layers ·" at 7000)                                                            |
| /work/kuno | 7       | 2 (`section.grid` at 1400 and 2100)                       | 1 ("Built onboarding…" at 2100, right-edge peek, face clear of words in the crop) |
| Total      | 25      | **6** (R19: 5)                                            | **2** (R19: 4)                                                                    |

"Kuno" at y=0 is now 23px clear (R19: 0px, glow only). "Where things stand." is 9px. The code did not change, so both counts are sampling variance. The depth tiles still take every sample at 4900 and 5600, at 8px and 2px from text.

## Regressions and bugs

- No regressions found.
- Minor (new code): the CountUp key is the display string, so the count is shared across any counters with the same text. This is harmless today because the shared values are the same stats.
- Minor (pre-existing, now more visible because the final value is the norm): a counter that enters through the bottom 8% of the viewport shows its final value, then resets to 0 and counts.
- Still open: "Layers ·" at 0px. Depth tiles 2/2. Kuno `section.grid` 2/2.

## What each item below 10 needs (ranked)

1. **Wisp on phone surfaces (6 of 25) and the "Layers ·" contact.** Refuse a `line` perch whose footprint lands inside a `[data-perch]`/`section.grid`/depth-tile surface when a gutter spot exists (home 4900 and 5600, Kuno 1400). Give "Layers ·" the clearance that now works for "Kuno". Gate: 2 or fewer of 25 on surfaces, and 0 body-on-text rests.
2. **/work/kuno hero (16 loops from one host) and the 20-loop /work poster.** Give each anatomy tile its own play state, and trim the poster to 16 loops or fewer.
3. **Hero trace log at laptop widths.** It is hidden at 1280, 1366 and 1536. A compact two-row log fits at 1366x768.
4. **CountUp entry.** Set the start value to 0 before the counter becomes visible (observe with a positive bottom rootMargin, or prime off-screen counters to 0 on mount when they will count), so nothing flashes final→0. Key the session memory by a stable id (route + metric label), not the display string.
5. **Small edges.** Write the numeric reduced-motion idle gate in `validation.md`. Fade Wisp's engaged expression swaps over 150–200ms under reduced motion. Tighten the headline rest's breathing drift (one sample in two still lands about 60px out at 1366/1440). Optionally store the copy hint's `taught` in sessionStorage so it matches CountUp.
