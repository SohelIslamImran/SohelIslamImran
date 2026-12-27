# Creative director review, round 14

## Overall: 8.9 / 10 (R1 6.5, R4 7.9, R5 8.0, R6 8.1, R7 8.2, R8 8.4, R9 8.5, R10 8.7, R11 8.6, R12 8.7, R13 8.9)

One of the three claims fixes a problem I raised last round. One is a small but real accessibility gain. The third does not help where it matters most, and on phone cards it makes things slightly worse. **Posters: holds.** I scrolled /work and home at 390x844 and /work at 1440x900 in 300px steps. Exactly one poster played at every stop, even when two were fully on screen (on /work at 600, 1200, 2400, 3000, 3600 and 4800, and on home at 2100 and 2700). The others showed their clean paused frame. On the desktop 2-up grid only one of each fully visible pair plays. That makes the work grid much calmer, all the loops are kept, and now the claim matches what you see. **Slider: holds.** The résumé year slider is 304x44 on a touch phone and 324x28 on desktop. **Heading perch: does not help the hero, and hurts the phone cards.** On the phone hero nothing moved. Wisp still rests by the status line at 360 (289,103), 375 (304,103), 390 (319,103) and 412 (341,103). At 430 it still sits jammed against "secure" on line two (x 359 to 411 on a 430 screen). At 320 it still sits just under "layer". It is never the full stop after "layer", even though line three ends at x≈242 to 279 with plenty of room. Elsewhere the tighter gap moves Wisp further toward the right edge. On the work index (expo-in-app-updates card) it now hangs further past the viewport edge. On Links (Medium row) it is clipped by the screen edge, on top of the ↗. On the Now tile and the Remote work tile it sits further out on the card's top-right border. The résumé "Lead Full Stack Engineer" perch is a bit closer to the heading, which is fine. The /work hero ("experimenting." followed by Wisp) is still the best example of the idea on phone. On Kuno, Wisp rests by the lede even though there is a whole empty line after "Kuno". Net: the motion is finally right, and the phone resting places are still the gap, now by a few more pixels.

## Ratings

| Item                       | R1  | R13 | R14 | Note                                                                                                                                                         |
| -------------------------- | --- | --- | --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Home hero                  | 7   | 9   | 9   | Set unchanged and still right from 320 to 1440. On phone Wisp is still by the byline (360 to 412), on "secure" (430), or under "layer" (320), never after it |
| Layer stack + trace        | 6   | 8   | 8   | Unchanged. The 1366x768 clip and the tour finish remain                                                                                                      |
| Glance bento               | 5   | 7.5 | 7.5 | On phone Wisp now sits further out on the Now tile's and the Remote work tile's top-right border                                                             |
| Open source tile           | n/a | 8   | 8   | Stats still dated October (content)                                                                                                                          |
| Selected work cards        | 6   | 9   | 9.5 | One poster plays at a time, the one nearest the middle. The others hold a clean paused frame. All loops kept                                                 |
| Career path                | 6   | 9   | 9   | Unchanged                                                                                                                                                    |
| "What a feature stands on" | 5   | 7.5 | 7.5 | Still 2-up on phone                                                                                                                                          |
| Testimonial                | 8   | 8.5 | 8.5 | Unchanged                                                                                                                                                    |
| Background                 | 6   | 8.5 | 8.5 | Unchanged                                                                                                                                                    |
| Contact                    | 7   | 7.5 | 7.5 | Unchanged                                                                                                                                                    |
| Footer name                | 4   | 7.5 | 7.5 | Unchanged                                                                                                                                                    |
| Nav dock                   | 7   | 7   | 7   | Both blue dots remain                                                                                                                                        |
| Command palette            | 8   | 8   | 8   | Unchanged                                                                                                                                                    |
| Buttons                    | 6   | 7   | 7   | "Email me" hover is still nearly invisible                                                                                                                   |
| Work index                 | 6   | 8.5 | 8.5 | Calmer grid (+). On phone Wisp now hangs further past the right edge by the expo card (−)                                                                    |
| Project detail             | 6   | 8.5 | 8.5 | On phone Kuno, Wisp rests by the lede, not after the one-word title                                                                                          |
| Story                      | 6   | 8.5 | 8.5 | Unchanged. The glowing chapter cards and the mono eyebrows remain                                                                                            |
| Résumé                     | 7   | 9   | 9   | 44px slider on touch. The role-heading perch sits a little tighter                                                                                           |
| Links                      | 7   | 7   | 7   | On phone Wisp is now clipped by the screen edge on the Medium row's ↗                                                                                        |
| Field notes                | 6   | 7   | 7   | Unchanged                                                                                                                                                    |
| 404                        | 7   | 7   | 7   | Unchanged                                                                                                                                                    |
| Wisp placement             | 7   | 8.5 | 8   | Desktop is clean. On phone it is still not the full stop, and the line-end change pushes card rests over the edge                                            |
| Ambient motes              | 4   | 7.5 | 7.5 | Unchanged                                                                                                                                                    |
| Light theme                | 6   | 7   | 7   | Unchanged                                                                                                                                                    |
| Phone layouts              | 6   | 8   | 8   | Posters are calm now. The pillars are still 2-up, and Wisp is at or past the edge on four screens                                                            |
| Typography                 | 7   | 9   | 9   | Unchanged. The mono uppercase leftovers remain                                                                                                               |
| Motion                     | n/a | 8.5 | 9   | One loop at a time on every page, and reduced motion is calm. Literal timings remain                                                                         |

