# Motion, interaction and accessibility review (round 12)

## Overall: 9.3/10 (round 11: 9.2, round 10: 9.2, round 9: 9.0, round 8: 8.9, round 7: 8.7, round 6: 8.5, round 5: 8.0, round 4: 7.8, round 3: 7.4, round 2: 6.8, round 1: 6.0)

All three claims hold. The phone headline is three lines again at 390 and 414 ("I build products / end to end, secure / at every layer."). At 360 it is still four lines, with "secure" on a line of its own, because `.hero-lead`/`.hero-accent` are inline below 1024 and balance cannot fit "end to end, secure" at 41.6px in 360px. The trace log now hides at 1536x864, and the card ends 92px above the fold there (R11: 7px below). 1366x768 is still 5px over, and 1024x768 is still 134px over. "Résumé →" now transitions only `color`. All 14 focus stops on desktop home are accent `rgb(165,191,244)` at 16ms. This round did not touch the five ranked items from R11. Phone /work still runs 98-105 infinite loops before hydration at 6x CPU. Phone Wisp still sits on a card in 14 of 50 samples, and /work/kuno still has 12-16 loops in view. The reduced-motion diff peaked higher this run (29.5%, R11 23.9%), though that number moves from run to run. The score moves up a little for the focus ring and the phone headline. The structural items are unchanged.

## Ratings

| Item                                                                                         | R1  | R11 | R12     | Note                                                                                                                                                                                                                                                                                                         |
| -------------------------------------------------------------------------------------------- | --- | --- | ------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Nav dock (desktop)                                                                           | 8   | 8   | 8       | Unchanged                                                                                                                                                                                                                                                                                                    |
| Nav dock (phone)                                                                             | 7   | 8   | 8       | Unchanged                                                                                                                                                                                                                                                                                                    |
| Hero headline                                                                                | 7   | 7.5 | **8**   | Desktop 1024-1920: 3 lines, last line "secure at every layer." 768/1023: 2 lines. Phone 390/414: **3 lines**, ragged but no orphan. Phone 360: **4 lines**, with "secure" alone (`r12phone360.png`). Wisp lands on the stop at 2s at every width tested (390: canvas centre (275,299) vs line end (280,314)) |
| Hero CTAs                                                                                    | 7   | 9.5 | **10**  | "Résumé →" `transition-property: color`. Accent at 16ms. 44px tall on phone                                                                                                                                                                                                                                  |
| Hero StackTrace                                                                              | 6   | 9.5 | 9.5     | 1280x800 −26, 1366x768 **+5** (unchanged), 1440x900 −29, 1536x864 **−92** (R11 +7), 1920 −173, 1024x768 +134                                                                                                                                                                                                 |
| Hero trace log                                                                               | 5   | 6.5 | 6.5     | Now hidden at 1280, 1366 **and 1536x864**. The fold fits, but more common laptop sizes lose the log. Shown at 1440x900, 1920x1080 and on phone                                                                                                                                                               |
| Wisp in gutter / perches                                                                     | 6   | 8   | 8       | Phone: 22 of 58 on a surface, 8 of them the résumé sheet, so **14 of 50 real cards** (R11 14 of 51). 6 are on /work (4 project cards, 2 section headers). Desktop: 1 of 47 (on "Visit site" at y=1400), but two retakes there showed it in the gutter, so that sample was likely mid-flight                  |
| Wisp, reduced motion                                                                         | 5   | 8   | **7.5** | 15 pairs 500ms apart: peaks **22.6%** and **29.5%** (R11 23.8, 23.9), with 14.0% after the first. Same halo/expression swap                                                                                                                                                                                  |
| Bento                                                                                        | 5   | 9   | 9       | Unchanged                                                                                                                                                                                                                                                                                                    |
| CountUp / RollingNumber                                                                      | 4   | 7.5 | 7.5     | Unchanged                                                                                                                                                                                                                                                                                                    |
| Project cards                                                                                | 5   | 8.5 | 8.5     | Unchanged                                                                                                                                                                                                                                                                                                    |
| Project illustrations                                                                        | 5   | 7   | 7       | Same counts after hydration (see table). SSR still has no `data-paused` (`curl /work`: 0 hits)                                                                                                                                                                                                               |
| Career timeline                                                                              | 7   | 8   | 8       | Unchanged                                                                                                                                                                                                                                                                                                    |
| Supports (How I work)                                                                        | 6   | 7.5 | 7.5     | Unchanged. No grab cue                                                                                                                                                                                                                                                                                       |
| Contact                                                                                      | 7   | 8.5 | 8.5     | Unchanged                                                                                                                                                                                                                                                                                                    |
| /work/kuno                                                                                   | 6   | 8   | 8       | 16 loops in view on phone. Wisp at 0px from the "Built onboarding…" lede again                                                                                                                                                                                                                               |
| /story                                                                                       | 7   | 8.5 | 8.5     | Phone: Wisp at 0px from "In 2020…" again                                                                                                                                                                                                                                                                     |
| /resume                                                                                      | 7   | 9   | 9       | Filter input still 40px on phone                                                                                                                                                                                                                                                                             |
| /links                                                                                       | 7   | 9   | 9       | Unchanged                                                                                                                                                                                                                                                                                                    |
| Timing system                                                                                | –   | 9.5 | 9.5     | Unchanged                                                                                                                                                                                                                                                                                                    |
| Docs vs code                                                                                 | –   | 10  | 10      | Nothing in the change needed a docs update                                                                                                                                                                                                                                                                   |
| Unchanged: map, testimonial, footer, /work index 7.5, field notes, 404, palette, route 7.5-8 |     |     |         |                                                                                                                                                                                                                                                                                                              |

