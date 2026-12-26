# Round 6: UX + hiring manager review

## 1. Overall: 8.2 / 10 (R1 6.5, R3 7.5, R4 8.0, R5 8.1)

Would I reach out? Yes, as in R5. This round is quieter, not different. The hero tour now waits for the visitor, plays once and stops on "Release" with a clear "Replay request" button, which is the right resting state. The Story counters are gone (no "6 chapters", dates instead of 00-05 on the card stack). Plain-text dates on the Path and work cards read better than mono caps. None of this moves the first screen, which still leads with the slogan and a six-layer diagram, two controls and an eyebrow before a recruiter sees "lead engineer on a B2B platform". The trace card is still cut by the 1440x900 fold. The Résumé tile no longer counts roles, but "Now Lead Full Stack Engineer at Kuno" repeats the eyebrow 300px above it, so one problem has been swapped for another.

Verified live (127.0.0.1:4392, Playwright):

- Tour start: with no input the request starts at about 4.6 s after load. After a pointer move it starts in about 0.45 s. Confirmed.
- One pass: it steps about 0.75 s per layer, ends at about 10 s and shows "Replay request" and "Play the layer tour". Confirmed. Too fast to read each card's two-line copy, so the pass shows motion rather than content. Fine, since it stops on a readable card.
- Before the tour starts, the card's control is already labelled "Pause the layer tour" while nothing moves. Minor state mismatch.
- 44 px targets: trace button 143x44, Pull apart 109x44, Résumé skill chips 84x44 etc., Story handoff links 133x44 / 173x44 / 105x44 at 390 px. Confirmed.
- Four timing tokens: overstated. `src/styles` still has 220/240/260 ms on visible transitions (`capabilities.css:116,124`, `home.css:42,177`, `tailwind.css:1929`, `resume-links.css:28`, `story-notes.css:8`). It feels consistent anyway. This is a code-honesty point, not a visible flaw.
- Story depth-list hover numeral: no longer in `DepthRail.tsx`.

## 2. Ratings

| Item                        | R1  | R5  | R6  | Note                                                                                                                                                                                                        |
| --------------------------- | --- | --- | --- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Nav dock (desktop)          | 8   | 8   | 8   | Unchanged; progress hairline remains                                                                                                                                                                        |
| Nav dock (phone)            | 7   | 7   | 7   | Still 6 tabs                                                                                                                                                                                                |
| Home hero copy              | 7   | 7   | 7   | Unchanged (CMS)                                                                                                                                                                                             |
| Hero stack + trace card     | 5   | 6.5 | 7   | Waits, plays once, rests on Release with "Replay request". Eyebrow, two controls and log grid remain; card still cut by the fold                                                                            |
| Hero CTAs                   | 7   | 8.5 | 8.5 | Good                                                                                                                                                                                                        |
| Bento: Now card             | 7   | 7.5 | 7.5 | 4 bullets still repeat Path and Résumé                                                                                                                                                                      |
| Bento: Remote map           | 6   | 7   | 7   | Lower third still empty                                                                                                                                                                                     |
| Bento: expo-in-app-updates  | 8   | 8   | 8   | "79,185 · Oct 19-25, 2026", "302 · Oct 27, 2026" (CMS)                                                                                                                                                      |
| Work cards (home)           | 7   | 8.5 | 8.5 | Plain-text role/date line reads better. On phone it wraps to "· 2021 – Jan 2024" with an orphan dot at line start                                                                                           |
| Career path                 | 7   | 8   | 8   | Dates plain on the timeline, but the side-stack caption under the plate still says "BUGFIXERS · JUL 2021 - SEP 2021" in mono caps, so two date styles sit side by side. Lead role still not open by default |
| Feature pillars             | 4   | 6   | 6   | Flatter wrapper, same experience; owner keeps it                                                                                                                                                            |
| Testimonial                 | 8   | 9   | 9   | Unchanged                                                                                                                                                                                                   |
| Background                  | 6   | 6.5 | 6.5 | "2020 / 2026" pair still there                                                                                                                                                                              |
| Contact (home)              | 8   | 8.5 | 8.5 | Unchanged                                                                                                                                                                                                   |
| Contact strip (other pages) | 6   | 6.5 | 6.5 | Still a different design                                                                                                                                                                                    |
| Footer                      | 6   | 7.5 | 7.5 | Unchanged                                                                                                                                                                                                   |
| Command palette             | 8   | 8   | 8   | Unchanged                                                                                                                                                                                                   |
| Buttons                     | 6   | 8   | 8   | Phone Résumé "Copy email": label sits above its icon, off-centre (also in R5, I missed it)                                                                                                                  |
| Work index                  | 6   | 8   | 8   | Heading still display size                                                                                                                                                                                  |
| Project detail (Kuno)       | 7   | 8.5 | 8.5 | Six "In the highlights" lines remain; "Pick a layer…" hint box is overlapped by the bottom plate (also in R5)                                                                                               |
| Story                       | 7   | 8   | 8.5 | Counters gone: eyebrow "2020 to now", card stack shows dates, no hover numeral                                                                                                                              |
| Résumé                      | 7   | 7.5 | 7.5 | Count replaced with "Now Lead Full Stack Engineer at Kuno", which repeats the eyebrow and wraps to 3 lines on phone. Slider and chip counts remain                                                          |
| Links                       | 7   | 8   | 8   | Clean                                                                                                                                                                                                       |
| Field notes                 | 3   | 5   | 5   | Still in nav (owner)                                                                                                                                                                                        |
| 404                         | 7   | 7   | 7   | Unchanged                                                                                                                                                                                                   |
| Phone layouts               | 6   | 7.5 | 7.5 | 44 px targets help. Story chapter headers still list 5 layers under every title                                                                                                                             |
| Wisp                        | 7   | 8.5 | 8.5 | Unchanged, still charming; reduced-motion rate not visible in stills                                                                                                                                        |

