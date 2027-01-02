# Round 9: UX + hiring manager review

## 1. Overall: 8.8 / 10 (R1 6.5, R3 7.5, R4 8.0, R5 8.1, R6 8.2, R7 8.4, R8 8.7)

Would I reach out? Yes. The first screen still does its job: role, seniority, availability, location and the trace card are all inside 1440x900. This round is a cleanup round, and almost every claim holds. The Now tile footer is now "Mar 2026 – present" in Geist 14 px, so the home page has one date style. The Remote tile says "present" too, so "now" no longer competes with it. Every metric and LinkedIn link I measured is 44 px or taller. Four of the six Kuno layers now name a tool. Wisp is the biggest gain: on desktop it settles in the right gutter (x 1351-1409, past the 1320 card edge) at four of seven scroll stops. The +0.1 is small because what is left is the same content list as R8, and most of it is owner territory. API and Release still say "In the highlights". The open-source figures are now two months old. The résumé slider and chip counts remain. The Now card's four bullets still repeat Path and the résumé. Wisp also still parks beside the "Bugfixers" heading on both widths.

Verified live (127.0.0.1:4392, Playwright with swiftshader, `/tmp/critic-ux/chk9.mjs`, `k9.mjs`; 6 s settle at each stop):

- Wisp off cards at rest: Mostly true. Desktop body positions: 0 at the H1's full stop (by design); 900 at y 369-427 and 1800 at y 557-615, peeking over the top edge of the next card from the gap (it touches the border by about 6 px, glow on the card); 2700, 3600, 5400 and 6300 in the right gutter, clear of everything (R8: on the Remote tile edge at 3600, now fixed). At 4500 it still sits about 20 px right of "Bugfixers", in the heading's line box. Phone: 700 beside the stack, clear; 1500 and 2400 peeking from the gap between cards, as claimed; 5200 on the Now card's bottom-right corner; 6400 beside "Bugfixers" again. The phone hero still `phone-dark-home-01` shows it on the selected "API" chip's corner, but live at rest it sat clear of the chips.
- Motes and fireflies off text: True in every still I sampled (home, story, résumé, links). Stray motes sit in the margins (for example the left edge of `phone-dark-resume-01`).
- Kuno layer list: Partly true. Interface "Built with React", Data "Built with PostgreSQL", Security "Built with SSO / OIDC", Infrastructure "Built with AWS". API and Release still fall back to "In the highlights".
- 44 px targets: Confirmed. "Read it on LinkedIn" is 151x44 on both widths. The metric links are 203x46 and 159x46 on desktop, 142x64 on phone.
- Now tile date and "present": Confirmed. "Mar 2026 – present" is Geist 14 px with no text-transform. Remote tile "Dec 2023 – present". Work cards, Kuno "Period" and résumé all use "present". The only mono caps left on that tile is its "NOW" eyebrow, which matches the other eyebrows.

## 2. Ratings