## Measurements vs round 11

Scripts are in `/tmp/critic-motion/` and raw outputs are in `o12*.txt`.

- Reused: `r11hl` (as `r12hl`), `r11stop`, `r11slow`, `r11focus`, `r8perch_body`, `r7anim`, `r9wdiff`.
- New this round:
  - `r12hl2.mjs`: headline lines at 360, 390, 414, 768 and 1023.
  - `r12desk.mjs`: retakes of the one desktop surface hit.

The machine's load average was about 16 during the runs, so the timings in the slow-CPU table run late.

### Hero (`r12hl`, `r12hl2`)

| Viewport            | Font          | Lines                                                                     | Trace bottom − window | Log                    |
| ------------------- | ------------- | ------------------------------------------------------------------------- | --------------------- | ---------------------- |
| 1024x768            | 44px          | 3                                                                         | +134                  | hidden                 |
| 1280x800            | 51.2px        | 3                                                                         | −26                   | hidden                 |
| 1366x768            | 54.6px        | 3                                                                         | **+5**                | hidden                 |
| 1440x900            | 57.6px        | 3                                                                         | −29                   | shown                  |
| 1536x864            | 57.6px        | 3                                                                         | **−92** (R11 +7)      | **hidden** (R11 shown) |
| 1920x1080           | 57.6px        | 3                                                                         | −173                  | shown                  |
| 1023x768 / 768x1024 | 73.7 / 55.3px | 2                                                                         | –                     | –                      |
| 414x896             | 41.6px        | 3                                                                         | –                     | –                      |
| 390x844             | 41.6px        | **3**: "I build products / end to end, secure / at every layer." (R11: 4) | stacked               | –                      |
| 360x780             | 41.6px        | **4**: "I build products / end to end, / secure / at every layer."        | stacked               | –                      |

### Wisp and the full stop (`r11stop`, canvas box vs the last line's end)

| Viewport  | 2s centre vs end                    | Settled (7-14s) centre                     |
| --------- | ----------------------------------- | ------------------------------------------ |
| 1366x768  | (597,437) vs (602,458): on the stop | (697,421)                                  |
| 1440x900  | (661,489) vs (668,511): on the stop | (732,473)                                  |
| 1920x1080 | (901,526) vs (908,548): on the stop | (972,510)                                  |
| 390x844   | (275,299) vs (280,314): on the stop | (346,130): up and right, beside "products" |

### Wisp positions (`r8perch_body`)

|                  | R11 phone | R12 phone    | R11 desk | R12 desk      |
| ---------------- | --------- | ------------ | -------- | ------------- |
| Samples          | 59        | 58           | 48       | 47            |
| On a surface     | 22        | 22           | 0        | 1 (transient) |
| Résumé sheet     | 8         | 8            | 0        | 0             |
| Real cards       | 14 of 51  | **14 of 50** | 0        | 1 of 47       |
| At 0px from text | 5         | 3            | 0        | 1             |

