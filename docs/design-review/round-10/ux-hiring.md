# Round 10: UX + hiring manager review

## 1. Overall: 8.9 / 10 (R1 6.5, R3 7.5, R4 8.0, R5 8.1, R6 8.2, R7 8.4, R8 8.7, R9 8.8)

Would I reach out? Yes. The first screen still does its job, and this round it looks better. The headline is three lines at every desktop width I measured: "I build products / end to end, secure / at every layer". In R9 at 1440 it broke into four lines and left "secure" alone on its line. The type is calmer and the CTAs sit about 45 px higher. On the résumé, Wisp now rests in the right gutter, clear of the sheet, at every scroll stop. On the home page, the looping work-card illustrations really do pause when they are off screen. The fireflies stayed in the margins in every still I sampled. All four claims hold. I give +0.1 and not more for two reasons. The rest of the list is the same content list as R9: the API and Release fallbacks, October figures in late December, the résumé slider and counts, and the Now/Path overlap. There is also one new cost. With the shorter last line, Wisp's full stop at rest now sits about 150 px past "layer", out at the right edge of the headline box. It reads as a drop floating near the headline, not as its full stop.

Verified live (127.0.0.1:4392, Playwright with swiftshader, `/tmp/critic-ux/h10.mjs`, `s10.mjs`, `chk10.mjs`; 6 s or more settle at each stop):

- Headline three lines at 1024–1920: **True.** 1024: 48 px, 3 lines. 1280: 58.9 px, 3 lines. 1440: 66.2 px, 3 lines. 1920: 68 px, 3 lines. No orphaned word.
- Wisp treats the résumé sheet as the page: **True on desktop.** Sheet x 190–1250 (the back sheet edge is about 1270). Wisp rests at x 1316–1374 at scroll 0, 900 and 1800, in the gutter level with the top of the sheet. On phone it rests on the sheet's right edge, in the padding, clear of text. That is fine, because the sheet is the full width there.
- Fireflies fade over text: **True in what I sampled.** Home contact sheet (11 stills), résumé and story: stray motes only in margins and gaps.
- Looping illustrations pause until well inside the window: **True.** At the hero, `document.getAnimations()` shows every `wp-*` work-card loop (Kuno rings and waves) as `paused`. The hero's own loops (`mi-*`) run. In one live frame at 4500 the expo phone mock was blank mid-loop. The stills show it filled, so I am not counting it.
- Home rest spots (desktop): 900 and 1800 peek from the gap onto the next card's top edge, as in R9. 2700, 3600, 5400 and 6300 are in the right gutter (x 1351–1409), clear. 4500 is still right beside "Bugfixers" (x 860–918, in the heading's line box). Phone: 5200 is still on the Now card's bottom-right corner. 6400 is still beside "Bugfixers".
- Kuno: still 5 "Built with" and 2 "In the highlights" (API, Release).
- Figures: still "Oct 19–25, 2026" / "Oct 27, 2026" on Dec 27.

## 2. Ratings

