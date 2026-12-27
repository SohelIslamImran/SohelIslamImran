# Motion, interaction and accessibility review (round 11)

## Overall: 9.2/10 (round 10: 9.2, round 9: 9.0, round 8: 8.9, round 7: 8.7, round 6: 8.5, round 5: 8.0, round 4: 7.8, round 3: 7.4, round 2: 6.8, round 1: 6.0)

Two of the five claims hold fully, two hold in part, and one did not show in the measurements. The architecture doc now states the résumé-sheet rule as the code has it (85% of `clientWidth`, 1.5 windows tall). The headline is three lines at every desktop width, and Wisp lands on its full stop. The trace card now ends near the fold: it fits at 1280x800, and is 5px short at 1366x768 and 7px short at 1536x864. Only the card's bottom padding is cut, and every log row shows. `useOffscreenPause` does start paused, but only once React has hydrated. The server markup has no `data-paused`, so on a phone CPU slowed 6x, phone /work still runs 98-105 infinite loops for about 5s. The claim that Wisp rests at a heading line end did not show on phone /work. Wisp sat on a card in 14 of 51 non-résumé samples (R10: 11 of 50). Five were peeks from the window edge that straddle a project card's border, beside headings with room to spare at their line end. Desktop was clean: 0 of 48 samples on a surface. The CTAs' focus ring no longer fades. Score unchanged: small gains, offset by the phone perch count and a new four-line headline on phone.

## Ratings

| Item                                                                                         | R1  | R10 | R11     | Note                                                                                                                                                                                                                                                                                                                                                                                                                 |
| -------------------------------------------------------------------------------------------- | --- | --- | ------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Nav dock (desktop)                                                                           | 8   | 8   | 8       | Unchanged                                                                                                                                                                                                                                                                                                                                                                                                            |
| Nav dock (phone)                                                                             | 7   | 8   | 8       | Unchanged                                                                                                                                                                                                                                                                                                                                                                                                            |
| Hero headline                                                                                | 7   | 7.5 | 7.5     | Desktop: 3 lines from 1024 to 1920, now 44-57.6px (R10: 48-68). Phone 390: **4 lines**, with "secure" on a line of its own, because `.hero-accent` is now a balanced block that does not fit at 41.6px. Wisp lands on the stop at about 2s (the 1366 centre is 5px from the line end), then hops out. At 1440 it settles 64px right of "layer", on the baseline. On phone it settles up and right, beside "products" |
| Hero CTAs                                                                                    | 7   | 9   | **9.5** | The focus ring is accent at 16ms on See the work, Email me and the dock (`outline-color` is out of the button transition). The "Résumé →" text link still fades from ink to accent (`transition-colors`)                                                                                                                                                                                                             |
| Hero StackTrace                                                                              | 6   | 9   | **9.5** | Bottom edge vs window: 1280x800 −26px (fits). 1366x768 +5px and 1536x864 +7px (padding only; 864 > 860, so the log still shows). 1024x768 +134px                                                                                                                                                                                                                                                                     |
| Hero trace log                                                                               | 5   | 6.5 | 6.5     | Hidden at ≥1024 and ≤860px tall. The fit is right, but at 1280 and 1366 the log is simply gone                                                                                                                                                                                                                                                                                                                       |
| Wisp in gutter / perches                                                                     | 6   | 8.5 | **8**   | Phone: 22 of 59 samples on a surface. 8 of those were the résumé sheet, so **14 of 51 real cards** (R10: 11 of 50). 7 were on /work (5 project cards, 2 section headers). The screenshots at y=2800 and 4900 show it peeking over the poster corner and card border, not at a heading line end. Desktop: 0 of 48. Fireflies over text: desktop 1 of 69, phone 2 of 85                                                |
| Wisp, reduced motion                                                                         | 5   | 8   | 8       | Pairs 500ms apart peak at 23.8% and 23.9% (R10: 27.2 and 24.5). Unchanged in kind: the halo shift and the expression swap                                                                                                                                                                                                                                                                                            |
| Bento                                                                                        | 5   | 9   | 9       | Unchanged                                                                                                                                                                                                                                                                                                                                                                                                            |
| CountUp / RollingNumber                                                                      | 4   | 7.5 | 7.5     | Unchanged                                                                                                                                                                                                                                                                                                                                                                                                            |
| Project cards                                                                                | 5   | 8.5 | 8.5     | Unchanged                                                                                                                                                                                                                                                                                                                                                                                                            |
| Project illustrations                                                                        | 5   | 7   | 7       | After hydration: desk /work 0 infinite, phone home 0, phone /work 12 in view (first poster only), /work/kuno 12 desk / 16 phone. Before hydration, nothing is paused (see Measurements)                                                                                                                                                                                                                              |
| Career timeline                                                                              | 7   | 8   | 8       | Unchanged                                                                                                                                                                                                                                                                                                                                                                                                            |
| Supports (How I work)                                                                        | 6   | 7.5 | 7.5     | Unchanged. No grab cue                                                                                                                                                                                                                                                                                                                                                                                               |
| Contact                                                                                      | 7   | 8.5 | 8.5     | Unchanged                                                                                                                                                                                                                                                                                                                                                                                                            |
| /work/kuno                                                                                   | 6   | 8   | 8       | 16 loops in view on phone. On phone Wisp touched the "Built onboarding…" lede at 0px, inside an `li` surface                                                                                                                                                                                                                                                                                                         |
| /story                                                                                       | 7   | 8.5 | 8.5     | Still touches the "In 2020…" and "In March 2026…" ledes at 0px on phone                                                                                                                                                                                                                                                                                                                                              |
| /resume                                                                                      | 7   | 9   | 9       | Line-end perches on role headings hold (2-15px). The filter input is still 40px on phone                                                                                                                                                                                                                                                                                                                             |
| /links                                                                                       | 7   | 9   | 9       | Unchanged                                                                                                                                                                                                                                                                                                                                                                                                            |
| Timing system                                                                                | –   | 9.5 | 9.5     | Unchanged. `.st-panel` 170ms and `hw-crack` 260ms are now delays, not durations, so they are less of an issue. `/apps` literals remain                                                                                                                                                                                                                                                                               |
| Docs vs code                                                                                 | –   | –   | **10**  | `architecture.md` now says 85% of the window wide and 1.5 windows tall, matching `stage.ts:395` (`clientWidth * 0.85`, `innerHeight * 1.5`). The new line-end fallback is documented too                                                                                                                                                                                                                             |
| Unchanged: map, testimonial, footer, /work index 7.5, field notes, 404, palette, route 7.5-8 |     |     |         |                                                                                                                                                                                                                                                                                                                                                                                                                      |

