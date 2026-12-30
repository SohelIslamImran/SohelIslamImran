# Round 7: UX + hiring manager review

## 1. Overall: 8.4 / 10 (R1 6.5, R3 7.5, R4 8.0, R5 8.1, R6 8.2)

Would I reach out? Yes, as in R5 and R6. This round fixes nearly everything in the R6 "phone polish" and "small items" buckets, and the fixes are real. The hero tour now waits with a Play control rather than a premature "Pause", and holds each layer about 1.7 s, which is long enough to read the two-line copy. So the single pass now shows content as well as motion. "Copy email" sits on one line with its icon down to 320 px. The Path caption and work-card meta are plain text, and no line starts with a middot. The Résumé tile no longer repeats the role. None of this changes the first screen, which is what holds the score below 9. The slogan and a six-layer diagram with eyebrow and two controls still come before the role, and the trace card is still cut by the 1440x900 fold. The rest of the list is mostly owner choices and CMS copy, not craft.

Verified live (127.0.0.1:4392, Playwright):

- Tour waiting state: Confirmed. With no input, the hero button reads "Send a request" and the card shows a play glyph ("Play the layer tour") until the tour starts. The R6 state mismatch is gone.
- Tour start: with no input at about 6.1 s after load (R6 4.6 s). After a pointer move at about 1.8 s. The idle start is slower, which is fine because the first card is readable while it waits.
- Dwell: Confirmed. Layer changes at 6.09 / 7.80 / 9.48 / 11.28 / 12.96 / 14.65 s, about 1.7 s each. The pass ends on Release with "Replay request" at about 16.2 s.
- Timing tokens: Mostly true. The R6 offenders (`capabilities.css:116`, `home.css:42,177`, `resume-links.css:28`, `story-notes.css:8`) now use `--motion-quick/control/surface`. Some literals remain outside Wisp: `capabilities.css:124` (220 ms delay), `components/work/project-poster.css:56` (240 ms, 700 ms), `home.css:826` (520 ms), and a long tier of 400-900 ms reveal transitions in `resume-links.css`, `story-notes.css` and `project-poster.css`. These look like a deliberate slow tier but are not tokenised. Nothing looks inconsistent.
- "Copy email" on phone: Confirmed. The label is 24 px tall (one line) at 320, 360 and 390 px, the button is 52 px tall, and the icon and label are centred.
- Kuno layer map: Confirmed, but tight. The bottom plate ends at y=1979 and the hint box starts at 1981.6, a 2-3 px gap. There is no overlap any more, but the plate looks like it rests on the box.
- Career caption: Confirmed. It reads "Kuno · Mar 2026 – present" in plain text, so there is one date style.
- Card separators: Confirmed. The phone Tilleli meta wraps as "Intern, then React Native developer ·" / "2021 – Jan 2024".
- Résumé tile: Confirmed. "Shipping since 2021" with no detail line.

## 2. Ratings