## 3. Regressions

- Résumé header tile (minor): "Now Lead Full Stack Engineer at Kuno" duplicates the "LEAD FULL STACK ENGINEER · KUNO" eyebrow and the hero summary. At 390 px it takes 3 lines in a half-width tile (56 px tall vs 38 px before).
- Path date styles (minor): plain dates on the timeline, mono caps on the side-stack caption next to it.
- Not regressions, found this round: the phone Résumé "Copy email" misalignment and the Kuno layer-map hint overlap were both already in R5.

## 4. What still stands between this and a 10 (ranked)

1. **Hero order** (CMS + design). Role first: "Lead full-stack engineer at Kuno, a B2B learning platform. Remote since 2021." Slogan second. Then bring the trace card above the 1440x900 fold by dropping the "Stack trace · one request, six layers" eyebrow and the log grid. Copy is CMS; layout is design and reverses an owner choice.
2. **Résumé header tile** (design). Use "Remote since 2021" or drop the detail line rather than repeating the role. Drop the chip counts (React 4, TypeScript 5…). Remove the year slider (owner choice).
3. **Phone polish** (design). Centre the Résumé "Copy email" button content. Keep the middot from starting a line in work-card meta (put it with the preceding text or use a line break). Story chapter headers should show only the layers that chapter adds.
4. **expo-in-app-updates figures** (CMS). "79k npm downloads last week", "302 GitHub stars", with no dated ranges, on home and Résumé.
5. **Path** (design). Plain dates on the side-stack caption too. Drop the side stack or open the Lead role by default.
6. **Kuno layer map** (design). Each layer gets its matching highlight's short title instead of six "In the highlights". Keep the bottom plate clear of the hint box.
7. **Now card / Remote tile / Background** (design). Now card: one line instead of the 4 bullets that repeat Path. Remote tile: fill or shorten the lower third. Background: drop the 2020 / 2026 pair.
8. **Contact strip** (design). Use the home contact block on every page.
9. **Field notes** (CMS). Hide from nav until a post exists.
10. **Feature pillars** (design, owner choice). Six plain lines or off the home page.
11. **Small design items.** Work index heading at about 60%. Phone nav to 5 tabs. Drop the nav hairline. Drop the 404 mini terminal. "Copy email" first in the palette. Give the card control a neutral label before the tour starts. Slow the single pass to about 1.5 s per layer or accept it as motion only. Bring the remaining 220/240/260 ms transitions onto the tokens so the claim is true.