Phone card hits: home 2 project cards, 2 depth tiles and the contact panel. /work: 4 project cards and 2 section headers. /story: 1. /work/kuno: 2. At 0px: home "Layers ·", /story "In 2020…" and the /work/kuno lede.

### Wisp under `reduce` (`r9wdiff`)

| Run           | Pixels changed between frames 500ms apart                                             |
| ------------- | ------------------------------------------------------------------------------------- |
| R12           | 1.1, 0.6, 0.6, 1.5, **22.6**, 14.0, 1.5, 2.0, **29.5**, 5.2, 0.9, 0.4, 0.4, 0.8, 0.9% |
| R11           | 0.5, 0.4, 0.6, 1.7, 23.8, 11.8, 2.5, 1.3, 23.9, 11.2, 1.2, 1.1, 0.9, 0.5, 0.3%        |
| No preference | 7.5-85%                                                                               |

### Offscreen pause before hydration (`r11slow`, phone, CPU slowed 6x, run alone)

| Page  | ~1.9s                 | ~4.1s       | ~8s    | ~10s   |
| ----- | --------------------- | ----------- | ------ | ------ |
| /     | 30 infinite, 0 paused | 32 / 0      | 30 / 1 | 29 / 1 |
| /work | 26 / 0                | **105 / 0** | 98 / 3 | 98 / 3 |

The pattern is the same as R11, only later because the host was loaded. The server HTML still has no `data-paused`.

### Running animations at 2.5s (`r7anim`, normal CPU)

Identical to R11 on all eight page/viewport pairs. Desk /work/kuno 17 / 16 / 12, phone /work 17 / 16 / 12, phone /work/kuno 17 / 16 / 16. Everything else has 0-2 in view.

### Focus (`r11focus`)

14 of 14 stops are accent at 16ms and at 400ms. "Résumé →": `transition-property: color`. The /resume filter input on phone is 40px.

## Regressions and bugs

- **360px phone headline is four lines**, with "secure" alone. This is not new: R11 measured only 390. Now that the block split applies only from 1024, the cheapest fix is a slightly smaller clamp floor below 380px (about 38px fits "end to end, secure" in about 320px of measure). Another option is to keep "end to end, secure" together with a `.hero-group` nowrap span.
- **Trace log now hidden at 1536x864.** The fold is right, but 1280, 1366 and 1536 (most laptops) never see the log. Consider a compact two-row log, or showing the log in place of the card's last rows, at 800-880px tall rather than `display: none`.
- **Reduced-motion peak 29.5%**, the highest since R9. It is probably run-to-run noise, but it is still well above a 3% gate.

## What each item below 10 needs (ranked)

1. **Start paused in the server markup.** Render `data-paused` on every `useOffscreenPause` host in SSR (or have the CSS default to paused until a `data-live` flag is set) and let the hook clear it. Gate: `r11slow` at 6x shows 16 or fewer infinite loops on phone /work at every sample. This round it reached 105.
2. **Per-tile play state on /work/kuno and one live poster on phone /work.** The 12 and 16 loops in view have not changed for ten rounds. Observe each anatomy tile, or animate only the poster nearest the centre.
3. **Wisp on phone cards: 14 of 50.** Run the heading line-end fallback for edge peeks too. Score the whole footprint against `onCard`, including the part outside the window, or try line-end perches before peeking. Target 5 or fewer of 50. Also keep it off the "In 2020…", /work/kuno and "Layers ·" text it touches at 0px.
4. **Wisp's colour and expression under `reduce`.** Hold the hue, or ease it over 3s or more, and swap expressions only on input. Add the two-frame diff (under 3%) to `docs/wisp/validation.md` as a gate.
5. **Hero at the edges.** At 360 the headline is four lines (see Regressions). At 1366x768 the card is 5px over (take it from bottom padding). At 1024x768 it is 134px over. Bring back some form of the log at 1280-1536.

Smaller items:

- /resume filter input to 44px on phone.
- Supports pillars: a `cursor: grab` / `grabbing` cue.
- CountUp: show the final value on a return visit.
- Contact: show the hint once.
