# Round 21: UX + hiring manager review

## 1. Overall: 9.6 / 10 (R1 6.5, R3 7.5, R4 8.0, R5 8.1, R6 8.2, R7 8.4, R8 8.7, R9 8.8, R10 8.9, R11 8.9, R12 9.0, R13 9.1, R14 9.2, R15 9.2, R16 9.3, R17 9.3, R18 9.4, R19 9.5, R20 9.5)

Would I reach out? Yes, and sooner. This round fixed the thing I ranked first for three rounds. On a phone the headline now reads "I build products end / to end, secure / at every layer", and Wisp is the full stop 21 px after "layer". It no longer floats up on the status line. That is the first impression on the device most recruiters use, and it now matches the desktop. The line-perch change also fixed Field notes for free: Wisp now sits right after "the way.", where R20 had it 137 px out. The Kuno API and Release rows now name the work ("Webhooks", "Playwright · rollback") instead of "In 2 highlights". The npm tile is dated the week of Dec 20–26, 2026, which is current on Dec 27. The count-up no longer flashes its final value and then drops to 0. Story labels are now sans and the cards are flatter, so a long read is calmer. The claim "every width from 360px up, tablets included" is not quite true, though. Two gaps are left, and one of them is a common iPad. That gap, and a GitHub-stars date still from October, keep this short of a 10.

Verified live (127.0.0.1:4392, Playwright with swiftshader, `/tmp/critic-ux/r21.mjs hero`, `r21b.mjs`, `r21c.mjs`, `r21d.mjs`):

- **Wisp is the full stop at every width from 360 up: mostly true.** At rest (6–9 s) the gap is 19–21 px and dy is −5 to +3 at 360, 375, 390, 414, 430, 460, 520, 540, 600, 640, 768, 820, 834, 900, 912×1368, 1024×768, 1180×820, 1280, 1366×1024, 1440, 1920 and 2560. At 320 it is gap 31, dy 17, which is close enough, and 320 is below the claim anyway. **Two failures:**
  - **470–489 px** (tested 470, 479, 480, 481). Wisp rests 124 px above the last line, on the "Open to new roles" status line, and the headline has no full stop. That is the old R20 phone bug, now in a narrow band just under the 480 breakpoint and at it. At 490 it is borderline (gap 4, dy −18). By 520 it is fine. The band is narrow, but it includes large phones in landscape-ish split views and small tablets in split screen. Still: `r21-t480x900.jpg`.
  - **1024×1366, iPad Pro 12.9" portrait** (touch and mouse). After a moment at the headline, Wisp leaves for "Work I've shipped." at y 1254, because that heading is also above the fold. The headline is left without its full stop. Still: `r21-t1024x1366.jpg`. 1024×768 is fine.
- **Kuno rows name terms: true.** The anatomy list reads "Built with React / Webhooks / Built with PostgreSQL / Built with SSO / OIDC / Built with AWS / Playwright · rollback". There is no "In N highlights" left. Small catch: two rows are bare nouns and four say "Built with". "Webhooks" alone reads like a tag, not a claim.
- **npm figure is the week of Dec 20–26, 2026: true.** The label is "npm downloads · Dec 20–26, 2026" and the value is 204,483. The GitHub stars tile next to it still says "Oct 27, 2026", so the bento has two dates two months apart.
- **Counters start as soon as they show: true.** Scrolling by wheel at 1440: the number is off screen at top 912, then reads 0 at top 762, the first frame in view, and counts through 61k, 122k and 175k to 204,483. There is no final-then-zero flash. The count takes about 1.4 s and is still running (194k–198k) as the tile leaves the top on a fast scroll. That is minor.
- **Story cards flatter, labels sans: true** (stills story-01…08). "2021 – Jan 2024 · Tilleli" and "What stayed with me" are now sentence-case sans in place of tracked mono caps. They read as metadata, not code, which is an improvement. The flatter card is subtle but helps the long read.
- **Stills, R20 against R21:** the only large diffs are the story pages (the label and card change) and `phone-dark-home-00` (the headline re-wrap with Wisp at the full stop). `phone-dark-home-02` now has Wisp after "Work I've shipped." again, so the R20 float is gone. There are no layout regressions elsewhere.
- **Kept on purpose:** the Résumé slider and skill counts. I respect the owner's call and have stopped scoring them as a defect.

## 2. Ratings