## Regressions and claims that did not hold

1. **"Only the single most visible poster animates at a time on every page": holds.** One plays at every scroll stop on /work and home at 390 and on /work at 1440, including when two are fully visible.
2. **"A heading's line-end perch tightens its gap toward the window edge so it fits more often": does not hold where it matters, and causes a small regression.** The hero did not change at 320, 360, 375, 390, 412 or 430. Wisp is never placed after "layer". The tighter gap does move resting places toward the edge. Compared with the R13 stills, phone Wisp is now clipped by the viewport on Links (Medium row) and further past the edge on the work index. It is also further onto the card border on the Now and Remote work tiles. Clamp Wisp's whole body, halo included, to the content box: at least 16px from the viewport edge and inside a card's padding.
3. **"Résumé year slider is 44px tall on touch screens": holds.** It is 44px on a touch phone and 28px on desktop.

## What stands between this and a 10, ranked

1. **Wisp as the phone full stop (design).** On every phone width, rest right after "layer" (line three ends at x≈242 to 286, so there is room). Fall back to the status line only if that line cannot fit it. This is the brand's one idea, and a phone visitor still does not see it.
2. **Keep Wisp inside the frame on phone (design).** Never past the viewport edge and never on a card border: on the work index, Links (Medium ↗), the Now tile and the Remote work tile. This is worse by a few px this round.
3. **Title perches on detail pages (design).** On Kuno, rest after the title "Kuno", not by the lede.
4. **Pillars on phone (design).** A single column or a 6-up strip, not a 2x3 grid.
5. **Tour finish (design).** Crossfade with no zero-opacity beat, come to rest on the whole stack, and make the header button the Play control.
6. **Mono uppercase leftovers and the glowing story cards (design).** Flatten the glow and keep the motion.
7. **Timing tokens for fade-in, rise-in and Wisp's keyframes, with a repo-policy guard (design).**
8. **Live stats freshness (content).** The October figures are close to three months old.
9. **"Email me" hover, the nav dock dots, the light-theme borders, the Wisp halo, and the 1366x768 trace-card clip (design).**
10. **The work index peek on phone, and the owner choices (Kuno peek, contact pill, palette, a single CTA on field notes and 404) (content/owner).**

Items 1 to 3 take this to about 9.3. Items 4 and 5 take it to about 9.5. A 10 still needs phone layouts designed for phone, a finished tour and fresh content.
