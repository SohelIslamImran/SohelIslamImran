# Round 12: UX + hiring manager review

## 1. Overall: 9.0 / 10 (R1 6.5, R3 7.5, R4 8.0, R5 8.1, R6 8.2, R7 8.4, R8 8.7, R9 8.8, R10 8.9, R11 8.9)

Would I reach out? Yes, as in R11. This round clears two of the three claims outright and half of the third, so the score goes up a little. The 1536×864 laptop now shows the whole hero above the fold: the headline with Wisp 35 px after "layer", the CTAs, and the trace card with its title, copy and chips. The log is hidden and the card's bottom sits at 772 of 864. That is a common laptop size and it now looks finished. The hero Résumé link keeps a solid 2 px ring with a 2 px offset, the same at 0 s and at 4.5 s. On a phone the even three-line headline is back at 390 and 414 ("I build products / end to end, secure / at every layer"), which removes R11's main regression on the most common phone widths. It is only half fixed, for two reasons. At 375 (iPhone SE/mini) and 360 (common Android) the headline is still four lines with "secure" orphaned. And at 390/414, where the lines are even, Wisp no longer acts as the full stop: it rests up beside the "Open to new roles" line, about 100 px above "layer". So the phone either has the full stop and the orphan, or neither the orphan nor the full stop. The content list (Kuno fallbacks, October figures, résumé counts and slider, Now/Path overlap) is unchanged.

Verified live (127.0.0.1:4392, Playwright with swiftshader, `/tmp/critic-ux/r12.mjs`, `r12b.mjs`, `r12f.mjs`; 7–8 s settle at each stop):

- **Phones get the even three-line headline back: true at 390 and 414, false at 375 and 360.** At 390 and 414 the headline is 3 lines at 41.6 px and "layer" ends at x 280. At 375×667 and 360×780 it is 4 lines with "secure" alone on line 3. At 375 Wisp sits right after "layer", centred on the line (the full stop works there). At 390 Wisp's box is y 73–186 and at 414 it is y 83–196. The last line's centre is y 287, so Wisp is beside the status line, not after "layer", although about 110 px of that line is free.
- **The trace log hides up to 880 px tall so the card fits 1536×864: true.** At 1536×864 the log is `display:none`, the card spans y 92–772 and the CTAs end at 720, with everything above the fold. At 1440×900 the log shows (83 px) and the card ends at 871 of 900, which fits. At 1366×768 the card ends at 773, 5 px past the fold, and the chips are just clipped. It is still cut at 1440×700 (772), 1280×720 (774) and 1024×768 (902). CTAs: 716 at 1366×768, 712 at 1280×720 (fits), 720 at 1440×700 (cut), 780 at 1024×768 (cut).
- **The hero Résumé focus ring no longer fades: true.** After Tab, the hero link (458,722 101×44) has `outline: solid 2px rgb(0,102,214)`, offset 2 px, opacity 1, no animation, and the transition is on `color` only. The ring is the same, and visible in the still, at 4.5 s.
- **Desktop full-stop gap: unchanged.** "layer" to Wisp is 1024: 48 px, 1280: 100 px, 1366: 66 px, 1440/1536/1920: 35 px.
- **Desktop rest spots: unchanged.** 900 peeks onto the Kuno card's top edge. 1800 is on the edge of the expo card. 2700, 3600, 5400 and 6300 are in the right gutter. 4500 is at "Bugfixers"' line end.
- **Phone rest spots:** 4200 at "Where things stand."'s line end (fine). 6400 at "Bugfixers" (fine). 5200: in this frame Wisp sat on the Now card's bottom-right corner, over the card border, not on the Remote heading line end as in R11. The probe reports overlap with both the Now and Remote articles, so it may still have been moving. I list it as a watch item, not a regression.
- **Unchanged:** Kuno still has 5 "Built with" and 2 "In the highlights". Figures still read "Oct 19–25, 2026" / "Oct 27, 2026" on Dec 27. The résumé still has chip counts and the year slider.

## 2. Ratings

