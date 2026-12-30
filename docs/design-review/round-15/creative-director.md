# Creative director review, round 15

## Overall: 9.0 / 10 (R1 6.5, R4 7.9, R5 8.0, R6 8.1, R7 8.2, R8 8.4, R9 8.5, R10 8.7, R11 8.6, R12 8.7, R13 8.9, R14 8.9)

Two of the three claims hold, and they close items I raised last round. The third does not change what a phone visitor sees. **Pillars: holds.** On phones, "What a feature stands on" now lists its six supports (Saving, Migrations, Security, Privacy, Mobile, Rollback) as one column of full-width rows with a title, a one-line subtitle and an arrow. At 390 it reads like a calm checklist instead of a cramped 2x3 grid, and at 700px and up it goes back to a strip. **Tour: mostly holds.** At 1440 the automatic stack tour goes Interface, API, Data, Security, Infrastructure, Release, then returns to Interface at about 14s and stays there. That fixes the tour stopping on Release. The crossfade is shorter, but it is still fade-out-then-fade-in rather than an overlap. In each change both panels sit at zero opacity for about 80 to 170ms (at 5.6 to 5.7, 7.3 to 7.4 and 10.7 to 10.8s). You can see the blink if you look for it. **Wisp 8px from the edge: does not hold where it shows.** On phone at 390, card-top and card-side rests still put Wisp's body at x 346 to 398. That is 8px past the viewport, not 8px inside it, and the visible drop touches the edge. Side-by-side with the R14 stills, the Medium row on Links (Wisp still sits on the ↗), the expo-in-app-updates card on /work, and the Tilleli card on home look essentially the same as last round. The phone hero is also unchanged. At 375 and 390 Wisp rests by the status line, at 430 it sits against "secure", and at 320 it sits under "layer". It is never the full stop after "layer". Desktop is unchanged and still clean. Net: phone structure is better, while Wisp on phone, the brand's one idea, has not moved in three rounds.

## Ratings

| Item                       | R1  | R14 | R15 | Note                                                                                                                                                |
| -------------------------- | --- | --- | --- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| Home hero                  | 7   | 9   | 9   | Unchanged. On phone Wisp is by the status line (375, 390), against "secure" (430), or under "layer" (320). It is never after "layer"                |
| Layer stack + trace        | 6   | 8   | 8.5 | The tour now comes home to Interface (+). There is still a zero-opacity beat of about 0.1s at each change, and the stack controls stay 2x3 on phone |
| Glance bento               | 5   | 7.5 | 7.5 | Unchanged. Wisp is still on the tiles' top-right border at the viewport edge                                                                        |
| Open source tile           | n/a | 8   | 8   | Stats still dated October (content)                                                                                                                 |
| Selected work cards        | 6   | 9.5 | 9.5 | One poster at a time holds. On phone Wisp still touches the edge beside Tilleli                                                                     |
| Career path                | 6   | 9   | 9   | Unchanged                                                                                                                                           |
| "What a feature stands on" | 5   | 7.5 | 8.5 | One column of full-width rows on phone, so it reads as a list. Wisp sits on the "Your product" illustration's last column, which is a little busy   |
| Testimonial                | 8   | 8.5 | 8.5 | Unchanged                                                                                                                                           |
| Background                 | 6   | 8.5 | 8.5 | Unchanged                                                                                                                                           |
| Contact                    | 7   | 7.5 | 7.5 | Unchanged                                                                                                                                           |
| Footer name                | 4   | 7.5 | 7.5 | Unchanged                                                                                                                                           |
| Nav dock                   | 7   | 7   | 7   | Both blue dots remain                                                                                                                               |
| Command palette            | 8   | 8   | 8   | Unchanged                                                                                                                                           |
| Buttons                    | 6   | 7   | 7   | "Email me" hover is still nearly invisible                                                                                                          |
| Work index                 | 6   | 8.5 | 8.5 | On phone Wisp still touches the edge by the expo card                                                                                               |
| Project detail             | 6   | 8.5 | 8.5 | On phone Kuno, Wisp still rests at the status-line spot (319,202), not after the title                                                              |
| Story                      | 6   | 8.5 | 8.5 | Unchanged                                                                                                                                           |
| Résumé                     | 7   | 9   | 9   | Unchanged                                                                                                                                           |
| Links                      | 7   | 7   | 7   | On phone Wisp is still on the Medium row's ↗ at the edge. On the Threads row it overlaps the ↗ too                                                  |
| Field notes                | 6   | 7   | 7   | Unchanged                                                                                                                                           |
| 404                        | 7   | 7   | 7   | Unchanged                                                                                                                                           |
| Wisp placement             | 7   | 8   | 8   | Desktop is clean. On phone the edge clamp has no visible effect, and Wisp is still not the full stop                                                |
| Ambient motes              | 4   | 7.5 | 7.5 | Unchanged                                                                                                                                           |
| Light theme                | 6   | 7   | 7   | Unchanged                                                                                                                                           |
| Phone layouts              | 6   | 8   | 8.5 | The pillars are a single column now (+). The stack controls are still 2x3, and Wisp is at the edge on four screens                                  |
| Typography                 | 7   | 9   | 9   | Unchanged. The mono uppercase leftovers remain                                                                                                      |
| Motion                     | n/a | 9   | 9   | The tour ends where it began. The crossfade blink remains, as do the literal timings                                                                |

