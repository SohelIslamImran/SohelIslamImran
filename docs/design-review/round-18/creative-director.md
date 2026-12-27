# Creative director review, round 18

## Overall: 9.3 / 10 (R1 6.5, R4 7.9, R5 8.0, R6 8.1, R7 8.2, R8 8.4, R9 8.5, R10 8.7, R11 8.6, R12 8.7, R13 8.9, R14 8.9, R15 9.0, R16 9.1, R17 9.2)

Both claims hold, and the desktop one closes item 2 from my last list. **The desktop full stop: holds, at every width I tried.** I measured at 1024x768, 1280x800, 1366x768, 1440x900, 1680x1050, 1920x1080 and 2560x1440, after a 6.5s settle. At every one of them Wisp's body starts exactly 19px past the right edge of the hidden period (`data-wisp-home`), and its bottom sits 6 to 9px above the bottom of the line box. At 1366x768 it used to float about 100px right of "layer", in the gap before the stack illustration. Now it sits right after the "r", the same distance away as at 1440 and 1920 (body 621 to 679, "layer" ends at 602). In the dark 1440 still it finally reads as the headline's full stop and not as a separate object. At 1024 it sits close to the stack's left edge, but it stays on the type's side. The gap is still a word space rather than a period's kern, and the sparkle halo in dark is busy. Those are taste notes, not placement errors. **Phone tab arrow keys: holds, with one quirk at the edges.** `aria-orientation` is vertical, and Down and Up go Interface, API, Data, Security, Infrastructure, Release in column order. Left and Right jump between columns on the same row: API Right goes to Infrastructure, Infrastructure Left goes to API, and Home and End work. But Right in the right column and Left in the left column clamp to the ends of the list. Security Right lands on Release, and Data Left lands on Interface. So a right arrow can move focus down two rows in the same column. It should do nothing, or wrap. Nothing else moved. On phone Wisp is still not the full stop: at 390 it rests by the status line (319 to 371, y 103, identical to R17), and at 320 it rests below and right of "layer", against the paragraph. It still sits on the Kuno card's top border at home 1800 (267 to 319, y 225 to 277). It still crosses the Threads card on /links 1400. The detail-page title perch is still not after "Kuno", on phone or desktop (on desktop at 1366 it floats at the far right, x 1286). The October stats are now more than two months old. The R17 to R18 stills differ only where Wisp and the motes are drawn. I found no layout change outside the hero.

## Ratings

| Item                       | R1  | R17 | R18 | Note                                                                                                                                                   |
| -------------------------- | --- | --- | --- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Home hero                  | 7   | 9   | 9.5 | The desktop full stop is now 19px after the period box at every width from 1024 to 2560 (+). On phone it still rests by the status line                |
| Layer stack + trace        | 6   | 9.5 | 9.5 | Phone arrow keys follow the columns (+). The edge-column Left and Right clamp to the list ends (-, small). The trace card is still cut off at 1366x768 |
| Glance bento               | 5   | 7.5 | 7.5 | Unchanged                                                                                                                                              |
| Open source tile           | n/a | 8   | 8   | Stats still dated October (content)                                                                                                                    |
| Selected work cards        | 6   | 9.5 | 9.5 | Wisp still sits on the Kuno card's top border at 390 home 1800                                                                                         |
| Career path                | 6   | 9   | 9   | Unchanged                                                                                                                                              |
| "What a feature stands on" | 5   | 8.5 | 8.5 | Unchanged                                                                                                                                              |
| Testimonial                | 8   | 8.5 | 8.5 | Unchanged                                                                                                                                              |
| Background                 | 6   | 8.5 | 8.5 | The edge peek against "computer" on phone remains                                                                                                      |
| Contact                    | 7   | 7.5 | 7.5 | Unchanged                                                                                                                                              |
| Footer name                | 4   | 7.5 | 7.5 | Unchanged                                                                                                                                              |
| Nav dock                   | 7   | 7   | 7   | Both blue dots remain                                                                                                                                  |
| Command palette            | 8   | 8   | 8   | Unchanged                                                                                                                                              |
| Buttons                    | 6   | 7   | 7   | "Email me" hover is still nearly invisible                                                                                                             |
| Work index                 | 6   | 8.5 | 8.5 | Unchanged                                                                                                                                              |
| Project detail             | 6   | 8.5 | 8.5 | The title perch is still not after "Kuno". On desktop Wisp floats at the far right edge                                                                |
| Story                      | 6   | 8.5 | 8.5 | Unchanged                                                                                                                                              |
| Résumé                     | 7   | 9   | 9   | Unchanged                                                                                                                                              |
| Links                      | 7   | 7.5 | 7.5 | The peek still crosses the Threads card at 1400                                                                                                        |
| Field notes                | 6   | 7   | 7   | Unchanged                                                                                                                                              |
| 404                        | 7   | 7   | 7   | Unchanged                                                                                                                                              |
| Wisp placement             | 7   | 8.5 | 9   | The brand moment now lands at every desktop width (+). On phone the full stop, the card edges and the Kuno title are unchanged                         |
| Ambient motes              | 4   | 7.5 | 7.5 | Unchanged                                                                                                                                              |
| Light theme                | 6   | 7   | 7   | Unchanged                                                                                                                                              |
| Phone layouts              | 6   | 9   | 9   | Arrow keys match the layout (+, keyboard only)                                                                                                         |
| Typography                 | 7   | 9   | 9   | Unchanged. The mono uppercase leftovers remain                                                                                                         |
| Motion                     | n/a | 9.5 | 9.5 | Unchanged                                                                                                                                              |

