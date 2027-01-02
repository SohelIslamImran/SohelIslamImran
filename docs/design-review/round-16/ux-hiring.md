# Round 16: UX + hiring manager review

## 1. Overall: 9.3 / 10 (R1 6.5, R3 7.5, R4 8.0, R5 8.1, R6 8.2, R7 8.4, R8 8.7, R9 8.8, R10 8.9, R11 8.9, R12 9.0, R13 9.1, R14 9.2, R15 9.2)

Would I reach out? Yes, as in R15. All five claimed changes are real. Two of them close items from my R15 list. On phones, Wisp's margin rest no longer looks like a mistake. It now sits about 40% past the right edge (body 52 px wide, 17–22 px off-screen) with both eyes and the mouth in view, so it reads as a creature peeking in from the side, not a face cropped by accident. That turns my most visible phone flaw into a deliberate pose. Short laptop windows also got a real fix. Below 800 px tall the hero starts 40 px higher (h1 top 288 vs 328 at 1440×900), and the CTAs now clear the fold at 1366×768 (bottom 698) and 1024×768 (bottom 762). The pillar grid is three columns from 768 px, which removes the long two-column strip on tablets. The stack tour's panel changes are now a short overlapping crossfade (about 0.2–0.25 s, the outgoing panel at 0.1 while the incoming one is at 0.5), so there is no empty beat between layers. Kuno's API and Release rows now say "In 2 highlights" and "In 1 highlight" instead of "In the highlights". That is more honest, but it still tells a recruiter nothing about what the API or Release work was. The home full stop is still lost after arrival at 390/414 and 1280/1366, and it is still the item that matters most. The October npm and GitHub figures are still on a late-December page. The score moves up by a tenth: the gains are real and polish-level, and the top two content and design items are unchanged.

Verified live (127.0.0.1:4392, Playwright with swiftshader, `/tmp/critic-ux/r16.mjs`, `r16b.mjs`, `r16c.mjs`, `r16d.mjs`):

- **Pillar controls are three columns from 768 px: true.** 390 → one column (350×68). 640 and 767 → two columns (290 and 349 px). 768 → three columns of 230×68, a clean 3×2 grid. 1024 and 1440 → six columns (141×85, 183×85). At 768 there is about 180 px of empty space under the grid before "Background", which looks like room held for the detail panel.
- **Stack panels crossfade with a shorter gap: true** at 1440×900. Layer changes at 6.8, 8.5, 10.2, 11.9, 13.6 and 15.1 s (back to Interface). Each change finishes its opacity ramp in about 0.2–0.27 s, and the two panels overlap, so no frame is empty.
- **Wisp's phone peek hides about half of it: true, about 40%.** Right margin at rest is −17 to −22 px on home and /work at 320 and 390, with a 52 px body. The stills (`r16-edge390_work1200`, `r16-edge320_2400`, after `phone-dark-home-05`) show the face whole and the body cut. At 320 on home 2400 it sits just right of the Kuno card's "Visit site" button and touches the card border. It no longer covers the button.
- **The hero tightens on laptop windows under 800 px tall: true.** h1 top is 288 at 1440×700/800 and 328 at 1440×900. CTA bottoms: 1366×768 → 698 (clear), 1024×768 → 762 (clear by 6 px), 1280×720 → 694 (clear), 1440×700 → 702 (2 px under the fold), 1280×640 → 694 (below). The trace card's lower edge is still below the fold at 1366×768 (773) and 1280×720 (774), but its title, copy and chips show.
- **Kuno layers without tags say how many highlights cover them: true.** "API · In 2 highlights", "Release · In 1 highlight". The others say "Built with React / PostgreSQL / SSO / OIDC / AWS".
- **Home hero Wisp (2 s steps):** unchanged from R15. 320 gap 29. 390 dy −149 and 414 dy −146 (it moves to the status line by 4 s). 1280 gap 101, 1366 gap 66, 1440 gap 36 on the line.
- **Content unchanged:** home still shows "Oct 19–25, 2026" and "Oct 27, 2026".

## 2. Ratings

