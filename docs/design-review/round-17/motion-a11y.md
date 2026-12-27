# Motion, interaction and accessibility review (round 17)

## Overall: 9.7/10 (round 16: 9.7, round 15: 9.6, round 14: 9.6, round 13: 9.5, round 12: 9.3, round 11: 9.2, round 10: 9.2, round 9: 9.0, round 8: 8.9, round 7: 8.7, round 6: 8.5, round 5: 8.0, round 4: 7.8, round 3: 7.4, round 2: 6.8, round 1: 6.0)

One claim fully holds, one holds visually but breaks the keyboard, and one is in the code but changes nothing measurable.

**The crossfade holds, and it is now a true one.** Both panels use `--motion-surface` (300ms) on the same `--ease` with no delay, and `visibility` on the outgoing panel is held for 300ms. In all four sampled transitions the outgoing and incoming opacity add up to 1.00 at every 20ms sample. The brighter of the two never drops below 0.60 (R16: 0.28), and no sample has both under 0.15. Reduced motion still turns the transition off and stays on Interface.

**The phone tabs read down, but the arrow keys were not updated.** Inside the `st` container at 480px or less (320 to 430 wide, and the stacked hero at 1024), `.st-tabs` is a 2x3 grid with `grid-auto-flow: column`. Column 1 is Interface, API, Data and column 2 is Security, Infrastructure, Release. DOM order and Tab order are unchanged, there is one tab stop (roving tabindex), and nothing is cut off. But `onTabKeyDown` in `src/components/home/StackTrace.tsx` still assumes the old row-major grid: `row = 2` when the root is 480px wide or less, so ArrowDown/ArrowUp move by 2 and ArrowRight/ArrowLeft move by 1. I measured this at 390 (`r17keys`):

- ArrowDown on Interface goes to Data, skipping API directly below it.
- ArrowDown on API goes to Security, at the top of the other column.
- ArrowDown on Data goes to Infrastructure.
- ArrowRight on Interface goes to API, which is below it, not beside it.

At 1440 every arrow moves one step, as it should. This is a keyboard regression on narrow layouts. That covers 400% zoom on a 1280 screen (the WCAG reflow case) and the 1024 stacked hero. The fix is to make ArrowDown/ArrowUp move by 1 and ArrowRight/ArrowLeft move by 3 when the root is 480px wide or less, or to drop the `row` logic and treat the tablist as the vertical list it now is.

**The `floatSpot` card cost of 3 does not move Wisp.** The phone rests on the depth tiles land on a tile in 6 of 6 resamples (R16: 2 of 3). The cause is geometry, not the weight. At y=4900 and y=5600 the tiles cover x 20-370, and one is 839px tall with a 20px gap above it. The peek footprint's left probe (`box.left + 2`, about 366) falls inside the tile's right edge (370), so every candidate, including the peek, pays the +3. A uniform penalty cannot change the winner. `architecture.md` says the change makes it "peek from a gap between cards", which is not true here. The doc matches the code but not the behaviour.

## Ratings