| Item                        | R1  | R6  | R7  | Note                                                                                                                                            |
| --------------------------- | --- | --- | --- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| Nav dock (desktop)          | 8   | 8   | 8   | Unchanged; progress hairline remains                                                                                                            |
| Nav dock (phone)            | 7   | 7   | 7   | Still 6 tabs                                                                                                                                    |
| Home hero copy              | 7   | 7   | 7   | Unchanged (CMS). Slogan before role                                                                                                             |
| Hero stack + trace card     | 5   | 7   | 7.5 | Waits with a Play control, readable 1.7 s dwell, rests on Release. Eyebrow, two controls and log grid remain; card still cut by the fold        |
| Hero CTAs                   | 7   | 8.5 | 8.5 | Good                                                                                                                                            |
| Bento: Now card             | 7   | 7.5 | 7.5 | 4 bullets still repeat Path and Résumé                                                                                                          |
| Bento: Remote map           | 6   | 7   | 7   | Lower third still empty                                                                                                                         |
| Bento: expo-in-app-updates  | 8   | 8   | 8   | Dated ranges remain (CMS)                                                                                                                       |
| Work cards (home)           | 7   | 8.5 | 9   | Separator no longer starts a line on phone                                                                                                      |
| Career path                 | 7   | 8   | 8.5 | One plain date style. Lead role still not open by default; side stack still there                                                               |
| Feature pillars             | 4   | 6   | 6   | Owner keeps it                                                                                                                                  |
| Testimonial                 | 8   | 9   | 9   | Unchanged                                                                                                                                       |
| Background                  | 6   | 6.5 | 6.5 | "2020 / 2026" pair still there                                                                                                                  |
| Contact (home)              | 8   | 8.5 | 8.5 | Unchanged                                                                                                                                       |
| Contact strip (other pages) | 6   | 6.5 | 6.5 | Still a different design                                                                                                                        |
| Footer                      | 6   | 7.5 | 7.5 | Unchanged                                                                                                                                       |
| Command palette             | 8   | 8   | 8   | Unchanged                                                                                                                                       |
| Buttons                     | 6   | 8   | 8.5 | Phone "Copy email" fixed, one line at 320 px                                                                                                    |
| Work index                  | 6   | 8   | 8   | Heading still display size                                                                                                                      |
| Project detail (Kuno)       | 7   | 8.5 | 8.5 | Overlap gone but only about 3 px clear. Five of six layers still say "In the highlights"                                                        |
| Story                       | 7   | 8.5 | 8.5 | Unchanged                                                                                                                                       |
| Résumé                      | 7   | 7.5 | 8   | Tile no longer repeats the role. "Shipping since / 2021" is now visibly emptier than the Location tile beside it. Slider and chip counts remain |
| Links                       | 7   | 8   | 8   | Clean                                                                                                                                           |
| Field notes                 | 3   | 5   | 5   | Still in nav (owner)                                                                                                                            |
| 404                         | 7   | 7   | 7   | Unchanged                                                                                                                                       |
| Phone layouts               | 6   | 7.5 | 8   | Copy email and meta wraps fixed. Story chapter headers still list every layer                                                                   |
| Wisp                        | 7   | 8.5 | 8.5 | Unchanged                                                                                                                                       |

## 3. Regressions

- None visible.
- Idle tour start moved from about 4.6 s to about 6.1 s. This is neutral: the Play control makes the wait legible.
- Résumé header tiles (cosmetic): "Shipping since 2021" is one value line next to a three-line Location tile, so the pair looks uneven. "Remote since 2021" as its detail would fill it and carry information.

## 4. What still stands between this and a 10 (ranked)

1. **Hero order** (CMS + design). Lead with the role: "Lead full-stack engineer at Kuno, a B2B learning platform. Remote since 2021." Slogan second. Bring the trace card above the 1440x900 fold by dropping the "Stack trace · one request, six layers" eyebrow and the log grid. The copy is CMS. The layout is design and reverses an owner choice.
2. **Résumé header** (design). Drop the skill chip counts (React 4, TypeScript 5…) and the year slider (owner choice). Balance the Shipping since / Location pair.
3. **expo-in-app-updates figures** (CMS). "79k npm downloads last week", "302 GitHub stars", with no dated ranges, on home and Résumé.
4. **Kuno layer map** (design). Give each layer its matching highlight's short title instead of "In the highlights". Give the bottom plate real clearance (16 px or more) from the hint box.
5. **Path** (design). Open the Lead role by default, or drop the side stack that repeats it.
6. **Now card / Remote tile / Background** (design). Now card: one line instead of 4 bullets that repeat Path. Remote tile: fill or shorten the lower third. Background: drop the 2020 / 2026 pair.
7. **Story phone chapter headers** (design). Show only the layers each chapter adds.
8. **Contact strip** (design). Use the home contact block on every page.
9. **Field notes** (CMS). Hide it from the nav until a post exists.
10. **Feature pillars** (design, owner choice). Six plain lines, or take it off the home page.
11. **Small design items.** Work index heading at about 60%. Phone nav to 5 tabs. Drop the nav hairline. Drop the 404 mini terminal. Put "Copy email" first in the palette. Put the remaining literal durations (220/240/520 ms and the 400-900 ms reveal tier) on named tokens so the token claim holds everywhere.