| Item                        | R1  | R8  | R9  | Note                                                                                                                  |
| --------------------------- | --- | --- | --- | --------------------------------------------------------------------------------------------------------------------- |
| Nav dock (desktop)          | 8   | 8   | 8   | Unchanged; progress hairline remains                                                                                  |
| Nav dock (phone)            | 7   | 7   | 7   | Still 6 tabs                                                                                                          |
| Home hero copy              | 7   | 8.5 | 8.5 | Unchanged. Role leads, slogan is still the H1                                                                         |
| Hero stack + trace card     | 5   | 8.5 | 8.5 | Unchanged. Eyebrow and two pill controls remain above the stack                                                       |
| Hero CTAs                   | 7   | 8.5 | 8.5 | Good                                                                                                                  |
| Bento: Now card             | 7   | 7.5 | 8   | Footer date now plain sans "present". The 4 bullets still repeat Path and Résumé                                      |
| Bento: Remote map           | 6   | 7   | 7.5 | Says "present" now. Lower third still sparse                                                                          |
| Bento: expo-in-app-updates  | 8   | 8   | 8   | Targets fine (203x46). Figures still dated Oct 19–25 / Oct 27 on Dec 27 (CMS)                                         |
| Work cards (home)           | 7   | 9   | 9   | Unchanged                                                                                                             |
| Career path                 | 7   | 8.5 | 8.5 | Lead role still not open by default; side stack still there                                                           |
| Feature pillars             | 4   | 6.5 | 6.5 | Unchanged (owner keeps the interaction)                                                                               |
| Testimonial                 | 8   | 9   | 9   | "Read it on LinkedIn" now 44 px tall                                                                                  |
| Background                  | 6   | 6.5 | 6.5 | "2020 / 2026" pair still there                                                                                        |
| Contact (home)              | 8   | 8.5 | 8.5 | Unchanged                                                                                                             |
| Contact strip (other pages) | 6   | 6.5 | 6.5 | Still a different design                                                                                              |
| Footer                      | 6   | 7.5 | 7.5 | Unchanged                                                                                                             |
| Command palette             | 8   | 8   | 8   | Unchanged                                                                                                             |
| Buttons                     | 6   | 8.5 | 8.5 | Unchanged                                                                                                             |
| Work index                  | 6   | 8   | 8   | Heading still display size                                                                                            |
| Project detail (Kuno)       | 7   | 8.5 | 9   | 4 of 6 layers name a tool. API and Release still "In the highlights"                                                  |
| Story                       | 7   | 8.5 | 8.5 | Unchanged                                                                                                             |
| Résumé                      | 7   | 8.5 | 8.5 | Slider, chip counts and the thin "Shipping since" tile remain                                                         |
| Links                       | 7   | 8   | 8   | Clean                                                                                                                 |
| Field notes                 | 3   | 5   | 5   | Not in the dock or footer I saw; page itself unchanged                                                                |
| 404                         | 7   | 7   | 7   | Unchanged                                                                                                             |
| Phone layouts               | 6   | 8.5 | 8.5 | Unchanged. Story chapter headers still list every layer                                                               |
| Wisp                        | 7   | 8.5 | 9   | Desktop rests in the gutter or peeks from gaps. Still sits beside "Bugfixers" and, on phone, on the Now card's corner |

## 3. Regressions

- None that cost points.
- On desktop, when Wisp peeks from the gap above a card (scroll 900, 1800), its glow washes over the card's top edge. That is the intended peek, but the glow makes it look like it is sitting on the card. A slightly higher rest, 8-12 px above the border, would read as clearly "in the gap".

## 4. What still stands between this and a 10 (ranked)

1. **Kuno API and Release labels** (content). Give them a tool too ("Built with TypeScript" or "Built with REST APIs"; "Built with GitHub Actions"), or each layer's short highlight title. Two fallbacks on the strongest project page still read as filler.
2. **Résumé sidebar** (design, owner choice). Drop the skill chip counts (React 4, TypeScript 5…) and the year slider. A hiring manager reads the counts as noise and the slider as a toy. Give "Shipping since 2021" a detail line to balance the Location tile.
3. **expo-in-app-updates figures** (content). October figures on a late-December page. Refresh them on a schedule, or show a rolling "last 7 days" figure.
4. **Path / Now overlap** (design + content). Open the Lead role in Path by default or drop the side stack. Cut the Now card's four bullets to one line plus the demo. The bullets are a copy of the résumé's Lead role.
5. **Wisp rest spots near headings** (design). Keep the rest spot out of a heading's line box, at least 24 px clear, unless it is the H1's full stop. Today it sits beside "Bugfixers" on both widths. On phone, also keep it off the Now card's corner. Lift the desktop gap peek 8-12 px so the glow doesn't sit on the card.
6. **Hero chrome** (design). Drop the "Stack trace · one request, six layers" eyebrow and keep one control (Pause), so the diagram starts level with the avatar.
7. **Story phone chapter headers** (design). Show only the layers each chapter adds.
8. **Contact strip** (design). Use the home contact block on every page.
9. **Background / feature pillars** (design, owner choice). Drop the 2020 / 2026 pair. Six plain lines would beat the pillars for speed.
10. **Small design items.** Work index heading at about 60%. Phone nav down to 5 tabs. Drop the nav progress hairline. Drop the 404 mini terminal. Put "Copy email" first in the palette. Give the Remote tile's lower third something to hold, or shorten the tile.
