# Creative director review, round 16

## Overall: 9.1 / 10 (R1 6.5, R4 7.9, R5 8.0, R6 8.1, R7 8.2, R8 8.4, R9 8.5, R10 8.7, R11 8.6, R12 8.7, R13 8.9, R14 8.9, R15 9.0)

All five claims hold, and one goes further than it says. **Stack crossfade: holds, and it is now a real crossfade.** I sampled every animation frame of the 1440 tour for 15s. No frame has all six panels below 5% opacity, and the outgoing and incoming panels overlap. The blink I flagged in R15 is gone. The tour still goes Interface, API, Data, Security, Infrastructure, Release and back to Interface at about 14s. **Wisp's phone peek: holds.** On a 390 screen the body now rests at x 358 to 410, so about 20 of its 52px are past the edge. It reads as a deliberate peek from the window's side, not as a drop that slid into the edge by accident. That fixes how it looks beside Tilleli, on /work, and on the Threads row of /links. **Pillar controls from 768px: holds.** At 768 and 820 the six supports are a 3x2 grid of 230 to 246px cells, and each title and subtitle fits on one line without clipping. At 700 they are 2x3, and at 1024 they are one row. **Hero on short laptops: holds.** At 1366x768 and 1280x720 the headline, intro and all three CTAs fit above the fold (CTA bottom at about 698 and 693px). At 1440x900 the hero keeps its looser rhythm. **Kuno anatomy: holds.** API now says "In 2 highlights" and Release says "In 1 highlight". The other four say "Built with X". Mixing the two kinds of subtitle is a small inconsistency, but every row now carries information. The large items have not moved: on phone, Wisp is still never the full stop after "layer". It rests by the status line at 375 and 390 and under "layer" at 320. On Kuno on phone it rests at the status-line spot. The stack's six controls are still 2x3 on phone. The trace card still runs off the bottom at 1366x768. The October stats are now over two months old.

## Ratings

| Item                       | R1  | R15 | R16 | Note                                                                                                                                                                     |
| -------------------------- | --- | --- | --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Home hero                  | 7   | 9   | 9   | Laptop spacing at 768 and 720 tall works (+). On phone Wisp is still by the status line (375, 390) or under "layer" (320). It is never the full stop                     |
| Layer stack + trace        | 6   | 8.5 | 9   | True overlapping crossfade, with no empty frame (+). The six controls are still 2x3 on phone. The trace card is clipped at 1366x768                                      |
| Glance bento               | 5   | 7.5 | 7.5 | Unchanged                                                                                                                                                                |
| Open source tile           | n/a | 8   | 8   | Stats still dated October (content)                                                                                                                                      |
| Selected work cards        | 6   | 9.5 | 9.5 | Wisp beside Tilleli now reads as a peek from the edge, not a collision                                                                                                   |
| Career path                | 6   | 9   | 9   | Unchanged                                                                                                                                                                |
| "What a feature stands on" | 5   | 8.5 | 8.5 | Tablet is a clean 3x2 now. On phone it is still one column. Wisp on the "Your product" illustration is unresolved on phone                                               |
| Testimonial                | 8   | 8.5 | 8.5 | Unchanged                                                                                                                                                                |
| Background                 | 6   | 8.5 | 8.5 | Unchanged                                                                                                                                                                |
| Contact                    | 7   | 7.5 | 7.5 | Unchanged                                                                                                                                                                |
| Footer name                | 4   | 7.5 | 7.5 | Unchanged                                                                                                                                                                |
| Nav dock                   | 7   | 7   | 7   | Both blue dots remain                                                                                                                                                    |
| Command palette            | 8   | 8   | 8   | Unchanged                                                                                                                                                                |
| Buttons                    | 6   | 7   | 7   | "Email me" hover is still nearly invisible                                                                                                                               |
| Work index                 | 6   | 8.5 | 8.5 | The peek by the expo card reads as intended                                                                                                                              |
| Project detail             | 6   | 8.5 | 8.5 | Every anatomy row now says something (+). "Built with" and "In N highlights" are two kinds of subtitle. On phone Wisp still perches at the status line, not after "Kuno" |
| Story                      | 6   | 8.5 | 8.5 | Unchanged                                                                                                                                                                |
| Résumé                     | 7   | 9   | 9   | Unchanged                                                                                                                                                                |
| Links                      | 7   | 7   | 7.5 | Wisp now peeks past the Threads card's right edge instead of sitting on the ↗ (+). It still crosses the card border                                                      |
| Field notes                | 6   | 7   | 7   | Unchanged                                                                                                                                                                |
| 404                        | 7   | 7   | 7   | Unchanged                                                                                                                                                                |
| Wisp placement             | 7   | 8   | 8.5 | The phone fallback peek is legible and deliberate (+). The hero full stop on phone is still missing                                                                      |
| Ambient motes              | 4   | 7.5 | 7.5 | Unchanged                                                                                                                                                                |
| Light theme                | 6   | 7   | 7   | Unchanged                                                                                                                                                                |
| Phone layouts              | 6   | 8.5 | 8.5 | Pillars are fine. The stack controls are still 2x3                                                                                                                       |
| Typography                 | 7   | 9   | 9   | Unchanged. The mono uppercase leftovers remain                                                                                                                           |
| Motion                     | n/a | 9   | 9.5 | The tour is seamless now (+). The literal timings remain                                                                                                                 |