| Item                        | R1  | R20 | R21 | Note                                                                                    |
| --------------------------- | --- | --- | --- | --------------------------------------------------------------------------------------- |
| Nav dock (desktop)          | 8   | 8   | 8   | Unchanged                                                                               |
| Nav dock (phone)            | 7   | 7   | 7   | Still 6 tabs                                                                            |
| Home hero copy              | 7   | 9.5 | 9.5 | The phone re-wrap reads well. "end / to end" splits a phrase, but it is acceptable      |
| Hero stack + trace card     | 5   | 9.5 | 9.5 | Unchanged                                                                               |
| Hero CTAs                   | 7   | 9   | 9   | Unchanged                                                                               |
| Bento: Now card             | 7   | 8   | 8   | Bullets still repeat Path and Résumé                                                    |
| Bento: Remote map           | 6   | 7.5 | 7.5 | Lower third still sparse                                                                |
| Bento: expo-in-app-updates  | 8   | 8   | 8.5 | npm is the current week (+). Stars still "Oct 27, 2026"                                 |
| Work cards (home)           | 7   | 9   | 9   | Phone perch on "Work I've shipped." holds again                                         |
| Career path                 | 7   | 9   | 9   | Not re-checked                                                                          |
| Feature pillars             | 4   | 8   | 8   | Unchanged                                                                               |
| Testimonial                 | 8   | 9   | 9   | Unchanged                                                                               |
| Background                  | 6   | 6.5 | 6.5 | "2020 / 2026" pair still there                                                          |
| Contact (home)              | 8   | 8.5 | 8.5 | Hint now per session. Fine                                                              |
| Contact strip (other pages) | 6   | 6.5 | 6.5 | Still a different design                                                                |
| Footer                      | 6   | 7.5 | 7.5 | Unchanged                                                                               |
| Command palette             | 8   | 8   | 8   | Unchanged                                                                               |
| Buttons                     | 6   | 8.5 | 8.5 | Unchanged                                                                               |
| Work index                  | 6   | 9   | 9   | Unchanged                                                                               |
| Project detail (Kuno)       | 7   | 9   | 9.5 | Rows name the work (+). Mixed "Built with" and bare-noun phrasing                       |
| Story                       | 7   | 9   | 9.5 | Sans labels and flatter cards make it calmer and more readable                          |
| Résumé                      | 7   | 8.5 | 8.5 | Slider kept by choice. Desktop Wisp still rests in the right margin, not after the name |
| Links                       | 7   | 8   | 8   | Unchanged                                                                               |
| Field notes                 | 3   | 5   | 6   | Perch now right after "the way." (+). Still no notes (content)                          |
| 404                         | 7   | 7.5 | 7.5 | Unchanged                                                                               |
| Phone layouts               | 6   | 9   | 9.5 | Home full stop at 360–460 (+). 470–489 band still fails                                 |
| Wisp                        | 7   | 9.5 | 9.5 | Big phone win, held back by 470–489 and 1024×1366                                       |

## 3. Regressions

- None. Every changed surface is better or the same.
- The claim overstates coverage. Wisp misses the headline at 470–489 px (on the status line, dy −124) and at 1024×1366 (it moves to "Work I've shipped."). These are not regressions from R20, which was worse at those widths, but they are not fixed either.
- Not re-checked: reduced-motion, the edge peek, the short-window CTA fold, and Career path.

## 4. What still stands between this and a 10 (ranked)

1. **Close the two headline gaps** (design). 470–489 px is probably an off-by-one at the 480 breakpoint, where the wrap rule and the perch disagree. At 1024×1366, when the headline is in view, Wisp should stay on it rather than pick a lower heading that is also above the fold. Add both sizes to the dev hook sweep.
2. **GitHub stars date** (content). "Oct 27, 2026" sits next to "Dec 20–26, 2026". Refresh it on the same schedule as npm, or drop the date and say "as of" once for the tile.
3. **Desktop Résumé perch** (design). Wisp still rests in the right margin beside the A4 card, not after "Sohel Islam Imran". Now that Field notes and the phone home are right, this is the last page where it is not part of the type.
4. **Peek rule over cards and empty space** (design). This covers home 390/4800 over "running…" and 320/1200 inside the trace card (from R20, not re-measured). When the rest point is over a card, perch on the nearest heading or peek from the edge.
5. **Kuno row phrasing** (content, small). Make the six rows parallel, for example "Built with React", "Webhooks and typed contracts", "Ships with Playwright and rollback". Or drop "Built with" from all of them.
6. **Now card overlap** (design + content). Cut it to one line plus the demo.
7. **Very short windows** (design). At 1440×700 and 1280×640 the CTAs fall at or below the fold.
8. **Hero chrome** (design). Drop the "Stack trace" eyebrow.
9. **Small items** (design, except where marked):
   - Field notes has no notes yet (content).
   - Use the home contact block on every page.
   - Phone nav down to 5 tabs.
   - Background "2020 / 2026" pair.
   - Remote tile's lower third.
   - 404 mini terminal.
   - "Copy email" first in the palette.
   - Let the count finish faster, about 0.9 s, so it lands before a fast scroller passes it.
