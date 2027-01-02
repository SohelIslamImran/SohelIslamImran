# Round 22: UX + hiring manager review

## 1. Overall: 9.7 / 10 (R1 6.5, R3 7.5, R4 8.0, R5 8.1, R6 8.2, R7 8.4, R8 8.7, R9 8.8, R10 8.9, R11 8.9, R12 9.0, R13 9.1, R14 9.2, R15 9.2, R16 9.3, R17 9.3, R18 9.4, R19 9.5, R20 9.5, R21 9.6)

Would I reach out? Yes. This round closed the item I ranked first in R21, and every claim checked out. The home headline now has one shape at each size. Below 640 px it reads "I build products end / to end, secure / at every layer", and from 640 px up it reads "I build products / end to end, / secure at every layer". Wisp is the full stop at every width I tried, and the gap and height are the same each time. The 470–489 px band, which put Wisp on the status line in R21, is fixed, and so is the iPad Pro portrait case, where Wisp left for "Work I've shipped." The Kuno layer list now reads as six parallel labels. Nothing regressed. What keeps this short of a 10 is now small and mostly content. The GitHub stars date is still October, two months older than the npm date beside it. On desktop, Wisp still rests in the Résumé page's right margin instead of after the name. The phone wrap still splits "end / to end". The rest is a long tail of older polish items.

Verified live (127.0.0.1:4392, Playwright with swiftshader, one page at a time, read at 9 s, `/tmp/critic-ux/r22.mjs a|b`, `r22b.mjs`, `r22c.mjs`):

- **One three-line shape below 640 px, with no lone "layer": true.** At 360, 375, 390, 414, 430, 460, 470, 480, 490, 500, 520, 600 and 639 the lines are "I build products end / to end, secure / at every layer". The size scales from 35.6 px at 360 to a 41.6 px cap from 430 up.
- **Wisp ends the headline at every width from 360 to 2560: true.** At all 24 sizes the gap after "layer" is 21 px and dy is −9 to +1: 360–639 (above), 640, 768×1024, 1024×768, 1024×1366, 1100, 1200, 1279, 1280, 1440, 1920 and 2560. The 460–500 band now matches its neighbours (gap 21, dy −4, Wisp at y 234). At 1024×1366, Wisp stays on the headline (y 500) and no longer jumps to "Work I've shipped.". Stills: `r22-hero480x900.jpg`, `r22-hero1024x1366.jpg`.
- **1024–1279 px uses a smaller headline: true.** It is 36.9 px at 1024, 39.6 at 1100, 43.2 at 1200 and 46.0 at 1279, then 51.2 at 1280 and 57.6 from 1440. The "secure at every layer" line no longer crowds the stack column (`r22-hero1024x768.jpg`, `r22-hero1279x800.jpg`). Side effect: at 1024 the headline (37 px) is smaller than at 640 (46) or 768 (55). It also sits only about 1.8× the 20 px lede, so on a small laptop the stack illustration is the loudest thing on screen. That is minor, and the scale jump at 1279→1280 (46→51 px) can't be seen in practice.
- **Kuno anatomy rows use one form: true.** The rows are React / Webhooks / PostgreSQL / SSO / OIDC / AWS / Playwright · rollback. "Built with" is gone everywhere, so the six rows scan as a parallel list of tools. "rollback" is a practice, not a tool, but it reads naturally next to Playwright.
- **Stills, R21 against R22:** a pixel diff over all 161 stills flags only `desktop-dark-home-00` (Wisp's sparkle and the trace card's animation frame) and `phone-dark-work-kuno-02` (the row text). There are no layout regressions.
- **Still open:** the GitHub stars tile still says "Oct 27, 2026" next to "npm downloads · Dec 20–26, 2026". On the desktop Résumé page (1440), Wisp rests at x 1316 (66 px from the right edge) at y 281, in the margin, not after the name.
- **Kept on purpose:** the Résumé slider and skill counts. I no longer score them.

## 2. Ratings

