# Creative director review, round 23

## Overall: 9.7 / 10 (R1 6.5, R4 7.9, R5 8.0, R6 8.1, R7 8.2, R8 8.4, R9 8.5, R10 8.7, R11 8.6, R12 8.7, R13 8.9, R14 8.9, R15 9.0, R16 9.1, R17 9.2, R18 9.3, R19 9.4, R20 9.4, R21 9.5, R22 9.6)

Both claims hold. **The headline from 1024 to 1279 is back to a display size.** It measures 44px at 1024 and 1100, 47.2 at 1180 and 51.16 at 1279. Last round it was 36.9, 39.6, 42.5 and 46. From 1180 up that is exactly 4vw. At 1024 and 1100 it is a 44px floor, slightly above 4vw (40.96 at 1024). It meets 1280 (51.2px) with no step, so the 1279/1280 seam is now invisible. **The wider text column keeps the tabs clear of the full stop.** At 1024 "layer" ends at x 458 and Wisp spans 479 to 537. The tab grid starts at 611, which leaves a 74px gutter. At 1100 Wisp ends at 537 and the tabs start at 657. At 1279 Wisp ends at 605 and the tabs start at 766. From 1100 to 1279 the tabs are now a 2x3 grid under the stack, not the list beside it that R22 showed, and the grid reads well. Wisp rests about 21px after the last glyph at every width I sampled. I sampled at 5, 9, 13 and 17s at 1024, 1279, 360, 1000 and 1920, and it held its perch in every sample. Placement is unchanged from R22 at 1000 (glyph 724, Wisp 745), 1920 (907 / 928) and 360 (242 / 263). **One seam is still left.** At 1023 the stacked layout sets the headline at 73.66px. At 1024 it is 44px, a 40% drop across one pixel. Last round the drop was 49%, so the jump is smaller but still there. The 1024x900 hero still centres against the tall stack column, so the space above the avatar in the upper left is empty (avatar at y about 290). The larger headline makes that emptiness less noticeable. **Not touched:** at 320 Wisp still rests below the headline beside the paragraph (glyph y 247 to 288, Wisp y 278 to 330, `heroT320.jpg`). The stars are still "Oct 27, 2026" next to downloads for "Dec 20–26, 2026", both in the glance tile and in the Kuno metrics. The 1440 stills differ from R22 only in the Wisp, halo, mote and sparkle layers. The biggest pixel count in the light stills is 632 pixels, so there are no layout changes at 1440 or on phone. The 1366x768 trace crop, the /links peek, the résumé perch and the mono leftovers are as they were.

## Ratings

| Item                       | R1  | R22  | R23  | Note                                                                                                                                     |
| -------------------------- | --- | ---- | ---- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| Home hero                  | 7   | 9.5  | 9.75 | 44 to 51px from 1024 to 1279, with no seam at 1280 (+). The 1023/1024 jump from 73.7 to 44px and the empty upper left at 1024x900 remain |
| Layer stack + trace        | 6   | 9.5  | 9.5  | The tabs are a clean 2x3 grid from 1024 to 1279 and stay 74px or more clear of Wisp. The trace card is still cut off at 1366x768         |
| Glance bento               | 5   | 7.5  | 7.5  | Unchanged                                                                                                                                |
| Open source tile           | n/a | 8.5  | 8.5  | The stars are still dated Oct 27 next to Dec 20 to 26                                                                                    |
| Selected work cards        | 6   | 9.5  | 9.5  | Unchanged                                                                                                                                |
| Career path                | 6   | 9    | 9    | Unchanged                                                                                                                                |
| "What a feature stands on" | 5   | 8.5  | 8.5  | Unchanged                                                                                                                                |
| Testimonial                | 8   | 8.5  | 8.5  | Unchanged                                                                                                                                |
| Background                 | 6   | 9    | 9    | Unchanged                                                                                                                                |
| Contact                    | 7   | 7.5  | 7.5  | Unchanged                                                                                                                                |
| Footer name                | 4   | 7.5  | 7.5  | Unchanged                                                                                                                                |
| Nav dock                   | 7   | 7    | 7    | Both blue dots remain                                                                                                                    |
| Command palette            | 8   | 8    | 8    | Unchanged                                                                                                                                |
| Buttons                    | 6   | 7    | 7    | "Email me" hover is still nearly invisible                                                                                               |
| Work index                 | 6   | 9    | 9    | Unchanged                                                                                                                                |
| Project detail             | 6   | 9.5  | 9.5  | Unchanged. Four anatomy rows still repeat the "Built with" chips. The Kuno metrics repeat the stale stars date                           |
| Story                      | 6   | 9.5  | 9.5  | Unchanged. The mono hero eyebrow and deck tabs remain                                                                                    |
| Résumé                     | 7   | 9    | 9    | The desktop perch is still in the right gutter                                                                                           |
| Links                      | 7   | 7.5  | 7.5  | Unchanged                                                                                                                                |
| Field notes                | 6   | 7    | 7    | Unchanged                                                                                                                                |
| 404                        | 7   | 7.5  | 7.5  | Unchanged                                                                                                                                |
| Wisp placement             | 7   | 9.75 | 9.75 | Steady on its perch in every sample from 5 to 17s, at widths from 360 to 1920. 320 is still below the line                               |
| Ambient motes              | 4   | 7.5  | 7.5  | Unchanged. The dark sparkles still crowd the hero                                                                                        |
| Light theme                | 6   | 7    | 7    | Unchanged                                                                                                                                |
| Phone layouts              | 6   | 9.75 | 9.75 | Unchanged                                                                                                                                |
| Typography                 | 7   | 9    | 9.25 | The headline stays a display line from 1024 to 1279 (+). There is still a 40% step at 1023/1024. The mono uppercase leftovers remain     |
| Motion                     | n/a | 9.5  | 9.5  | Unchanged                                                                                                                                |