| Item                        | R1  | R15 | R16 | Note                                                                                                               |
| --------------------------- | --- | --- | --- | ------------------------------------------------------------------------------------------------------------------ |
| Nav dock (desktop)          | 8   | 8   | 8   | Unchanged                                                                                                          |
| Nav dock (phone)            | 7   | 7   | 7   | Still 6 tabs                                                                                                       |
| Home hero copy              | 7   | 9.5 | 9.5 | Unchanged                                                                                                          |
| Hero stack + trace card     | 5   | 9.5 | 9.5 | Overlapping crossfade, no empty beat (+, small)                                                                    |
| Hero CTAs                   | 7   | 8.5 | 9   | Clear the fold at 1366×768, 1280×720 and 1024×768 (+). Still 2 px under at 1440×700                                |
| Bento: Now card             | 7   | 8   | 8   | Bullets still repeat Path and Résumé                                                                               |
| Bento: Remote map           | 6   | 7.5 | 7.5 | Lower third still sparse                                                                                           |
| Bento: expo-in-app-updates  | 8   | 8   | 8   | October figures on Dec 27 (CMS)                                                                                    |
| Work cards (home)           | 7   | 9   | 9   | Unchanged                                                                                                          |
| Career path                 | 7   | 9   | 9   | Unchanged                                                                                                          |
| Feature pillars             | 4   | 7.5 | 8   | 3×2 at 768 to 1023, so tablets no longer get a long two-column strip (+). Empty band under the grid at 768         |
| Testimonial                 | 8   | 9   | 9   | Unchanged                                                                                                          |
| Background                  | 6   | 6.5 | 6.5 | "2020 / 2026" pair still there                                                                                     |
| Contact (home)              | 8   | 8.5 | 8.5 | Unchanged                                                                                                          |
| Contact strip (other pages) | 6   | 6.5 | 6.5 | Still a different design                                                                                           |
| Footer                      | 6   | 7.5 | 7.5 | Unchanged                                                                                                          |
| Command palette             | 8   | 8   | 8   | Unchanged                                                                                                          |
| Buttons                     | 6   | 8.5 | 8.5 | Unchanged                                                                                                          |
| Work index                  | 6   | 8.5 | 8.5 | Phone peek now reads as intentional                                                                                |
| Project detail (Kuno)       | 7   | 9   | 9   | "In 2 highlights" / "In 1 highlight" is more honest, but still says nothing about the work                         |
| Story                       | 7   | 8.5 | 8.5 | Unchanged                                                                                                          |
| Résumé                      | 7   | 8.5 | 8.5 | Unchanged; sidebar still busy                                                                                      |
| Links                       | 7   | 8   | 8   | Clean                                                                                                              |
| Field notes                 | 3   | 5   | 5   | Unchanged                                                                                                          |
| 404                         | 7   | 7   | 7   | Unchanged                                                                                                          |
| Phone layouts               | 6   | 9   | 9   | Peek replaces the accidental clip (+). Hero full stop still lost at 390/414                                        |
| Wisp                        | 7   | 8.5 | 9   | Phone margin rest is a deliberate peek with the face whole (+). Hero full stop still lost at 360–414 and 1280/1366 |

## 3. Regressions

- None found. Pillars, tour, hero and Kuno all behave as claimed, and the sampled R16 stills (desktop home 00, Kuno 01, phone home 05, phone résumé 01) match R15 apart from the claimed changes.
- Watch item: at 320, home 2400, the peeking Wisp touches the Kuno card's right border next to "Visit site". It no longer covers the button, but it is tight.
- Not re-checked: reduced-motion face changes, light theme beyond the stills, Story chapter headers at phone sizes.

## 4. What still stands between this and a 10 (ranked)

1. **Wisp keeps the home full stop after arrival** (design). At 390/414 it moves about 150 px up to the status line by 4 s. At 1280 it sits 101 px past "layer" and at 1366 66 px past it. 320 (gap 29), 1024 (on the line, see `r16-hero1024x768`) and 1440 (gap 36) show it fits. Use one rule at every width: last line end + about 0.6 em, centred on that line.
2. **Kuno API and Release rows** (content). A count of highlights is not a reason to keep reading. Name the work: for example "API · Typed contracts, end-to-end tests" and "Release · CI checks, rollback path". The résumé already has that wording.
3. **expo-in-app-updates figures** (content). October figures on a late-December page. Show a rolling "last 7 days" figure or refresh on a schedule.
4. **Résumé sidebar** (design, owner choice). The slider and skill chip counts are still the busiest part of a page a recruiter scans in 30 s. Collapse them under the role list. Give "Shipping since 2021" a detail line.
5. **Now card overlap** (design + content). Path opens the Lead role, so the Now bullets repeat it. Cut them to one line plus the demo.
6. **Very short windows** (design). 1440×700 puts the CTAs 2 px under the fold, and 1280×640 puts them below it. Add a step below about 720 px tall: drop the "Stack trace · one request, six layers" eyebrow, or tighten the avatar block, so the CTAs clear.
7. **Hero chrome** (design). Drop the eyebrow and keep one control. This also helps item 6.
8. **Desktop perches on inner pages** (design). Wisp rests far from the page heading in the top-right margin. Perch it at the heading line end as phone /work does, or accept the margin as the desktop rest.
9. **Pillars at tablet width** (design). Close the roughly 180 px empty band under the 3×2 grid at 768, or show the first pillar's detail there by default.
10. **Small items** (design). Use the home contact block on every page. Work index heading at about 60%. Phone nav down to 5 tabs. Drop the nav progress hairline. Background 2020 / 2026 pair. 404 mini terminal. "Copy email" first in the palette. Fill the Remote tile's lower third. Field notes still thin (content).
