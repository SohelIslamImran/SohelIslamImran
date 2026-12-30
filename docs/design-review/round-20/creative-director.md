# Creative director review, round 20

## Overall: 9.4 / 10 (R1 6.5, R4 7.9, R5 8.0, R6 8.1, R7 8.2, R8 8.4, R9 8.5, R10 8.7, R11 8.6, R12 8.7, R13 8.9, R14 8.9, R15 9.0, R16 9.1, R17 9.2, R18 9.3, R19 9.4)

Both claims hold. Both are good manners, but they do not move the score, because neither touches anything on my list. **Counters count once a session: holds.** On a first visit at 1440x900 the open source tile's two counters (79,185 downloads and 302 stars) run 0 to 39,571 to 69,474 to 78,797 to 79,185 over about 1.2s, and write `count-up:79,185` and `count-up:302` to sessionStorage. A full reload of / after /work, and a client-side Work to Home trip, both show 79,185 and 302 in every sample with no zero frame. A fresh browser context counts again, which is correct. The count is the tile's entrance, and a second performance read as a trick, so this is the right call. **Copy hint teaches once: holds.** Before the click, hovering the pill shows "Press to copy the address." (opacity 0.86 rising to 1). After the click, "Email address copied." shows. After it clears (3.3s), the line stays empty on re-hover and on keyboard re-focus. On a 390 phone, where the hint is always visible, it is gone after a tap. The line keeps its 20px min-height, so nothing below it jumps. The hint returns after a reload. It is component state, not session state like the counters. That is acceptable, but it is the one inconsistency between the two changes. Everything else is unchanged to the pixel. Every R19 to R20 still differs only where Wisp, its halo, the motes and the sparkles are drawn. The phone home hero full stop still sits by the status line at 390 (319 to 371, y 103, now four rounds identical). The /links peek at 1400 on phone still crosses the Threads card's right edge beside its arrow (358 to 410, y 104). This round the Wisp docs describe that peek, saying it "overlaps that card's border, never its words", where earlier rounds called it a fault. Writing down a compromise does not fix it. The desktop résumé still rests in the right gutter (1260 to 1318), and the stats are still October's.

## Ratings

| Item                       | R1  | R19 | R20 | Note                                                                                                      |
| -------------------------- | --- | --- | --- | --------------------------------------------------------------------------------------------------------- |
| Home hero                  | 7   | 9.5 | 9.5 | Unchanged. On phone it still rests by the status line at 390 and against the paragraph at 320             |
| Layer stack + trace        | 6   | 9.5 | 9.5 | Unchanged. The trace card is still cut off at 1366x768                                                    |
| Glance bento               | 5   | 7.5 | 7.5 | Unchanged                                                                                                 |
| Open source tile           | n/a | 8   | 8   | Counters now count once a session (+, small). The stats themselves are still dated October (content)      |
| Selected work cards        | 6   | 9.5 | 9.5 | Unchanged                                                                                                 |
| Career path                | 6   | 9   | 9   | Unchanged                                                                                                 |
| "What a feature stands on" | 5   | 8.5 | 8.5 | Unchanged                                                                                                 |
| Testimonial                | 8   | 8.5 | 8.5 | Unchanged                                                                                                 |
| Background                 | 6   | 9   | 9   | Unchanged                                                                                                 |
| Contact                    | 7   | 7.5 | 7.5 | The hint stays away once the address is copied, with no layout jump (+, small). It returns after a reload |
| Footer name                | 4   | 7.5 | 7.5 | Unchanged                                                                                                 |
| Nav dock                   | 7   | 7   | 7   | Both blue dots remain                                                                                     |
| Command palette            | 8   | 8   | 8   | Unchanged                                                                                                 |
| Buttons                    | 6   | 7   | 7   | "Email me" hover is still nearly invisible                                                                |
| Work index                 | 6   | 9   | 9   | Unchanged                                                                                                 |
| Project detail             | 6   | 9   | 9   | Unchanged                                                                                                 |
| Story                      | 6   | 9   | 9   | Unchanged                                                                                                 |
| Résumé                     | 7   | 9   | 9   | Desktop still uses the right gutter (1260 to 1318), not a perch after the name                            |
| Links                      | 7   | 7.5 | 7.5 | The peek still crosses the Threads card at 1400 on phone. The docs now describe it rather than fix it     |
| Field notes                | 6   | 7   | 7   | Unchanged                                                                                                 |
| 404                        | 7   | 7.5 | 7.5 | Unchanged                                                                                                 |
| Wisp placement             | 7   | 9.5 | 9.5 | Unchanged                                                                                                 |
| Ambient motes              | 4   | 7.5 | 7.5 | Unchanged                                                                                                 |
| Light theme                | 6   | 7   | 7   | Unchanged                                                                                                 |
| Phone layouts              | 6   | 9   | 9   | Unchanged                                                                                                 |
| Typography                 | 7   | 9   | 9   | Unchanged. The mono uppercase leftovers remain                                                            |
| Motion                     | n/a | 9.5 | 9.5 | Not repeating the count-up is correct. Motion was already at its ceiling here                             |

## Regressions and claims that did not hold

1. **"A number that has counted up once in a session shows its final value on a return visit": holds.** It holds on a full reload and on client navigation. A new session counts again. The keys are per value (`count-up:79,185`), so when the stats are refreshed the new figures will count once more. That is arguably right.
2. **"After the email is copied, the 'Press to copy the address.' hint no longer appears": holds** for hover, keyboard focus and the always-visible phone hint, for the rest of the page's life. It comes back after a reload, because it is React state, not sessionStorage. That is not a defect, but the two "once" rules use different lifetimes.
3. No visual regressions. Pixel diffs against R19 differ only in the Wisp, halo, mote and sparkle layers. All Wisp rest coordinates I re-measured (390 hero, /links 1400, 1366 hero 623 to 681, 1366 résumé) match R19.

## What stands between this and a 10, ranked

1. **Wisp as the phone home full stop (design).** At 390 it is still by the status line, and at 320 it is against the paragraph. Every other phone heading gets its line-end perch. Eight rounds unmoved, and it is the brand moment.
2. **Live stats freshness (content).** The figures (79,185 downloads, 302 stars, Oct 19 to 25) are now more than two months old, while the résumé says "Updated December 16, 2026". Making them count up only once makes it more obvious that they never change.
3. **The /links card peek on phone (design).** At 1400 Wisp still crosses the Threads card's edge beside its arrow. Documenting it as policy is not a fix. Give a heading or eyebrow perch priority, as home 1800 does.
4. **The trace card cut off at 1366x768 (design).** Shorten the card, or drop the trace rows, under 800px tall.
5. **Mono uppercase leftovers and the glowing story cards (design).** Flatten the glow and keep the motion.
6. **A desktop résumé perch (design, small).** Rest after "Sohel Islam Imran", as the phone already does, not in the right gutter.
7. **Timing tokens for fade-in, rise-in and Wisp's keyframes, with a repo-policy guard (design).**
8. **"Email me" hover, the nav dock dots, the light-theme borders and the Wisp halo (design).** In dark, the halo's sparkles still crowd the full stop.
9. **One subtitle grammar on the Kuno anatomy (content), and the owner choices (Kuno peek, contact pill, palette, a single CTA on field notes and 404) (content/owner).**

This was a round of courtesy fixes, and both are well made. The remaining 0.6 sits where it sat last round: the phone hero full stop, stale stats, and the /links peek. Until one of those moves, the score stays where it is.
