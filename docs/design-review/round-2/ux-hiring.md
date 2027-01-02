# Round 2: UX + hiring manager review

## 1. Overall: 7.0 / 10 (round 1: 6.5)

Would I reach out now? Yes, a little sooner: the testimonial sits right after the work, the terminal card and gradients are gone, and the page feels calmer. But the first screen is unchanged, so the hiring signal (lead engineer, B2B data isolation, a real npm module) still lands around second 45, not second 10. This round was polish, not a cut: the "six layers" idea still repeats in six places, and "280k estimated reach" survived by merging into another tile.

## 2. Ratings

| Item                          | Round 1 | Round 2 | Note                                                                                                                                  |
| ----------------------------- | ------- | ------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| Nav dock (desktop)            | 8       | 8       | Unchanged; progress hairline still under it                                                                                           |
| Nav dock (phone)              | 7       | 7       | Still 6 tabs including Links                                                                                                          |
| Home hero copy                | 7       | 7       | Headline is now one colour (good) but the copy is the same                                                                            |
| Hero layer stack + trace card | 5       | 5.5     | Gradient gone; eyebrow, Pause, Pull apart and the 01-06 log lines still compete with the CTAs; card still cut by the fold at 1440x900 |
| Hero CTAs                     | 7       | 7.5     | Press, lift and arrow nudge help; still no Resume link above the fold                                                                 |
| Bento: Now card               | 7       | 7       | Same 4 bullets plus role ladder, still repeated in Path and Resume                                                                    |
| Bento: "Since 2021"           | 4       | 4       | Merged into "Track record", not removed                                                                                               |
| Bento: 280k reach             | 3       | 3       | Still there, still "estimated, as of Sep 3, 2026". This is the reviewer's "random number"                                             |
| Bento: Remote map             | 6       | 6.5     | Fine; bento has more air with four tiles                                                                                              |
| Bento: expo-in-app-updates    | 8       | 8       | Still "79,185 · Oct 19-25, 2026": exact and dated, reads like a log                                                                   |
| Bento: Ask the terminal       | 4       | removed | Right call                                                                                                                            |
| Work cards (home)             | 7       | 7       | Hover lift is nice; layer meter plus the full INTERFACE...RELEASE line still on every card                                            |
| Career path                   | 7       | 7       | Stack illustration and "2 / 6 layers" counter still there                                                                             |
| Feature pillars               | 4       | 4.5     | Numerals gone; "4 of 6 in place" status and the section itself remain. I accept the Wisp reason, but it is still the third retelling  |
| Testimonial                   | 8       | 9       | Moved directly under the work. Biggest trust gain of the round                                                                        |
| Background                    | 6       | 6.5     | Flat text reads better; "2020 / 2026" fact pair still decorative                                                                      |
| Contact (home)                | 8       | 8.5     | "Press to copy" gone; clean                                                                                                           |
| Contact strip (other pages)   | 6       | 6.5     | Caption gone, but still a different design with a layer stack                                                                         |
| Footer                        | 6       | 7.5     | Flat, quiet wordmark; the gradient complaint is fixed                                                                                 |
| Command palette               | 8       | 8       | No visible change                                                                                                                     |
| Buttons                       | 6       | 7.5     | Hover lift, shadow, arrow nudge, 0.97 press, 90ms active. Now has feel                                                                |
| Work index                    | 6       | 6.5     | "11 projects" in words is better; the legend survives as a sentence about bars; heading still very large                              |
| Project detail (Kuno)         | 7       | 7       | "1 of 11" is better, but highlights are still numbered 01-05 and the pager still says "2 of 11"                                       |
| Story                         | 7       | 7       | Chapter titles lost numerals, but the desktop depth rail still shows "00 / 05" and 00-05 lists                                        |
| Resume                        | 7       | 7       | Section numbers gone; skills-by-year slider and "24 of 24 skills · 7 undated" remain                                                  |
| Links                         | 7       | 7       | No visible change                                                                                                                     |
| Field notes (empty)           | 3       | 5       | Empty state now gives three real exits; still in nav                                                                                  |
| 404                           | 7       | 7       | No visible change                                                                                                                     |
| Phone layouts                 | 6       | 6.5     | Shorter bento helps; Wisp still sits over body text (background paragraph, Kuno highlight row)                                        |
| Wisp                          | 7       | 7.5     | Fewer motes (22 to 12) is calmer; still overlaps copy on phone and on detail pages                                                    |

## 3. Regressions and new problems

- No real regressions; the type, spacing and button work is careful.
- Merging "Since 2021" with "280k" into one larger tile gave the weakest number more space, not less.
- More section spacing on a 9-section home adds scroll; negative space pays off only after sections are cut.
- /work now explains the layer bars in a sentence. If bars need explaining, they are noise.
- Kuno keeps 01-05 highlight numerals after losing section numerals: inconsistent.

## 4. The 5 most valuable next changes

1. **Rewrite the first screen for a hiring manager** (CMS content). Use the round-1 headline and subline ("Lead full-stack engineer at Kuno, a B2B learning platform. Remote since 2021..."), and add a "Resume (PDF)" text link next to the CTAs (code).
2. **Remove the "Track record" tile, or swap 280k for a provable number** (CMS content for the number, code to remove the tile). If kept: "Shipping production software since 2021", nothing else.
3. **Round and humanise the proof numbers** (CMS or code formatter): "79k npm downloads last week", "302 GitHub stars", with no date ranges on the card.
4. **Tell the six-layer story once more, not six times** (code): drop the layer meter and layer line from the work cards, the stack and counter from Path, the stack from the shared contact strip, and the "00 / 05" counter from the story rail. Keep the hero diagram and the Kuno layer map.
5. **Finish the numeral purge** (code): plain bullets for the Kuno highlights; remove the resume skills slider and "24 of 24 skills · 7 undated"; drop the bar-explainer sentence on /work. Optionally hide Field Notes from nav until a note ships (owner's content decision).