## Regressions and claims that did not hold

1. **From 1024 to 1279 the headline is back to its full 4vw: holds.** It is 44px at 1024 and 1100 (a floor just above 4vw), 47.2 at 1180 and 51.16 at 1279, and it meets 51.2 at 1280. Stills: `hero1024.jpg`, `hero1100.jpg`, `hero1279.jpg` in this folder.
2. **The wider text column keeps the tabs clear of Wisp: holds.** The tab grid starts 74px (1024), 120px (1100) and 161px (1279) to the right of Wisp's body.
3. **No regressions found.** The 1000, 1920, 360 and 320 placements are the same as R22. The 1440 and phone stills differ only in the animated layers.
4. **Leftover:** the 1023 to 1024 step went from 72 to 37px (R22) to 73.7 to 44px. It is smaller but still visible if you drag the window across 1024.

## What stands between this and a 10, ranked

1. **Stars date next to the fresh downloads (content).** "Oct 27, 2026" against "Dec 20–26, 2026" appears in the glance tile and in the Kuno metrics. Refresh the stars with the downloads or drop the date. This is the cheapest fix left and the most visible sign that the site is not finished.
2. **The 1023/1024 seam and the 1024x900 empty upper left (design).** Let the stacked layout's headline taper towards 1023, or start the two-column clamp higher, so both sides of the breakpoint land within about 15% of each other. Align the hero to the top, or start the copy column level with the stack's top plate, so the upper left is not empty.
3. **320 (design).** Wisp still rests under the headline, beside the paragraph. This is the last width where the full stop fails.
4. **The trace card cut off at 1366x768 (design).** It is the most common laptop viewport, and the hero's proof card is cropped there.
5. **Mono uppercase leftovers (design).** Story hero eyebrow, photo deck tabs, quote attribution, DEPTH, Kuno "LAYERS:", "AT A GLANCE" and "STACK TRACE · ONE REQUEST, SIX LAYERS". Make them one system or remove them.
6. **The /links card peek on phone (design).** At 1400 Wisp still crosses the Threads card.
7. **Kuno anatomy rows (content, small).** Name what was done on each layer instead of repeating the chips.
8. **A desktop résumé perch (design, small).** Rest after the name, not in the right gutter.
9. **Timing tokens for fade-in, rise-in and Wisp's keyframes, with a repo-policy guard (design).**
10. **"Email me" hover, the nav dock dots, the light-theme borders and the dark sparkles crowding the hero (design).** Then the owner choices: Kuno peek, contact pill, palette, a single CTA on field notes and 404 (content/owner).

The round fixed the cost of last round's fix without bringing the collision back. The display line now holds its weight on a 1024 to 1279 laptop or iPad, and the full stop stays clear of the tabs. That earns the tenth. What is left is a list of small, specific items. The stale stars date is a one-line content fix and has been flagged for several rounds. It is now the item that most keeps this from reading as finished.
