# Creative director review, round 13

## Overall: 8.9 / 10 (R1 6.5, R4 7.9, R5 8.0, R6 8.1, R7 8.2, R8 8.4, R9 8.5, R10 8.7, R11 8.6, R12 8.7)

This round fixes the phone headline. At every width I measured (320, 344, 360, 375, 390, 412 and 430) it is the same even set: "I build products / end to end, secure / at every layer". No word sits alone on a line, and 320 no longer breaks "I build / products end". The desktop set ("…end to end, / secure at every layer") is unchanged at 1024 and 1440, and Wisp still rests after "layer" at mid-height. That was the top item last round, and it is the first thing most visitors on a phone see. So it moves the score more than its size would suggest. The other two claims are about motion, and one holds only in part. Under reduced motion Wisp keeps one face for at least 15 seconds with no input, and its colour stays put. With motion on, in the same window it smiles and warms to gold. That holds. Posters now start paused and loop only when at least 60% is in view. Paused, they show a finished frame, not a blank one. But "a phone shows one looping poster at a time" is not true. At 390x844 a poster is 207px tall, so two whole posters often fit on screen. On /work, two played at once at most scroll positions I sampled (600, 1200, 2400, 3000, 3600, 4800, 5700). On the home page, two played at 2100 and 2700. The partly visible ones are now paused, which helps. The rule cuts the motion but does not make it one at a time. Nothing else changed. On phone, Wisp still rests by the byline and status line, at 289,103 on a 360 screen and 319,103 on a 390 screen, not at the full stop. Only on a 320 screen does it come close, sitting just under "layer". The phone rests on the Now tile, the Kuno layer section, Links and the work index are pixel for pixel the same as R12. On the work index it still hangs half past the right edge by "Visit site". Net: the most important phone fix is in, and with it this is the best round so far. What remains is mostly where Wisp rests on phone, plus layouts that were shrunk from desktop rather than designed for phone.

## Ratings

| Item                       | R1  | R12 | R13 | Note                                                                                                                                        |
| -------------------------- | --- | --- | --- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| Home hero                  | 7   | 8.5 | 9   | An even three-line set from 320 to 430, and desktop holds. On phone Wisp still rests by the byline, not as the full stop (only 320 is near) |
| Layer stack + trace        | 6   | 8   | 8   | Unchanged. The card's bottom edge is still clipped by a few px at 1366x768. The tour finish is still untouched                              |
| Glance bento               | 5   | 7.5 | 7.5 | On the Now tile, Wisp is still on the card's right border by the /settings/team mock                                                        |
| Open source tile           | n/a | 8   | 8   | Stats still dated October (content)                                                                                                         |
| Selected work cards        | 6   | 9   | 9   | Posters now loop only when mostly in view, with a clean paused frame. Two still loop together on phone                                      |
| Career path                | 6   | 9   | 9   | Unchanged                                                                                                                                   |
| "What a feature stands on" | 5   | 7.5 | 7.5 | Still 2-up on phone                                                                                                                         |
| Testimonial                | 8   | 8.5 | 8.5 | Unchanged                                                                                                                                   |
| Background                 | 6   | 8.5 | 8.5 | Unchanged                                                                                                                                   |
| Contact                    | 7   | 7.5 | 7.5 | Unchanged                                                                                                                                   |
| Footer name                | 4   | 7.5 | 7.5 | Unchanged                                                                                                                                   |
| Nav dock                   | 7   | 7   | 7   | Both blue dots remain                                                                                                                       |
| Command palette            | 8   | 8   | 8   | Unchanged                                                                                                                                   |
| Buttons                    | 6   | 7   | 7   | "Email me" hover is still nearly invisible                                                                                                  |
| Work index                 | 6   | 8.5 | 8.5 | Posters are calmer. On phone Wisp still rests half off the right edge at "Visit site"                                                       |
| Project detail             | 6   | 8.5 | 8.5 | Unchanged. On phone Kuno rests by the "Which layers I worked on" heading                                                                    |
| Story                      | 6   | 8.5 | 8.5 | Unchanged. The glowing chapter cards and the mono eyebrows remain                                                                           |
| Résumé                     | 7   | 9   | 9   | Unchanged                                                                                                                                   |
| Links                      | 7   | 7   | 7   | Unchanged. On phone Wisp floats by "Good places to start", crowding the LinkedIn tile's ↗                                                   |
| Field notes                | 6   | 7   | 7   | Unchanged                                                                                                                                   |
| 404                        | 7   | 7   | 7   | Unchanged                                                                                                                                   |
| Wisp placement             | 7   | 8.5 | 8.5 | Desktop is clean. On phone it is still not the full stop, and the card-edge rests are unchanged                                             |
| Ambient motes              | 4   | 7.5 | 7.5 | Unchanged                                                                                                                                   |
| Light theme                | 6   | 7   | 7   | Unchanged. The 320 and 360 light heroes read cleanly                                                                                        |
| Phone layouts              | 6   | 7.5 | 8   | The headline is right at every phone width. The pillars are still 2-up, and the Wisp rests are still on card edges                          |
| Typography                 | 7   | 8.5 | 9   | The headline is set well from 320 to 1536. The mono uppercase leftovers remain                                                              |
| Motion                     | n/a | 8.5 | 8.5 | All animation kept. Reduced-motion Wisp is calm now (a real gain). Posters still play two at a time on phone. Literal timings remain        |