| Item                        | R1  | R9  | R10 | Note                                                                                                                                           |
| --------------------------- | --- | --- | --- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| Nav dock (desktop)          | 8   | 8   | 8   | Unchanged; progress hairline remains                                                                                                           |
| Nav dock (phone)            | 7   | 7   | 7   | Still 6 tabs                                                                                                                                   |
| Home hero copy              | 7   | 8.5 | 9   | Three even lines at 1024–1920, no orphan "secure". Role leads, slogan is still the H1                                                          |
| Hero stack + trace card     | 5   | 8.5 | 8.5 | Unchanged. Eyebrow and two pill controls still above the stack (1024 shortens the eyebrow to "Stack trace")                                    |
| Hero CTAs                   | 7   | 8.5 | 8.5 | Good; sits higher now                                                                                                                          |
| Bento: Now card             | 7   | 8   | 8   | The 4 bullets still repeat Path and Résumé                                                                                                     |
| Bento: Remote map           | 6   | 7.5 | 7.5 | Lower third still sparse                                                                                                                       |
| Bento: expo-in-app-updates  | 8   | 8   | 8   | Figures still dated Oct 19–25 / Oct 27 on Dec 27 (CMS)                                                                                         |
| Work cards (home)           | 7   | 9   | 9   | Illustrations pause off screen; no visible change for a visitor, which is right                                                                |
| Career path                 | 7   | 8.5 | 8.5 | Lead role still not open by default; side stack still there                                                                                    |
| Feature pillars             | 4   | 6.5 | 6.5 | Unchanged (owner keeps the interaction)                                                                                                        |
| Testimonial                 | 8   | 9   | 9   | Unchanged                                                                                                                                      |
| Background                  | 6   | 6.5 | 6.5 | "2020 / 2026" pair still there                                                                                                                 |
| Contact (home)              | 8   | 8.5 | 8.5 | Unchanged                                                                                                                                      |
| Contact strip (other pages) | 6   | 6.5 | 6.5 | Still a different design                                                                                                                       |
| Footer                      | 6   | 7.5 | 7.5 | Unchanged                                                                                                                                      |
| Command palette             | 8   | 8   | 8   | Unchanged                                                                                                                                      |
| Buttons                     | 6   | 8.5 | 8.5 | Unchanged                                                                                                                                      |
| Work index                  | 6   | 8   | 8   | Heading still display size                                                                                                                     |
| Project detail (Kuno)       | 7   | 9   | 9   | API and Release still "In the highlights"                                                                                                      |
| Story                       | 7   | 8.5 | 8.5 | Unchanged                                                                                                                                      |
| Résumé                      | 7   | 8.5 | 8.5 | Wisp now clear of the sheet. Slider, chip counts and the thin "Shipping since" tile remain                                                     |
| Links                       | 7   | 8   | 8   | Clean                                                                                                                                          |
| Field notes                 | 3   | 5   | 5   | Unchanged                                                                                                                                      |
| 404                         | 7   | 7   | 7   | Unchanged                                                                                                                                      |
| Phone layouts               | 6   | 8.5 | 8.5 | Unchanged. Story chapter headers still list every layer                                                                                        |
| Wisp                        | 7   | 9   | 9   | Résumé gutter rest (+). Hero full stop now detached from "layer" (−). Still beside "Bugfixers" on both widths and on the phone Now card corner |

## 3. Regressions

- **The hero full stop is detached** (design). At rest Wisp sits at the right edge of the H1 box, not after the last word. At 1440, "layer" ends at x 534 and Wisp sits at x 683–741, a gap of about 150 px. At 1920 the gap is about 165 px (770 → 937). At 1024 it is about 120 px (330 → 453), close to the diagram's layer chips. In R9 the four-line break put the box edge near "layer", which hid this. Now that the last line is the shortest, the gap shows. Anchor the rest spot to the end of the last line box (a Range on the H1's last text node), with the same small gap a real full stop has. It costs no points on the hero copy, but it keeps Wisp at 9 instead of moving up.
- None other.

## 4. What still stands between this and a 10 (ranked)

1. **Wisp's full stop and heading rest spots** (design). Put the hero rest right after "layer" (see Regressions). Keep every other rest spot out of a heading's line box, at least 24 px clear. Today it sits beside "Bugfixers" on both widths. On phone, keep it off the Now card's corner (5200). Lift the desktop gap peek 8–12 px so the glow doesn't sit on the next card.
2. **Kuno API and Release labels** (content). Give them a tool ("Built with REST APIs" / "Built with GitHub Actions") or each layer's short highlight title. Two fallbacks on the strongest project page still read as filler.
3. **Résumé sidebar** (design, owner choice). Drop the skill chip counts (TypeScript 5, PostgreSQL 2…) and the year slider. A hiring manager reads the counts as noise and the slider as a toy. Give "Shipping since 2021" a detail line to balance the Location tile.
4. **expo-in-app-updates figures** (content). October figures on a late-December page. Refresh them on a schedule, or show a rolling "last 7 days" figure.
5. **Path / Now overlap** (design + content). Open the Lead role in Path by default or drop the side stack. Cut the Now card's four bullets to one line plus the demo.
6. **Hero chrome** (design). Drop the "Stack trace · one request, six layers" eyebrow and keep one control (Pause), so the diagram starts level with the avatar.
7. **Story phone chapter headers** (design). Show only the layers each chapter adds.
8. **Contact strip** (design). Use the home contact block on every page.
9. **Background / feature pillars** (design, owner choice). Drop the 2020 / 2026 pair. Six plain lines would beat the pillars for speed.
10. **Small design items.** Work index heading at about 60%. Phone nav down to 5 tabs. Drop the nav progress hairline. Drop the 404 mini terminal. Put "Copy email" first in the palette. Give the Remote tile's lower third something to hold, or shorten the tile.