| Item                        | R1  | R11 | R12 | Note                                                                                                                                |
| --------------------------- | --- | --- | --- | ----------------------------------------------------------------------------------------------------------------------------------- |
| Nav dock (desktop)          | 8   | 8   | 8   | Unchanged; progress hairline remains                                                                                                |
| Nav dock (phone)            | 7   | 7   | 7   | Still 6 tabs                                                                                                                        |
| Home hero copy              | 7   | 9   | 9   | Phone 390/414 three even lines (+). 360/375 still orphan "secure" (−)                                                               |
| Hero stack + trace card     | 5   | 8.5 | 9   | Fits whole at 1536×864 and 1440×900 (+). 1366×768 is 5 px over; 700/720 tall still cut. Eyebrow and two pills remain                |
| Hero CTAs                   | 7   | 8.5 | 8.5 | Résumé focus ring holds (+). Still at or below the fold at 1024×768 and 1440×700                                                    |
| Bento: Now card             | 7   | 8   | 8   | 4 bullets still repeat Path and Résumé                                                                                              |
| Bento: Remote map           | 6   | 7.5 | 7.5 | Lower third still sparse                                                                                                            |
| Bento: expo-in-app-updates  | 8   | 8   | 8   | Oct figures on Dec 27 (CMS)                                                                                                         |
| Work cards (home)           | 7   | 9   | 9   | Unchanged                                                                                                                           |
| Career path                 | 7   | 8.5 | 8.5 | Lead role still not open by default                                                                                                 |
| Feature pillars             | 4   | 6.5 | 6.5 | Unchanged (owner keeps the interaction)                                                                                             |
| Testimonial                 | 8   | 9   | 9   | Unchanged                                                                                                                           |
| Background                  | 6   | 6.5 | 6.5 | "2020 / 2026" pair still there                                                                                                      |
| Contact (home)              | 8   | 8.5 | 8.5 | Unchanged                                                                                                                           |
| Contact strip (other pages) | 6   | 6.5 | 6.5 | Still a different design                                                                                                            |
| Footer                      | 6   | 7.5 | 7.5 | Unchanged                                                                                                                           |
| Command palette             | 8   | 8   | 8   | Unchanged                                                                                                                           |
| Buttons                     | 6   | 8.5 | 8.5 | Focus ring steady on the text-style link (+); held at 8.5, as other items cap it                                                    |
| Work index                  | 6   | 8   | 8   | Heading still display size                                                                                                          |
| Project detail (Kuno)       | 7   | 9   | 9   | API and Release still "In the highlights"                                                                                           |
| Story                       | 7   | 8.5 | 8.5 | Unchanged                                                                                                                           |
| Résumé                      | 7   | 8.5 | 8.5 | Slider, chip counts and the thin "Shipping since" tile remain                                                                       |
| Links                       | 7   | 8   | 8   | Clean                                                                                                                               |
| Field notes                 | 3   | 5   | 5   | Unchanged                                                                                                                           |
| 404                         | 7   | 7   | 7   | Unchanged                                                                                                                           |
| Phone layouts               | 6   | 8   | 8.5 | 390/414 hero even again (+). 360/375 orphan remains. Story chapter headers still list every layer                                   |
| Wisp                        | 7   | 9   | 9   | Desktop full stop unchanged. Phone 390/414 rests by the status line, not after "layer" (−). 375 full stop works. 100 px gap at 1280 |

## 3. Regressions

- None confirmed. One watch item: at phone 5200 Wisp was over the Now card's bottom-right corner in one frame (R11: Remote heading line end). Re-check with a longer settle.

## 4. What still stands between this and a 10 (ranked)

1. **Phone hero: full stop at every width, no orphan at 360/375** (design). Keep "secure at every layer" whole on one line (`white-space: nowrap` on that phrase) and size the phone H1 with a clamp so that line fits: about 37 px at 375 and 35 px at 360. Then rest Wisp on the last line's end at every phone width, as at 375 today. At 390 and 414 there are about 110 px free after "layer" and the 58 px drop fits. Right now no single phone width has both an even headline and the full stop except by accident.
2. **Full-stop gap at 1280 and 1366, and short windows** (design). Make the rest gap one fixed size: 0.6 em, the 35 px used at 1440–1920, at every width (1280 is 100 px and 1366 is 66 px today). For heights under about 780, tighten the hero's vertical rhythm by 24–40 px (status line to H1, H1 to lede) so the card clears at 1366×768 (5 px over now) and the CTAs clear at 1440×700 and 1024×768.
3. **Kuno API and Release labels** (content). Give them a tool ("Built with REST APIs" / "Built with GitHub Actions") or each layer's short highlight title. Two fallbacks remain on the strongest project page.
4. **expo-in-app-updates figures** (content). October figures on a late-December page. Refresh them on a schedule, or show a rolling "last 7 days" figure.
5. **Résumé sidebar** (design, owner choice). Drop the skill chip counts and the year slider. Give "Shipping since 2021" a detail line.
6. **Path / Now overlap** (design + content). Open the Lead role by default or drop the side stack. Cut the Now bullets to one line plus the demo.
7. **Hero chrome** (design). Drop the "Stack trace · one request, six layers" eyebrow and keep one control (Pause). This also buys height for item 2.
8. **Story phone chapter headers** (design). Show only the layers each chapter adds.
9. **Contact strip** (design). Use the home contact block on every page.
10. **Small items** (design). Work index heading at about 60%. Phone nav down to 5 tabs. Drop the nav progress hairline. Background 2020 / 2026 pair. Drop the 404 mini terminal. Put "Copy email" first in the palette. Fill or shorten the Remote tile's lower third. Lift the desktop 900 peek 8–12 px off the Kuno card edge. Check the phone 5200 rest.