## Regressions and claims that did not hold

1. **"Pillar controls use three columns from 768px": holds.** At 768 the cells are 3x 230x67 and at 820 they are 3x 246x67, with no text overflow. At 700 they are 2x3, and at 1024 they are a single row of six.
2. **"Stack panels crossfade with a shorter gap": holds, and better than claimed.** An in-page requestAnimationFrame log over 15s found no zero-opacity frame and caught an overlap. The R15 blink is gone.
3. **"Wisp's last-resort phone peek hides about half of it": holds, at about 40%.** On 390 the body is x 358 to 410 at home y 2400 to 4200, on /work at 700 and 1400, and on /links at 1400. It reads as a peek. On /links it still crosses the Threads card's right border.
4. **"Hero tightens on laptop windows under 800px tall": holds.** At 1366x768 the h1 is at 293 to 460 and the CTAs end at 698. At 1440x900 the h1 is at 327 to 503. The trace card on the right still runs past the bottom edge at 768.
5. **"Kuno layers without tags say how many highlights cover them": holds.** It shows "In 2 highlights" (API) and "In 1 highlight" (Release).
6. No new regressions.

## What stands between this and a 10, ranked

1. **Wisp as the phone full stop (design).** At every phone width, rest right after "layer". Line three ends well short of the edge at every width. This is the brand's one idea, and it has not moved in four rounds. The peek is now a good fallback, so the hero has no excuse.
2. **Title perches on detail pages (design).** On Kuno on phone, rest after "Kuno", not at the status-line spot.
3. **Stack controls on phone (design).** The six layer controls are still 2x3. Match the pillars: one column, or one scrolling row.
4. **Live stats freshness (content).** The October figures (79,185 downloads, 302 stars, Oct 19 to 25) are over two months old.
5. **Mono uppercase leftovers and the glowing story cards (design).** Flatten the glow and keep the motion.
6. **The trace card clip at 1366x768 (design).** The hero now fits, but the card on the right is still cut at the fold. Shorten the card, or drop the trace rows, under 800px tall.
7. **Timing tokens for fade-in, rise-in and Wisp's keyframes, with a repo-policy guard (design).**
8. **"Email me" hover, the nav dock dots, the light-theme borders and the Wisp halo (design).**
9. **Wisp on the "Your product" illustration on phone, and the peek crossing the Threads card on /links (design).** Peek in the gutter, not over a card border.
10. **One subtitle grammar on the Kuno anatomy (content), and the owner choices (Kuno peek, contact pill, palette, a single CTA on field notes and 404) (content/owner).**

Items 1 to 3 take this to about 9.4 or 9.5. A 10 still needs Wisp to be the full stop on phone, fresh content and the last polish items.