## Regressions and claims that did not hold

1. **"A heading's line-end perch measures the text, so Wisp settles beside 'layer.' at every desktop width": holds.** From 1024 to 2560 the gap between the period box's right edge and Wisp's left edge is a constant 19px, and Wisp's bottom is 6 to 9px above the line box's bottom. At 1366x768 it moved about 70px to the left, from a float in the gutter to just after the "r".
2. **"On phones the layer tabs' arrow keys follow the column layout": holds, with an edge quirk.** Up and Down follow the columns, Left and Right cross between columns on the same row, and Home and End work at 320, 390 and 430. In the edge columns, Right and Left clamp to the end or start of the whole list instead of doing nothing. Security Right goes to Release, Infrastructure Right goes to Release, and Data Left goes to Interface. A sideways key then moves focus vertically, which is a small surprise for keyboard users.
3. No visual regressions. Phone Wisp rests (hero, home 1800 and 3600, /links, Kuno) have the same coordinates as in R17.

## What stands between this and a 10, ranked

1. **Wisp as the phone full stop (design).** At 320, 390 and 430, rest right after "layer", the way the desktop now does. It has not moved in six rounds, and desktop has just shown it can be done.
2. **Title perches on detail pages (design).** On Kuno, rest after "Kuno" on phone and on desktop. Today it floats at the status-line spot or at the far right edge.
3. **Live stats freshness (content).** The October figures (79,185 downloads, 302 stars, Oct 19 to 25) are now more than two months old.
4. **Card edges in Wisp's fallback (design).** Wisp still sits on the Kuno card's top border at home 1800 on phone and still crosses the Threads card on /links 1400. Give text-adjacent perches, such as the "What I care about" eyebrow, priority over an edge peek.
5. **The trace card cut off at 1366x768 (design).** Shorten the card, or drop the trace rows, under 800px tall. This is now the main flaw in the laptop hero.
6. **Mono uppercase leftovers and the glowing story cards (design).** Flatten the glow and keep the motion.
7. **Edge-column arrow keys on the phone tabs (design, small).** Make Right in the right column and Left in the left column do nothing, or wrap on the same row, not clamp to the ends of the list.
8. **Timing tokens for fade-in, rise-in and Wisp's keyframes, with a repo-policy guard (design).**
9. **"Email me" hover, the nav dock dots, the light-theme borders and the Wisp halo (design).** In dark, the hero halo's sparkles crowd the full stop.
10. **One subtitle grammar on the Kuno anatomy (content), and the owner choices (Kuno peek, contact pill, palette, a single CTA on field notes and 404) (content/owner).**

The headline's full stop finally works on every desktop. Items 1, 2 and 4 bring the same discipline to phones and detail pages, and they are worth about 0.3. Fresh content and the polish tail cover the rest.