| Item                                                                                         | R1  | R16 | R17    | Note                                                                                                                                                                                                                                                                                                                      |
| -------------------------------------------------------------------------------------------- | --- | --- | ------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Nav dock (desktop)                                                                           | 8   | 8   | 8      | Unchanged                                                                                                                                                                                                                                                                                                                 |
| Nav dock (phone)                                                                             | 7   | 8   | 8      | Unchanged                                                                                                                                                                                                                                                                                                                 |
| Hero headline                                                                                | 7   | 9   | 9      | At 1024x768 the lowest CTA now ends at 771, 3px below the fold (R16: 778). At 1366x768 it ends at 707 and at 1280x800 at 710                                                                                                                                                                                              |
| Hero CTAs                                                                                    | 7   | 10  | 10     | Unchanged                                                                                                                                                                                                                                                                                                                 |
| Hero StackTrace                                                                              | 6   | 9.5 | 9.5    | True crossfade (+): the opacities add up to 1.00 and the brighter panel never drops below 0.60. The phone tabs read down in stack order (+). **Arrow keys are wrong in the column grid (-)**: Down skips a tab and Right moves down. The score holds because the gain and the regression cancel                           |
| Hero trace log                                                                               | 5   | 6.5 | 6.5    | Still `display:none` at 1280x800, 1366x768 and 1536x864. Shown at 1440 and from 1680                                                                                                                                                                                                                                      |
| Wisp in gutter / perches                                                                     | 6   | 8.5 | 8.5    | 25 rests at 390: **4 on a surface** (R16: 4), **3 at 0px from text** (R16: 4). The depth-tile rests are on a tile in 6 of 6 resamples, and the card cost of 3 has no effect there (see above). "Layers ·" is at 0px in 3 of 3 resamples, and so are both Kuno rests at y=700 (peek over the intro's line ends) and y=2100 |
| Wisp, reduced motion                                                                         | 5   | 9.5 | 9.5    | No code change                                                                                                                                                                                                                                                                                                            |
| Bento                                                                                        | 5   | 9   | 9      | Unchanged                                                                                                                                                                                                                                                                                                                 |
| CountUp / RollingNumber                                                                      | 4   | 7.5 | 7.5    | Unchanged                                                                                                                                                                                                                                                                                                                 |
| Project cards                                                                                | 5   | 8.5 | 8.5    | Unchanged                                                                                                                                                                                                                                                                                                                 |
| Project illustrations                                                                        | 5   | 9.5 | 9.5    | At most 1 live poster in every sample. The peak is still 20 loops on /work                                                                                                                                                                                                                                                |
| Career timeline                                                                              | 7   | 8   | 8      | Unchanged                                                                                                                                                                                                                                                                                                                 |
| Supports (How I work)                                                                        | 6   | 9.5 | 9.5    | Same 1/2/3/6 columns at 13 widths, nothing cut off                                                                                                                                                                                                                                                                        |
| Contact                                                                                      | 7   | 8.5 | 8.5    | Unchanged                                                                                                                                                                                                                                                                                                                 |
| /work/kuno                                                                                   | 6   | 8   | 8      | Still 16 loops at every width                                                                                                                                                                                                                                                                                             |
| /story                                                                                       | 7   | 8.5 | 8.5    | Unchanged                                                                                                                                                                                                                                                                                                                 |
| /resume                                                                                      | 7   | 9.5 | 9.5    | Unchanged                                                                                                                                                                                                                                                                                                                 |
| /links                                                                                       | 7   | 9   | 9      | Unchanged                                                                                                                                                                                                                                                                                                                 |
| Timing system                                                                                | –   | 9.5 | **10** | Outgoing and incoming panels share the duration and the easing, and `visibility` is held for exactly that duration. That is the crossfade I asked for in R16                                                                                                                                                              |
| Docs vs code                                                                                 | –   | 9.5 | 9.5    | The "counts 3 more" line matches the code, but its promise ("peeks from a gap between cards") does not happen on the depth tiles. `validation.md` still has no number for the reduced-motion idle gate                                                                                                                    |
| Unchanged: map, testimonial, footer, /work index 7.5, field notes, 404, palette, route 7.5-8 |     |     |        |                                                                                                                                                                                                                                                                                                                           |

## Measurements vs round 16

Scripts are in `/tmp/critic-motion/` and raw outputs are in `o17*.txt`.

- `r17check`, `r17scroll`, `r17perch`, `r17log` and `r17edge` are copies of the r16 scripts.
- `r17tabs.mjs` records tab geometry, grid flow and plane order at 11 widths.
- `r17keys.mjs` records arrow-key focus moves at 390 and 1440 under reduced motion, so the tour does not move the active tab.
- `r17tile.mjs` records depth-tile rects against Wisp's canvas and saves `r17tile-*.png`.

### Phone tabs (`r17tabs`)

| Width                                        | Layout                           | Visual order                                                          | Tab size            | Cut off |
| -------------------------------------------- | -------------------------------- | --------------------------------------------------------------------- | ------------------- | ------- |
| 320                                          | grid, column flow, 3x44px rows   | col 1: Interface, API, Data. Col 2: Security, Infrastructure, Release | 137x44              | 0       |
| 360 / 390 / 430                              | same                             | same                                                                  | 157 / 172 / 192 x44 | 0       |
| 639-1023                                     | absolute stack beside the planes | vertical, in DOM order                                                | 74-156 x40          | 0       |
| 1024 (stacked hero, container 480px or less) | grid, column flow                | same as phone                                                         | 220x44              | 0       |
| 1440                                         | stack                            | vertical                                                              | 74-156 x40          | 0       |

The planes run top to bottom from Interface to Release, so the columns match the picture. There is one tab stop (`tabIndex` 0 on the selected tab, -1 on the rest), and Tab goes on to "Play the layers".

### Arrow keys (`r17keys`, reduced motion)

| Key        | From      | 390 goes to        | Expected at 390    | 1440 goes to |
| ---------- | --------- | ------------------ | ------------------ | ------------ |
| ArrowDown  | Interface | **Data**           | API                | API          |
| ArrowDown  | API       | **Security**       | Data               | Data         |
| ArrowDown  | Data      | **Infrastructure** | Security (or stay) | Security     |
| ArrowUp    | Security  | **API**            | Data (or stay)     | Data         |
| ArrowRight | Interface | **API**            | Security           | API          |
| ArrowRight | Data      | Security           | Release            | Security     |
| ArrowLeft  | Security  | Data               | Interface          | Data         |

### Crossfade (outgoing/incoming opacity, ms after the click)

- 1440, tab 3 to tab 4: `73 0.76/0.24`, `104 0.40/0.60`, `131 0.20/0.80`, `221 0.02/0.98`. Brighter panel at its lowest: **0.60** (R16: 0.47).
- 1440, tab 1 to tab 2: `87 0.40/0.60`, `134 0.13/0.87`, `243 0.01/0.99`. Lowest: **0.60** (R16: 0.28).
- 390, tab 3 to tab 4: `112 0.40/0.60`, `175 0.13/0.87`. Lowest: **0.60** (R16: 0.28).
- 390, tab 1 to tab 2: `92 0.76/0.24`, `137 0.20/0.80`. Lowest: **0.76** (R16: 0.47).
- The two opacities add up to 1.00 at every sample. Time with both under 0.15: 0ms in all four.

### Hero geometry (`r17check`, `r17log`)

| Viewport | Lowest CTA bottom (R16) | Active panel bottom | Trace log |
| -------- | ----------------------- | ------------------- | --------- |
| 1024x768 | 771 (778), **3px over** | 879 (stacked)       | –         |
| 1024x800 | 776 (770)               | 879                 | –         |
| 1280x800 | 710 (710)               | 751                 | hidden    |
| 1366x768 | 707 (702)               | 750                 | hidden    |
| 1440x900 | 777 (779)               | 749                 | 765-848   |
| 1536x864 | 735 (735)               | 749                 | hidden    |

### Posters while scrolling (`r17scroll`)

Max live posters is 1 everywhere. Max running infinite animations: /work 20, / 19 on phone, /work/kuno 16. These are the same as R16.

### Wisp rests at 390x844 (`r17perch`, `r17edge`)

| Page       | Samples | On a surface                                                | 0px from text                                              | Peeks |
| ---------- | ------- | ----------------------------------------------------------- | ---------------------------------------------------------- | ----- |
| /          | 18      | 3 (project-card peek at 2800, depth tiles at 4900 and 5600) | 1 ("Layers ·")                                             | 2     |
| /work/kuno | 7       | 1 (`section.grid` / `li` at 2100)                           | 2 ("Kuno helps…" peek at 700, "Built onboarding…" at 2100) | 2     |
| Total      | 25      | **4** (R16: 4)                                              | **3** (R16: 4)                                             | 4     |

Resamples, 3 each: 2800 is on the card in 2 of 3, 4900 in 3 of 3, and 5600 in 3 of 3 (0px from text once). "Layers ·" is at 0px in 3 of 3, and Kuno 700 and 2100 in 3 of 3. In `r17tile`, the depth tiles at both rests span x 20-370 and fill the viewport except for a 20px gap, which is narrower than Wisp's roughly 42px body.

## Regressions and bugs

- **New: the StackTrace arrow keys do not match the column grid** (layouts with the container 480px or less: phones, 400% zoom, the 1024 stacked hero). `onTabKeyDown` still moves by 2 for Down/Up and by 1 for Right/Left. Down from Interface skips API, and Right moves down a column. Nothing covers this in `src/repo-policy.test.ts` or any component test.
- The `floatSpot` card cost of 3 has no measurable effect, because the peek footprint also touches the full-width tiles.
- The 1024x768 CTA overflow shrank from 10px to 3px.

## What each item below 10 needs (ranked)

1. **Fix the StackTrace arrow keys for the column grid.** When the root is 480px wide or less: Down/Up move by 1 (or follow DOM order, matching `aria-orientation="vertical"`), and Right/Left move by 3, staying in the same row. Add a test that presses ArrowDown on Interface at 390 and expects API. Gate: every arrow moves to the visually adjacent tab at 320, 390 and the 1024 stacked hero.
2. **Wisp on phone surfaces and text (4 of 25 on surfaces, 3 at 0px).** The weight is not the problem. Every candidate touches a tile because the peek footprint reaches x≈366 and the tiles end at 370. Let the peek's `onCard` probes ignore anything right of the content column's edge, or move the peek x so its left edge clears the 20px margin. Failing that, let a peek over a card edge count as the page. Add an 8px text gap to `blocked` for perches ("Layers ·", and the Kuno peek over the intro paragraph). Gate: 2 or fewer of 25 on surfaces and 0 at 0px. Then make `architecture.md` describe what actually happens.
3. **/work/kuno hero (16 loops from one host) and the 20-loop /work poster.** Give each anatomy tile its own play state and trim that poster to 16 loops or fewer.
4. **Hero trace log at laptop widths.** It is hidden at 1280, 1366 and 1536. A compact two-row log fits at 1366x768, which has 18px to spare below the panel.
5. **Small edges and docs.** Fit the CTAs at 1024x768 (3px over). Write the numeric reduced-motion idle gate in `validation.md`. Fade Wisp's engaged expression swaps over 150-200ms under reduced motion. Make CountUp show its final value on a return visit, and show the contact hint only once.
