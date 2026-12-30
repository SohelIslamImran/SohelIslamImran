# Round 23: UX + hiring manager review

## 1. Overall: 9.7 / 10 (R1 6.5, R3 7.5, R4 8.0, R5 8.1, R6 8.2, R7 8.4, R8 8.7, R9 8.8, R10 8.9, R11 8.9, R12 9.0, R13 9.1, R14 9.2, R15 9.2, R16 9.3, R17 9.3, R18 9.4, R19 9.5, R20 9.5, R21 9.6, R22 9.7)

Would I reach out? Yes. This round made one change, and the claim checks out. From 1024 to 1279 px the hero's text column is wider (1.4 : 1), and the headline is back on the shared `clamp(44px, 4vw, 57.6px)` scale. On a small laptop the claim leads the screen again: 44 px at 1024, against 37 px in R22. Wisp still ends the headline with the same 21 px gap, and it clears the stack's controls by 143–246 px. That closes the side effect I flagged in R22 (my #6). I'm holding the score at 9.7 because the items that cost the most are the same as last round, and none of them moved. The GitHub stars date is still "Oct 27, 2026", sitting next to "Dec 20–26, 2026". On desktop, Wisp still rests in the Résumé page's right margin. The phone wrap still splits "end / to end". Nothing regressed.

Verified live (127.0.0.1:4392, Playwright with swiftshader, one page at a time, read at 9 s, `/tmp/critic-ux/r23.mjs a|b`):

- **1024–1279 px headline at full size: true.** It is 44 px at 1024, 1024×1366 and 1100 (the clamp floor), 46.1 at 1152, 48 at 1200, 51.2 at 1279 and 51.2 at 1280, so there is no longer a size jump at the 1280 breakpoint. Each width keeps the same three lines, "I build products / end to end, / secure at every layer".
- **Text column wider: true.** The copy column is 521 px at 1024 (stack 372), 563 at 1100, 618 at 1200 and 662 at 1279. At 1280 it is back to 568 / 568, with the side-label layout. The lede now wraps in 4 lines at 1024, down from 5, and the CTA row moved up from about y 750 to y 711 at 1024×768.
- **Tabs still clear Wisp's full stop: true.** The nearest stack element (tab, plane or header) is 143 px away at 1024, 148 at 1024×1366, 194 at 1100, 209 at 1152, 223 at 1200 and 246 at 1279. Wisp sits at gap 21, dy −6 to −3, on "layer". Stills: `/tmp/critic-ux/r23-hero1024x768.jpg`, `r23-hero1279x800.jpg`, `r23-hero1280x800.jpg`.
- **No regressions at other widths.** The other sizes still have gap 21 and dy −5 to 0: 390 (38.6 px, phone shape), 640 (46), 768×1024 (55.3), 1280, 1366×768 (54.6), 1440 (57.6) and 1920 (57.6).
- **Stills, R22 against R23:** a pixel diff over all 161 stills shows only small diffs from Wisp's position, sparkles and animation frames. The largest is `phone-dark-resume-05`, where Wisp is caught at a different point of its peek. There are no layout changes outside the 1024–1279 hero, which the stills don't cover.
- **Still open:** the stars tile still says "Oct 27, 2026" on home and on the Résumé (`phone-dark-resume-05`). The desktop Résumé Wisp still sits at the right margin (`desktop-dark-resume-00`).
- **Noted, minor:** the type scale is still not monotonic (55 px at 768, 44 px at 1024), but 44 px against the lede reads as a clear lead, and the stills look right. At 1152×720 the CTA row ends at y 736, just below the fold. This is the same short-window issue as before (item 6).
- **Kept on purpose:** the Résumé slider and skill counts. I no longer score them.

## 2. Ratings

| Item                        | R1  | R22 | R23 | Note                                                                                                               |
| --------------------------- | --- | --- | --- | ------------------------------------------------------------------------------------------------------------------ |
| Nav dock (desktop)          | 8   | 8   | 8   | Unchanged                                                                                                          |
| Nav dock (phone)            | 7   | 7   | 7   | Still 6 tabs                                                                                                       |
| Home hero copy              | 7   | 9.5 | 9.5 | The laptop band is back to full size. The phone wrap still splits "end / to end"                                   |
| Hero stack + trace card     | 5   | 9.5 | 9.5 | The headline leads the illustration again at 1024–1279 (+). The trace card is still cropped by the fold on laptops |
| Hero CTAs                   | 7   | 9   | 9   | 40 px higher at 1024×768. Below the fold at 1152×720                                                               |
| Bento: Now card             | 7   | 8   | 8   | Bullets still repeat Path and Résumé                                                                               |
| Bento: Remote map           | 6   | 7.5 | 7.5 | Lower third still sparse                                                                                           |
| Bento: expo-in-app-updates  | 8   | 8.5 | 8.5 | Stars still "Oct 27, 2026"                                                                                         |
| Work cards (home)           | 7   | 9   | 9   | Unchanged                                                                                                          |
| Career path                 | 7   | 9   | 9   | Not re-checked                                                                                                     |
| Feature pillars             | 4   | 8   | 8   | Unchanged                                                                                                          |
| Testimonial                 | 8   | 9   | 9   | Unchanged                                                                                                          |
| Background                  | 6   | 6.5 | 6.5 | "2020 / 2026" pair still there                                                                                     |
| Contact (home)              | 8   | 8.5 | 8.5 | Unchanged                                                                                                          |
| Contact strip (other pages) | 6   | 6.5 | 6.5 | Still a different design                                                                                           |
| Footer                      | 6   | 7.5 | 7.5 | Unchanged                                                                                                          |
| Command palette             | 8   | 8   | 8   | Unchanged                                                                                                          |
| Buttons                     | 6   | 8.5 | 8.5 | Unchanged                                                                                                          |
| Work index                  | 6   | 9   | 9   | Unchanged                                                                                                          |
| Project detail (Kuno)       | 7   | 10  | 10  | Unchanged                                                                                                          |
| Story                       | 7   | 9.5 | 9.5 | Unchanged                                                                                                          |
| Résumé                      | 7   | 8.5 | 8.5 | Desktop Wisp still in the right margin                                                                             |
| Links                       | 7   | 8   | 8   | Unchanged                                                                                                          |
| Field notes                 | 3   | 6   | 6   | Still no notes (content)                                                                                           |
| 404                         | 7   | 7.5 | 7.5 | Unchanged                                                                                                          |
| Phone layouts               | 6   | 10  | 10  | Unchanged                                                                                                          |
| Wisp                        | 7   | 9.5 | 9.5 | Full stop holds 360–2560 and clears the laptop tabs. Résumé desktop perch and the peek-over-cards rule are left    |

## 3. Regressions

- None. Measured headline, perch and tab clearance at 13 widths. Still diffs against R22 are limited to Wisp and animation frames.
- The R22 side effect (a 37 px headline at 1024 px) is resolved.
- Not re-checked: reduced motion, the edge peek, and Career path.

## 4. What still stands between this and a 10 (ranked)

1. **GitHub stars date** (content). "Oct 27, 2026" sits next to "Dec 20–26, 2026" on home and on the Résumé. Refresh it with npm, or show one "as of" date for the tile. It is the only stale fact a hiring reader will see, and it has been #1 for two rounds.
2. **Desktop Résumé perch** (design). Wisp rests in the right margin (x about 1316 at 1440) instead of after "Sohel Islam Imran". This is the only page where it is not part of the type.
3. **Peek rule over cards and empty space** (design). From R20, not re-measured: home 390/4800 over "running…", and 320/1200 inside the trace card. When the rest point is over a card, perch on the nearest heading or peek from the edge.
4. **Phone headline phrase split** (content + design). "end / to end" breaks the idiom. Make "end to end" non-breaking, or use a phone wrap like "I build products / end to end, secure / at every layer". Keep the three-line shape and the perch.
5. **Now card overlap** (design + content). Cut it to one line plus the demo.
6. **Short laptop windows** (design). The CTAs are at or below the fold at 1152×720 (y 736), 1440×700 and 1280×640. The trace card's body is cropped at 1024–1279. Tighten the hero's top padding when the window is 800 px tall or less, or move the trace card below the tabs only on taller screens.
7. **Hero chrome** (design). Drop the "Stack trace" eyebrow.
8. **Small items** (design, except where marked):
   - Field notes has no notes yet (content).
   - Use the home contact block on every page.
   - Phone nav down to 5 tabs.
   - Background "2020 / 2026" pair.
   - Remote tile's lower third.
   - 404 mini terminal.
   - "Copy email" first in the palette.
   - Make the count-up about 0.9 s.
