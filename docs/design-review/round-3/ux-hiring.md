# Round 3: UX + hiring manager review

## 1. Overall: 7.5 / 10 (round 1: 6.5, round 2: 7.0)

Would I reach out now? Yes, with less effort: cards and the career path read as work, not as a diagram, and Wisp no longer sits on the paragraphs I read. The first screen still says "secure at every layer" before it says "lead engineer on a B2B platform", so the hiring signal still lands at about second 30 instead of second 10. Most of what stands between this and a 9 is now content in the CMS, not code.

## 2. Ratings

| Item                          | R1  | R2      | R3      | Note                                                                                                                  |
| ----------------------------- | --- | ------- | ------- | --------------------------------------------------------------------------------------------------------------------- |
| Nav dock (desktop)            | 8   | 8       | 8       | Unchanged; progress hairline still under it                                                                           |
| Nav dock (phone)              | 7   | 7       | 7       | Still 6 tabs including Links                                                                                          |
| Home hero copy                | 7   | 7       | 7       | Same copy (CMS)                                                                                                       |
| Hero layer stack + trace card | 5   | 5.5     | 5.5     | Eyebrow, Pause, Pull apart, 01-06 log lines; card still cut at the 1440x900 fold                                      |
| Hero CTAs                     | 7   | 7.5     | 8.5     | Quiet "Résumé →" beside the two buttons is exactly right                                                              |
| Bento: Now card               | 7   | 7       | 7       | Same 4 bullets and role ladder, repeated in Path and Résumé                                                           |
| Bento: "Since 2021"           | 4   | 4       | 4       | Still in Track record (CMS)                                                                                           |
| Bento: 280k reach             | 3   | 3       | 3       | Still "estimated, as of Sep 3, 2026" (CMS)                                                                            |
| Bento: Remote map             | 6   | 6.5     | 6.5     | Unchanged                                                                                                             |
| Bento: expo-in-app-updates    | 8   | 8       | 8       | Still "79,185 · Oct 19-25, 2026"; reads like a log                                                                    |
| Bento: Ask the terminal       | 4   | removed | removed |                                                                                                                       |
| Work cards (home)             | 7   | 7       | 8.5     | Layer strip and tags gone; title, one line, role, years. Clean                                                        |
| Career path                   | 7   | 7       | 8       | Per-role bars, "x / 6" and the legend gone. Side stack illustration stays                                             |
| Feature pillars               | 4   | 4.5     | 5.5     | Flatter, no tile frame, status in words. Still the third retelling and still a "pull one out" toy                     |
| Testimonial                   | 8   | 9       | 9       | Unchanged                                                                                                             |
| Background                    | 6   | 6.5     | 6.5     | "2020 / 2026" pair still decorative                                                                                   |
| Contact (home)                | 8   | 8.5     | 8       | "Press to copy the address." caption is visible under the email button again                                          |
| Contact strip (other pages)   | 6   | 6.5     | 6.5     | Still a different design with a layer stack                                                                           |
| Footer                        | 6   | 7.5     | 7.5     | Unchanged                                                                                                             |
| Command palette               | 8   | 8       | 8       | Unchanged                                                                                                             |
| Buttons                       | 6   | 7.5     | 8       | Same feel, now applied to the new text link too                                                                       |
| Work index                    | 6   | 6.5     | 7.5     | Cards much quieter; heading still huge                                                                                |
| Project detail (Kuno)         | 7   | 7       | 8       | Dots instead of 01-05. Layer map still says "1 highlight" per layer and "6 of 6 layers covered here"; pager "2 of 11" |
| Story                         | 7   | 7       | 7       | Desktop depth rail still "00 / 05" plus 00-05 list and "x of 6 layers reached"                                        |
| Résumé                        | 7   | 7       | 7.5     | Readout is calmer; the year slider and per-chip counts (React 4, Expo 3) remain                                       |
| Links                         | 7   | 7       | 7       | Unchanged                                                                                                             |
| Field notes (empty)           | 3   | 5       | 5       | Still in the nav (content decision)                                                                                   |
| 404                           | 7   | 7       | 7       | Unchanged                                                                                                             |
| Phone layouts                 | 6   | 6.5     | 7.5     | Wisp now rests at heading ends and in gutters; body text is clear                                                     |
| Wisp                          | 7   | 7.5     | 8.5     | Resting at headline ends ("layer", "Bugfixers", chapter titles) is charming and never in the way                      |

## 3. Regressions

- "Press to copy the address." is back under the home contact button (desktop and phone). It was the one caption I asked to drop in round 1.
- Dated numbers on /work cards ("302 GitHub stars · Oct 27, 2026") stand out more now that the cards are quiet.
- Wisp on phone sometimes sits half on a card's right edge (Kuno highlights, contact availability). Not over text, but close.

## 4. What each item below 10 needs

- **Hero copy (CMS):** headline and subline from round 1: "Lead full-stack engineer at Kuno, a B2B learning platform. Remote since 2021..."
- **Hero stack + trace card (code):** remove the "Stack trace · one request, six layers" eyebrow and the 01-06 log lines; show the active layer name and one sentence; keep the trace card above the fold at 1440x900.
- **Track record tile (CMS, or code to remove the tile):** drop 280k; if the tile stays, one line: "Shipping production software since 2021".
- **expo-in-app-updates and project cards (code formatter or CMS):** "79k npm downloads last week", "302 GitHub stars", no date ranges.
- **Now card (code):** cut the 4 bullets and role ladder; keep the invite/trace mock and one line.
- **Feature pillars (code):** remove from home, or reduce to six plain lines under one heading with no interaction.
- **Career path (code):** drop the side stack illustration; default the Lead role open.
- **Background (code):** remove the 2020 / 2026 pair.
- **Contact (code):** remove "Press to copy the address."; use the home contact block on every page instead of the strip with the layer stack.
- **Kuno detail (code):** drop "1 highlight" per layer, "6 of 6 layers covered here", and "1 of 11 / 2 of 11".
- **Story (code):** remove "00 / 05", the 00-05 list numerals and "x of 6 layers reached" from the depth rail.
- **Résumé (code):** replace the year slider with plain skills grouped by area; drop per-chip counts.
- **Work index (code):** heading at about 60% of the current size.
- **Nav phone (code):** five tabs; Links lives in the footer and palette.
- **Field notes (CMS/owner):** hide from nav until the first note ships.
- **Links, 404, palette, nav (code):** drop "10 more links · 4 above", the 404 mini terminal and the nav hairline; add "Copy email" to the palette top.
- **Wisp (code):** on phone, keep the rest spot clear of card edges too, not only text.
