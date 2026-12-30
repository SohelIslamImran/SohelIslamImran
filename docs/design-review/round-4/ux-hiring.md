# Round 4: UX + hiring manager review

## 1. Overall: 8 / 10 (R1 6.5, R2 7.0, R3 7.5)

Would I reach out now? Yes: with the self-reported reach figure, the "Since 2021" tile and the pager counters gone, every number left on the home page and project pages either proves something or is gone, and the site reads as an engineer's work instead of a dashboard. The first screen still leads with "secure at every layer" and a six-layer diagram before it says "lead engineer on a B2B platform", so the hiring signal still lands at about second 30. Getting past 8.5 is mostly CMS work (hero copy, the npm figure, Field Notes) plus finishing the counter cleanup on Résumé, Story and Links.

## 2. Ratings

| Item                        | R1    | R3    | R4      | Note                                                                                                                                                   |
| --------------------------- | ----- | ----- | ------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Nav dock (desktop)          | 8     | 8     | 8       | Unchanged; progress hairline still there                                                                                                               |
| Nav dock (phone)            | 7     | 7     | 7       | Still 6 tabs                                                                                                                                           |
| Home hero copy              | 7     | 7     | 7       | Same (CMS)                                                                                                                                             |
| Hero stack + trace card     | 5     | 5.5   | 6       | 01-06 swapped for "›", which helps. Eyebrow, Pause, Pull apart remain; card still cut by the 1440x900 fold                                             |
| Hero CTAs                   | 7     | 8.5   | 8.5     | Unchanged, good                                                                                                                                        |
| Bento: Now card             | 7     | 7     | 7.5     | Role chain gone. The 4 bullets are still the same as Path and Résumé                                                                                   |
| Bento: Since 2021 / 280k    | 4 / 3 | 4 / 3 | removed | Right call                                                                                                                                             |
| Bento: Remote map           | 6     | 6.5   | 7       | Bento is now an even 7/5 + full-width row. The Remote tile has a tall empty lower half                                                                 |
| Bento: expo-in-app-updates  | 8     | 8     | 8       | Still "79,185 · Oct 19-25, 2026" and "302 · Oct 27, 2026" (CMS)                                                                                        |
| Work cards (home)           | 7     | 8.5   | 8       | No figures, but a ~120px dead gap now sits between the meta line and "View project" (Tilleli, Kuno)                                                    |
| Career path                 | 7     | 8     | 8       | Unchanged; side stack illustration stays                                                                                                               |
| Feature pillars             | 4     | 5.5   | 6       | Smaller caption headline, no border, neutral status. Still a third retelling and a toy                                                                 |
| Testimonial                 | 8     | 9     | 9       | Unchanged                                                                                                                                              |
| Background                  | 6     | 6.5   | 6.5     | "2020 / 2026" pair still there                                                                                                                         |
| Contact (home)              | 8     | 8     | 8.5     | Caption only on hover/focus on desktop. Still always visible on phone, which is acceptable                                                             |
| Contact strip (other pages) | 6     | 6.5   | 6.5     | Still a different design with the layer stack                                                                                                          |
| Footer                      | 6     | 7.5   | 7.5     | Unchanged                                                                                                                                              |
| Command palette             | 8     | 8     | 8       | Unchanged                                                                                                                                              |
| Buttons                     | 6     | 8     | 8       | Unchanged                                                                                                                                              |
| Work index                  | 6     | 7.5   | 8       | Counts gone everywhere. The heading is still display size                                                                                              |
| Project detail (Kuno)       | 7     | 8     | 8.5     | Pager and "x of 6" gone; "In the highlights" reads fine. Six identical "In the highlights" lines are repetitive                                        |
| Story                       | 7     | 7     | 7.5     | "00 / 05" counter gone. The chapter list still shows 00-05; the phone bar has a rolling numeral; the "x of 6 layers reached" text is still in the code |
| Résumé                      | 7     | 7.5   | 7.5     | Unchanged: "Shipping since 2021 / 5 roles · 3 companies", year slider, per-chip counts, dated npm figures                                              |
| Links                       | 7     | 7     | 7.5     | Filter counts gone; "10 more links · 4 above" remains                                                                                                  |
| Field notes                 | 3     | 5     | 5       | Still in nav (owner)                                                                                                                                   |
| 404                         | 7     | 7     | 7       | Unchanged                                                                                                                                              |
| Phone layouts               | 6     | 7.5   | 7.5     | Unchanged                                                                                                                                              |
| Wisp                        | 7     | 8.5   | 8.5     | Unchanged, still charming                                                                                                                              |

## 3. Regressions

- **Card dead space:** after `CardMetrics` was removed, `mt-auto` pushes the footer row down. Home feature cards (Tilleli, Kuno) and /work cards now have an empty band where the numbers used to be. Shorten the card or center the text block.
- **Remote tile:** the Now tile no longer spans two rows, and the Remote tile beside it is now mostly empty map space.
- **Hero trace card:** in the still, the outgoing and incoming layer titles ("Infrastructure"/"Release") overlap mid-crossfade. Check at normal speed.
- **Unfinished cleanup:** `DepthRail.tsx` still imports `RollingNumber` and renders it in the phone bar. `depthText` still produces "x of 6 layers reached" for screen readers. The claim is half applied.

## 4. What each item below 10 needs

- **Hero copy (CMS):** "Lead full-stack engineer at Kuno, a B2B learning platform. Remote since 2021..." as the subline, and the role ahead of the slogan.
- **expo-in-app-updates and Résumé projects (CMS or code formatter):** "79k npm downloads last week", "302 GitHub stars", no date ranges.
- **Field notes (CMS/owner):** hide it from the nav until a post exists.
- **Hero stack (code):** remove the "Stack trace · one request, six layers" eyebrow and the log grid; keep the trace card above the fold.
- **Cards (code):** remove the dead band (drop `mt-auto` or the min-height).
- **Now card (code):** replace the 4 bullets with one line; they live on Résumé.
- **Remote tile (code):** make it shorter or fill it (e.g. stack Remote over a small quote or availability).
- **Feature pillars (code):** six plain lines or remove from home; the owner wants the tours to keep it, so at least drop "Pull one out below".
- **Background (code):** remove the 2020 / 2026 pair.
- **Résumé (code):** remove the year slider, chip counts and "5 roles · 3 companies".
- **Story, Links (code):** remove the 00-05 list numerals, the phone-bar numeral and "10 more links · 4 above".
- **Contact strip, Work index, phone nav (code):** home contact block on every page; heading at about 60%; 5 tabs.
- **Career path (code):** drop the side stack; open the Lead role by default.
- **404, nav hairline, palette (code):** drop the mini terminal and the hairline; put "Copy email" at the top of the palette.
- **Kuno layer map (code):** show the matching highlight's short title instead of six "In the highlights".