## Measurements vs round 10

Scripts are in `/tmp/critic-motion/` and raw outputs are in `o11*.txt`.

- Reused: `r8motes`, `r8perch_body`, `r7anim`, `r9wdiff`, `r9kf`, `r10pause`, `r10hl`.
- New this round:
  - `r11hl.mjs`: headline lines found by grouping characters, plus trace overflow and log display at 7 viewports.
  - `r11stop.mjs`: Wisp's canvas against the headline's last line end at 2, 4, 7, 10 and 14s.
  - `r11slow.mjs`: infinite loops and the `data-paused` count over time with the CPU slowed 6x (CDP).
  - `r11focus.mjs`: outline colour at 16ms and 400ms after Tab.
  - `r11wk.mjs`: phone /work stills.

### Hero (`r11hl`)

| Viewport  | Font   | Lines                                                             | Trace bottom − window | Log    |
| --------- | ------ | ----------------------------------------------------------------- | --------------------- | ------ |
| 1024x768  | 44px   | 3                                                                 | +134                  | hidden |
| 1280x800  | 51.2px | 3                                                                 | **−26** (R10 +73)     | hidden |
| 1366x768  | 54.6px | 3                                                                 | **+5** (R10 +104)     | hidden |
| 1440x900  | 57.6px | 3                                                                 | −29                   | shown  |
| 1536x864  | 57.6px | 3                                                                 | **+7** (R10 +7)       | shown  |
| 1920x1080 | 57.6px | 3                                                                 | −173                  | shown  |
| 390x844   | 41.6px | **4**: "I build products / end to end, / secure / at every layer" | stacked               | –      |

### Wisp and the full stop (`r11stop`, canvas centre vs the last line's end)

| Viewport  | 2s                                      | Settled (7-14s)                        |
| --------- | --------------------------------------- | -------------------------------------- |
| 1366x768  | (597,437) vs end (602,458): on the stop | (697,421): 95px right                  |
| 1440x900  | (661,489) vs (668,511): on the stop     | (732,473): 64px right, on the baseline |
| 1920x1080 | (901,526) vs (908,548): on the stop     | (972,510): 64px right                  |
| 390x844   | (274,340) vs (280,356): on the stop     | (354,237): beside "products"           |

The arrival is correct. The visit has it hop out of the line by design (README, "A visit" step 1), and it stays clear of text.

### Wisp positions (`r8perch_body`)

|                  | R10 phone | R11 phone    | R11 desktop 1440 |
| ---------------- | --------- | ------------ | ---------------- |
| Samples          | 59        | 59           | 48               |
| On a surface     | 20        | 22           | 0                |
| Résumé sheet     | 9         | 8            | 0                |
| Real cards       | 11 of 50  | **14 of 51** | 0 of 48          |
| At 0px from text | 5         | 5            | 0                |

