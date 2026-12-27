# Creative director review, round 19

## Overall: 9.4 / 10 (R1 6.5, R4 7.9, R5 8.0, R6 8.1, R7 8.2, R8 8.4, R9 8.5, R10 8.7, R11 8.6, R12 8.7, R13 8.9, R14 8.9, R15 9.0, R16 9.1, R17 9.2, R18 9.3)

Both claims hold. The heading fix does more than its description says, because it also clears two fallback problems I had listed separately. **Heading line-end perches: hold across the site.** At 1366x768 after a 6s settle, Wisp now rests 21px after the last word of the title on /work/kuno ("Kuno", body 330 to 388), /work ("experimenting.", 939 to 997) and /story ("engineer.", 674 to 732). In R18 Wisp floated at the far right edge (x 1286) on both /work and /work/kuno. On a 390 phone it rests 19px after "Kuno" (134 to 186, y 142 to 194, bottom 5px above the word's). In R18 it sat at the status-line spot, 203px away. In the after stills it does the same after "This trail ends here." on 404 in both phone and desktop sizes, after "Sohel Islam Imran" on the phone résumé, and after "Curious about the layer below." on phone home. Two problems from my R18 list are gone because of this. At home 1800 on phone, Wisp no longer sits on the Kuno card's top border. It now rests after "Work I've shipped." (301 to 353, y 35 to 87). The edge peek against "computer" in the phone Background section is also gone. The detail page now opens like the home page on desktop: a title, then its living full stop. **Phone tab sideways keys: hold.** At 320, 390 and 430, Right in the right column and Left in the left column now do nothing (Security Right stays on Security, Data Left stays on Data). Inner-column moves still cross the row (Interface Right goes to Security, Infrastructure Left goes to API), and Up, Down, Home and End are unchanged. The desktop hero did not regress. The gap is 21px instead of 19px at every width from 1024 to 2560, and the vertical offset is unchanged. One irony remains. On phones Wisp now finishes almost every heading, but not the one that matters most. At 390 it still rests by the status line (319 to 371, y 103, identical for three rounds), and at 320 it still sits below and right of "layer", against the paragraph. Also unchanged: the peek over the Threads card on /links 1400, the trace card cut off at 1366x768, and the October stats.

## Ratings

| Item                       | R1  | R18 | R19 | Note                                                                                                                                  |
| -------------------------- | --- | --- | --- | ------------------------------------------------------------------------------------------------------------------------------------- |
| Home hero                  | 7   | 9.5 | 9.5 | Desktop full stop holds (21px gap at every width). On phone it still rests by the status line at 390 and against the paragraph at 320 |
| Layer stack + trace        | 6   | 9.5 | 9.5 | Sideways keys on the phone edge columns now stop (+). The trace card is still cut off at 1366x768                                     |
| Glance bento               | 5   | 7.5 | 7.5 | Unchanged                                                                                                                             |
| Open source tile           | n/a | 8   | 8   | Stats still dated October (content)                                                                                                   |
| Selected work cards        | 6   | 9.5 | 9.5 | Wisp is off the Kuno card's border at home 1800 on phone and rests after "Work I've shipped." (+)                                     |
| Career path                | 6   | 9   | 9   | Unchanged                                                                                                                             |
| "What a feature stands on" | 5   | 8.5 | 8.5 | Unchanged                                                                                                                             |
| Testimonial                | 8   | 8.5 | 8.5 | Unchanged                                                                                                                             |
| Background                 | 6   | 8.5 | 9   | On phone, Wisp rests after "the layer below." The edge peek against "computer" is gone (+)                                            |
| Contact                    | 7   | 7.5 | 7.5 | Unchanged                                                                                                                             |
| Footer name                | 4   | 7.5 | 7.5 | Unchanged                                                                                                                             |
| Nav dock                   | 7   | 7   | 7   | Both blue dots remain                                                                                                                 |
| Command palette            | 8   | 8   | 8   | Unchanged                                                                                                                             |
| Buttons                    | 6   | 7   | 7   | "Email me" hover is still nearly invisible                                                                                            |
| Work index                 | 6   | 8.5 | 9   | Wisp is the full stop of "still experimenting." (+)                                                                                   |
| Project detail             | 6   | 8.5 | 9   | Wisp rests after "Kuno" on phone and desktop (+)                                                                                      |
| Story                      | 6   | 8.5 | 9   | Wisp rests after "lead engineer." and clears the portrait stack (+)                                                                   |
| Résumé                     | 7   | 9   | 9   | Phone rests after the name. Desktop still uses the right gutter by the paper's edge, which is clean but not a perch                   |
| Links                      | 7   | 7.5 | 7.5 | Desktop rests on the "Good places to start" eyebrow (fine). The peek still crosses the Threads card on phone at 1400                  |
| Field notes                | 6   | 7   | 7   | Unchanged                                                                                                                             |
| 404                        | 7   | 7   | 7.5 | Wisp completes "ends here." on phone and desktop. It is the most charming rest on the site (+)                                        |
| Wisp placement             | 7   | 9   | 9.5 | Heading ends work site-wide (+). The phone home full stop and the /links card peek remain                                             |
| Ambient motes              | 4   | 7.5 | 7.5 | Unchanged                                                                                                                             |
| Light theme                | 6   | 7   | 7   | Unchanged                                                                                                                             |
| Phone layouts              | 6   | 9   | 9   | Tab keys are now right (+, keyboard only)                                                                                             |
| Typography                 | 7   | 9   | 9   | Unchanged. The mono uppercase leftovers remain                                                                                        |
| Motion                     | n/a | 9.5 | 9.5 | Unchanged                                                                                                                             |

## Regressions and claims that did not hold

1. **"Heading line-end perches clear their line, so Wisp rests at the end of headings, including after 'Kuno'": holds.** Kuno has a 19px gap on phone and 21px on desktop. /work, /story and 404 rest at the end of the heading. Home 1800 and Background on phone moved from card or edge peeks to heading ends.
2. **"On phones the layer tabs' sideways keys stop at the column edge": holds** at 320, 390 and 430. Moves inside a column and Home and End are unaffected. Desktop keys are unchanged.
3. No visual regressions. Every R18 to R19 still differs only where Wisp, its halo and the motes are drawn. The desktop hero gap went from 19 to 21px, which is not visible.

## What stands between this and a 10, ranked

1. **Wisp as the phone home full stop (design).** Every other phone heading now gets its line-end perch, but the hero's "layer" does not. At 390 Wisp rests by the status line, and at 320 it rests against the paragraph. This has not moved in seven rounds, and it is the brand moment.
2. **Live stats freshness (content).** The October figures (79,185 downloads, 302 stars, Oct 19 to 25) are now more than two months old. The résumé says "Updated December 16, 2026".
3. **The /links card peek on phone (design).** At 1400 Wisp still crosses the Threads card's right edge. Give a heading or eyebrow perch priority here, the same way home 1800 now does.
4. **The trace card cut off at 1366x768 (design).** Shorten the card, or drop the trace rows, under 800px tall.
5. **Mono uppercase leftovers and the glowing story cards (design).** Flatten the glow and keep the motion.
6. **Timing tokens for fade-in, rise-in and Wisp's keyframes, with a repo-policy guard (design).**
7. **A desktop résumé perch (design, small).** Rest after "Sohel Islam Imran", as the phone already does, not in the right gutter.
8. **"Email me" hover, the nav dock dots, the light-theme borders and the Wisp halo (design).** In dark, the halo's sparkles still crowd the full stop.
9. **One subtitle grammar on the Kuno anatomy (content), and the owner choices (Kuno peek, contact pill, palette, a single CTA on field notes and 404) (content/owner).**

Wisp now reads as punctuation across the whole site, on every page and at every size except the phone home hero. That one rest and fresh stats are worth most of the remaining 0.6. The rest is polish.