| Item                        | R1  | R21 | R22 | Note                                                                                                                    |
| --------------------------- | --- | --- | --- | ----------------------------------------------------------------------------------------------------------------------- |
| Nav dock (desktop)          | 8   | 8   | 8   | Unchanged                                                                                                               |
| Nav dock (phone)            | 7   | 7   | 7   | Still 6 tabs                                                                                                            |
| Home hero copy              | 7   | 9.5 | 9.5 | Stable shapes at every width. The phone wrap still splits "end / to end"                                                |
| Hero stack + trace card     | 5   | 9.5 | 9.5 | At 1024–1279 the illustration now outweighs a smaller headline. Minor                                                   |
| Hero CTAs                   | 7   | 9   | 9   | Unchanged                                                                                                               |
| Bento: Now card             | 7   | 8   | 8   | Bullets still repeat Path and Résumé                                                                                    |
| Bento: Remote map           | 6   | 7.5 | 7.5 | Lower third still sparse                                                                                                |
| Bento: expo-in-app-updates  | 8   | 8.5 | 8.5 | Stars still "Oct 27, 2026"                                                                                              |
| Work cards (home)           | 7   | 9   | 9   | Unchanged                                                                                                               |
| Career path                 | 7   | 9   | 9   | Not re-checked                                                                                                          |
| Feature pillars             | 4   | 8   | 8   | Unchanged                                                                                                               |
| Testimonial                 | 8   | 9   | 9   | Unchanged                                                                                                               |
| Background                  | 6   | 6.5 | 6.5 | "2020 / 2026" pair still there                                                                                          |
| Contact (home)              | 8   | 8.5 | 8.5 | Unchanged                                                                                                               |
| Contact strip (other pages) | 6   | 6.5 | 6.5 | Still a different design                                                                                                |
| Footer                      | 6   | 7.5 | 7.5 | Unchanged                                                                                                               |
| Command palette             | 8   | 8   | 8   | Unchanged                                                                                                               |
| Buttons                     | 6   | 8.5 | 8.5 | Unchanged                                                                                                               |
| Work index                  | 6   | 9   | 9   | Unchanged                                                                                                               |
| Project detail (Kuno)       | 7   | 9.5 | 10  | Six parallel tool labels (+)                                                                                            |
| Story                       | 7   | 9.5 | 9.5 | Unchanged                                                                                                               |
| Résumé                      | 7   | 8.5 | 8.5 | Desktop Wisp still in the right margin                                                                                  |
| Links                       | 7   | 8   | 8   | Unchanged                                                                                                               |
| Field notes                 | 3   | 6   | 6   | Still no notes (content)                                                                                                |
| 404                         | 7   | 7.5 | 7.5 | Unchanged                                                                                                               |
| Phone layouts               | 6   | 9.5 | 10  | 360–639 has one headline shape with Wisp at the full stop, 470–489 included (+)                                         |
| Wisp                        | 7   | 9.5 | 9.5 | The home full stop is now right at every width 360–2560 (+). Résumé desktop perch and the peek-over-cards rule are left |

## 3. Regressions

- None. Pixel diffs against R21 are limited to the changed surfaces and animation frames.
- One side effect to watch, not a regression: at 1024 px the headline (37 px) is smaller than at 640–768 px (46–55 px). Across the range the type scale is not monotonic.
- Not re-checked: reduced motion, the edge peek, the short-window CTA fold, and Career path.

## 4. What still stands between this and a 10 (ranked)

1. **GitHub stars date** (content). "Oct 27, 2026" sits next to "Dec 20–26, 2026". Refresh it with npm, or show a single "as of" date for the tile. This is the only stale fact on the home page, and a hiring reader notices dates.
2. **Desktop Résumé perch** (design). Wisp rests in the right margin (x 1316 at 1440) instead of after "Sohel Islam Imran". This is now the only page where it is not part of the type.
3. **Peek rule over cards and empty space** (design). From R20, not re-measured: home 390/4800 over "running…", and 320/1200 inside the trace card. When the rest point is over a card, perch on the nearest heading or peek from the edge.
4. **Phone headline phrase split** (content + design). "end / to end" breaks the idiom. Something like "I build products / end to end, secure / at every layer" at a slightly smaller phone size, or a non-breaking "end to end", would read better. Keep the three-line shape and the perch.
5. **Now card overlap** (design + content). Cut it to one line plus the demo.
6. **1024 px headline weight** (design, small). Keep the headline near its 640 px size, about 44–46 px, or quiet the illustration, so the claim still leads on small laptops.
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
   - Make the count-up about 0.9 s.