- Phone card hits: home 2 project cards and 2 depth tiles; /work 5 project cards and 2 section headers; /story 1; /work/kuno 2.
- `r11wk2800.png`: Wisp straddles the sohelislamimran.com poster's top-right corner and the card border. The "sohelislamimran.com" heading line ends at about x=255, with 100px clear to its right.
- `r11wk4900.png`: same pattern, at the ghosttime card's right border.
- Source: the new branch in `life.ts#floatPoint` only runs when `floatSpot` returns a score above 0. These peek spots seem to score 0 at the edge, maybe because the part of the footprint off-screen is not counted as on a card. So the heading fallback never runs.

### Wisp under `reduce` (`r9wdiff`, 15 pairs 500ms apart)

| Run           | Pixels changed                                                                         |
| ------------- | -------------------------------------------------------------------------------------- |
| R11           | 0.5, 0.4, 0.6, 1.7, **23.8**, 11.8, 2.5, 1.3, **23.9**, 11.2, 1.2, 1.1, 0.9, 0.5, 0.3% |
| R10           | 0.3, 0.3, 0.3, 7.2, 27.2, 4.4, 2.2, 24.5, 10.0, 3.5, 1.4, 0.6, 0.4, 0.2, 0.3%          |
| No preference | 9.6-73%                                                                                |

### Offscreen pause before hydration (`r11slow`, phone, CPU slowed 6x)

| Page  | ~1.5s                 | ~4s    | ~7s     | ~10s    |
| ----- | --------------------- | ------ | ------- | ------- |
| /     | 32 infinite, 0 paused | 29 / 1 | 0 / 16  | 0 / 16  |
| /work | **105 / 0**           | 98 / 3 | 16 / 13 | 16 / 13 |

`let visible = false` plus an `apply()` call before `observe` is correct, but it runs inside `useEffect`. The SSR HTML carries no `data-paused`, so the CSS loops play from first paint until hydration. The R10 symptom (a slow phone gets 30-100 loops at first paint) is still there.

### Running animations at 2.5s (`r7anim`, normal CPU)

| Page             | R10 running / infinite / in view | R11          |
| ---------------- | -------------------------------- | ------------ |
| desk /           | 4 / 2 / 2                        | 4 / 2 / 2    |
| desk /work       | 1 / 0 / 0                        | 1 / 0 / 0    |
| desk /work/kuno  | 17 / 16 / 12                     | 17 / 16 / 12 |
| phone /          | 2 / 0 / 0                        | 2 / 0 / 0    |
| phone /work      | 17 / 16 / 12                     | 17 / 16 / 12 |
| phone /work/kuno | 17 / 16 / 16                     | 17 / 16 / 16 |

### Focus (`r11focus`, 14 Tabs on desktop home)

Every stop shows a solid 2px ring. 13 of 14 are accent `rgb(165,191,244)` at 16ms. "Résumé →" starts at `rgb(210,210,215)` and reaches accent by 400ms. Its transition list includes `outline-color`. The résumé filter input is 40px tall on phone.

## Regressions and bugs

- **Phone card perches up from 11 to 14 of 51**, with 7 on /work. The new line-end fallback does not seem to run for edge peeks (see above).
- **Phone headline is four lines**, with "secure" alone. It was three in R10. The `.hero-accent` block plus `text-wrap: balance` at 41.6px splits it. Let the accent wrap as one balanced unit, or drop the size a step below 400px.
- **Offscreen pause still unpaused before hydration.** Render `data-paused` in the server markup (or default the CSS to paused until a `data-live` flag is set), so a slow first paint does not run about 100 loops.

## What each item below 10 needs (ranked)

1. **Per-tile play state on /work/kuno, and one looping poster on phone /work.** The 16 and 12 loops in view have not changed for nine rounds. Observe each anatomy tile, or animate only the one nearest the centre on phone.
2. **Start paused in the server markup.** Ship `data-paused` in SSR on every `useOffscreenPause` host and let the hook remove it. Gate: `r11slow` at 6x shows 16 or fewer infinite loops on phone /work at 1.5s.
3. **Wisp on phone /work cards.** Make the heading fallback run for peek spots too: score the whole footprint, including the part outside the window, against `onCard`. Or try line-end perches before peeking. Target 5 or fewer of 50 card hits. Also keep it off the three ledes it touches at 0px.
4. **Wisp's colour under `reduce`.** The halo shift and the expression swap still change up to 24% of pixels in 0.5s. Hold the hue, or ease it over 3s or more. Swap expressions only on input. Add the two-frame diff to `docs/wisp/validation.md` as a gate (under 3%).
5. **Hero fit and the phone headline.** Raise the log-hide breakpoint to `max-height: 880px` (catches 1536x864), and take the 5-7px from padding so the card's bottom edge shows. Bring phone back to three lines.

Smaller items:

- "Résumé →" text link: drop `outline-color` from its transition.
- /resume filter input to 44px on phone.
- Supports pillars: a `cursor: grab` / `grabbing` cue.
- CountUp: show the final value on a return visit.
- Contact: show the hint once.
- At 1024x768 the trace card overflows by 134px.