## Regressions and claims that did not hold

1. **"Pillar controls are one column on phones": holds** at every phone width I checked. The rows switch back to a strip from about 640px.
2. **"The automatic stack tour ends back on Interface and panels crossfade with a shorter gap": the first part holds, the second only partly.** The tour returns to Interface at about 14s and stops there. The gap is shorter, but the outgoing panel still reaches 0 before the incoming one starts. That leaves an empty frame of about 80 to 170ms at all six changes. Overlap the two fades instead (outgoing 1 to 0 while incoming 0 to 1), with no frame where both are at 0.
3. **"Wisp's card-top spots and heading line ends keep 8px from the window edge": does not hold where it shows.** The code clamps the rest point, but the measured body box is still x 346 to 398 on a 390 screen at home y=2400 (after a 9s settle), and the same on /work at y=700 and 1400 and on /links at y=700 and 1400. Compared with the R14 stills, the drop has not moved off the edge. Either the clamp is not applied to these rests, or the radius it uses is smaller than the rendered body plus halo. Clamp the rendered bounding box: right edge at most innerWidth minus 16.
4. No new regressions.

## What stands between this and a 10, ranked

1. **Wisp as the phone full stop (design).** On every phone width, rest right after "layer". Line three ends well short of the edge at every width. Fall back to the status line only when that line cannot fit it. This is still the biggest gap, and it has not moved in three rounds.
2. **Keep Wisp inside the frame on phone (design).** Clamp the rendered body and halo to at least 16px inside the viewport, and keep it off card borders and the ↗ icons: work cards, the Tilleli and expo cards, Links (Medium and Threads), the Now tile and the Remote work tile. This round's claim did not change the pixels.
3. **Title perches on detail pages (design).** On Kuno, rest after "Kuno", not at the status-line spot.
4. **A true crossfade in the stack tour (design).** No zero-opacity frame. Also make the stack's six layer controls a single row or column on phone instead of 2x3, matching the pillars.
5. **Mono uppercase leftovers and the glowing story cards (design).** Flatten the glow and keep the motion.
6. **Timing tokens for fade-in, rise-in and Wisp's keyframes, with a repo-policy guard (design).**
7. **Live stats freshness (content).** The October figures (79,185 downloads, 302 stars, Oct 19 to 25) are now over two months old.
8. **"Email me" hover, the nav dock dots, the light-theme borders, the Wisp halo, and the 1366x768 trace-card clip (design).**
9. **Wisp on the "Your product" illustration in the pillars section (design).** Rest beside the heading or above the card, not on the last pillar.
10. **The work index peek on phone, and the owner choices (Kuno peek, contact pill, palette, a single CTA on field notes and 404) (content/owner).**

Items 1 to 3 take this to about 9.4. Item 4 and the stack controls take it to about 9.5. A 10 still needs Wisp to be the full stop on phone, a seamless tour and fresh content.