## Regressions and claims that did not hold

1. **"Phone headline is three even lines from 320 to 430px": holds.** I checked 320, 344, 360, 375, 390, 412 and 430. All read "I build products / end to end, secure / at every layer".
2. **"A phone shows one looping poster at a time": does not hold.** Posters start paused (`data-paused` in the markup) and need 60% in view to play, and partly visible ones now stop. But at 390x844 two 207px posters often fit fully on screen. On /work both play at most scroll stops I sampled, and on home at 2100 and 2700. To make it one at a time, pick the single poster nearest the centre of the viewport, or the most visible one, and play only that.
3. **"Under reduced motion Wisp changes expression only after input and its colour eases over seconds": holds.** I sampled 15 s at 1 s steps with no input. The reduced-motion face and colour stayed the same. With motion on, the same window showed a smile and a gold warm-up. The dev hooks are not exposed on this build, so I checked this visually, not through `__wisp.state()`.
4. **No regressions.** The phone and desktop stills match R12 everywhere except the hero line breaks.

## What stands between this and a 10, ranked

1. **Wisp as the phone full stop (design).** At 344 to 412 it rests at y≈103 by the status line. After "layer" there is room on all of these widths (the line ends at about x≈260 on a 360 screen). It is the single idea of the brand, and a phone visitor never sees it.
2. **Wisp on phone, last mile (design).** The work index (half off the right edge at "Visit site"), the Now tile border, Links (on the LinkedIn ↗), and the pillar columns. When it rests in a card it belongs inside the padding, never on the border or past the viewport edge.
3. **One poster at a time on phone, for real (design).** Pick the single most visible poster and play only that, so the claim matches what you see. Keep the loops.
4. **Pillars on phone (design).** A single column or a 6-up strip, not a 2x3 grid.
5. **Tour finish (design).** Crossfade with no zero-opacity beat, come to rest on the whole stack, and make the header button the Play control.
6. **Mono uppercase leftovers and the glowing story cards (design).** Flatten the glow and keep the motion.
7. **Timing tokens for fade-in, rise-in and Wisp's keyframes, with a repo-policy guard (design).**
8. **Live stats freshness (content).** The October figures are close to three months old.
9. **"Email me" hover, the nav dock dots, the light-theme borders, the Wisp halo, and the 1366x768 trace-card clip (design).**
10. **The work index peek on phone, and the owner choices (Kuno peek, contact pill, palette, a single CTA on field notes and 404) (content/owner).**

Items 1 and 2 take this to about 9.2. Items 3 to 5 take it to about 9.5. A 10 still needs phone layouts designed for phone, a finished tour and fresh content.
