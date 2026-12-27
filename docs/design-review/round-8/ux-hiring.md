# Round 8: UX + hiring manager review

## 1. Overall: 8.7 / 10 (R1 6.5, R3 7.5, R4 8.0, R5 8.1, R6 8.2, R7 8.4)

Would I reach out? Yes, and faster than in R7. This round finally changes the first screen, which my last three reports named as the main gap. In the first 200 px a recruiter now reads "Lead Full Stack Engineer at Kuno" (17 px/600, heavier than the 15 px/400 name) and then "Open to new roles · Remote from Dhaka, Bangladesh" in plain sans. The whole trace card, log grid included, ends at y=871 inside the 1440x900 viewport. Role, seniority, availability, location and the proof device are all above the fold. On phone the role, availability and location sit above the headline too. The slogan is still the H1, but it now follows the facts, so it reads as a pitch, not a riddle. Supports, résumé dates, 44 px targets and Kuno clearance are all fixed as claimed. One claim holds only partly: Wisp keeps off cards most of the time, but at rest it can still sit on a card's edge. What stops this at 8.7 is mostly content now: five of six Kuno layers say "In the highlights", the open-source figures are two months old, the résumé slider and chip counts remain, and Path, Now and Remote overlap. Design debt is down to a few small items.

Verified live (127.0.0.1:4392, Playwright, `/tmp/critic-ux/chk8.mjs`, `wisp8.mjs`):

- Hero order: Confirmed. Name 15 px/400 (top 141). Role 17 px/600 (top 162). Availability and location in Geist 15 px with no text-transform (top 214). H1 at 72 px (top 269). The "OPEN TO NEW ROLES" mono caps are gone.
- Trace card above the fold: Confirmed. The card spans y 556-871 at 1440x900, so the four log rows and the 16 px bottom padding are visible. The "Stack trace · one request, six layers" eyebrow and the Pause / Pull apart controls remain, and the stack moved up about 24 px to make room.
- Wisp off cards at rest: Partly true. After a 5 s settle, the body (58 px) sat in gutters or gaps at scrollY 900 (above the Kuno card's corner), 1800 (the gap between the Tilleli and expo cards) and 5400. At scrollY 3600 it rested at x 1304-1362, on the Remote tile's right edge (the tile ends at 1320) and about 20 px from "Paris.". At 4500 it sat 20 px right of the "Bugfixers" heading, with its glow over the text. In the phone still `phone-dark-home-01` it sits on the selected "API" layer chip. That is better than R7, but not yet "keeps off".
- Supports heading: Confirmed. One line, "Your users never notice any of this. That's the point: pull one out below.", under a sentence-case "Every support in place" status. The R7 H2 + subhead pair is gone.
- Résumé dates: Confirmed. "Dec 2023 – present", "Mar 2026 – present" and the other ranges are Geist 14 px, no caps.
- 44 px targets: Confirmed. Story "The short version" pill is 173x44. The metric source links ("npm downloads · Oct 19–25, 2026", "GitHub stars · Oct 27, 2026") are 142x60 on phone.
- Kuno layer map: Confirmed. Bottom plate ends at 1979 and the hint box starts at 1998, a 19 px gap (R7: 2-3 px). That meets the 16 px ask.

## 2. Ratings

| Item                        | R1  | R7  | R8  | Note                                                                                                                           |
| --------------------------- | --- | --- | --- | ------------------------------------------------------------------------------------------------------------------------------ |
| Nav dock (desktop)          | 8   | 8   | 8   | Unchanged; progress hairline remains                                                                                           |
| Nav dock (phone)            | 7   | 7   | 7   | Still 6 tabs                                                                                                                   |
| Home hero copy              | 7   | 7   | 8.5 | Role leads, heavier than the name. Availability and "Remote from Dhaka" in plain sans before the headline. Slogan still the H1 |
| Hero stack + trace card     | 5   | 7.5 | 8.5 | Whole card inside 1440x900. Eyebrow and two controls remain                                                                    |
| Hero CTAs                   | 7   | 8.5 | 8.5 | Good                                                                                                                           |
| Bento: Now card             | 7   | 7.5 | 7.5 | 4 bullets still repeat Path and Résumé. Its "MAR 2026 - PRESENT" footer is still mono caps, the last date in that style        |
| Bento: Remote map           | 6   | 7   | 7   | Lower third still sparse. Says "now" where everything else says "present"                                                      |
| Bento: expo-in-app-updates  | 8   | 8   | 8   | Source links now 44 px+. Figures dated Oct 19–25 / Oct 27, two months stale on Dec 27 (CMS)                                    |
| Work cards (home)           | 7   | 9   | 9   | Unchanged                                                                                                                      |
| Career path                 | 7   | 8.5 | 8.5 | Lead role still not open by default; side stack still there                                                                    |
| Feature pillars             | 4   | 6   | 6.5 | One heading instead of two, so it reads quicker. The interaction is unchanged (owner keeps it)                                 |
| Testimonial                 | 8   | 9   | 9   | Unchanged                                                                                                                      |
| Background                  | 6   | 6.5 | 6.5 | "2020 / 2026" pair still there                                                                                                 |
| Contact (home)              | 8   | 8.5 | 8.5 | Unchanged                                                                                                                      |
| Contact strip (other pages) | 6   | 6.5 | 6.5 | Still a different design                                                                                                       |
| Footer                      | 6   | 7.5 | 7.5 | Unchanged                                                                                                                      |
| Command palette             | 8   | 8   | 8   | Unchanged                                                                                                                      |
| Buttons                     | 6   | 8.5 | 8.5 | Unchanged                                                                                                                      |
| Work index                  | 6   | 8   | 8   | Heading still display size                                                                                                     |
| Project detail (Kuno)       | 7   | 8.5 | 8.5 | 19 px clearance under the map. Infrastructure now says "Built with AWS", but the other five still say "In the highlights"      |
| Story                       | 7   | 8.5 | 8.5 | Depth pill is a 44 px target. Otherwise unchanged                                                                              |
| Résumé                      | 7   | 8   | 8.5 | Dates in plain sans, so the page has one date style. Slider, chip counts and the thin "Shipping since 2021" tile remain        |
| Links                       | 7   | 8   | 8   | Clean                                                                                                                          |
| Field notes                 | 3   | 5   | 5   | Still in nav (owner)                                                                                                           |
| 404                         | 7   | 7   | 7   | Unchanged                                                                                                                      |
| Phone layouts               | 6   | 8   | 8.5 | The hero gives role, availability and location before the headline. Story chapter headers still list every layer               |
| Wisp                        | 7   | 8.5 | 8.5 | Mostly settles in gutters now. Can still rest on a card edge (Remote tile) or a phone layer chip                               |

## 3. Regressions

- None that cost points.
- Hero stack moved up about 24 px and now sits closer to the nav (the eyebrow is at y≈113). It is fine, but the right column now starts higher than the left column's avatar, so the two columns don't share a top line.
- Supports status "Every support in place" is now sentence-case sans while other section eyebrows ("WORK", "AT A GLANCE", "PATH") stay mono caps. That is defensible as a status line rather than an eyebrow, but it is one more label style.

## 4. What still stands between this and a 10 (ranked)

1. **Kuno layer map labels** (content). Replace "In the highlights" on Interface, API, Data, Security and Release with each layer's short highlight title, as Infrastructure now does ("Built with AWS"). This is the most visible piece of filler left on the strongest project page.
2. **Résumé sidebar** (design, owner choice). Drop the skill chip counts (React 4, TypeScript 5…) and the year slider. A hiring manager reads the counts as noise and the slider as a toy. Also give "Shipping since 2021" a detail line ("Remote since 2021") to balance the Location tile.
3. **Wisp rest spots** (design). Make the rest spot reject any position within about 24 px of a card border or text box. Today it can still sit on the Remote tile's edge at 1440 and on the phone layer chips.
4. **expo-in-app-updates figures** (content). The figures carry October dates on a December page. Refresh them on a schedule, or show a rolling "last week" figure with the date in the link's title.
5. **Path / Now / Remote overlap** (design). Open the Lead role in Path by default or drop the side stack. Cut the Now card to one line plus the demo instead of four bullets that repeat Path. Use plain-sans dates on the Now footer, and "present" instead of "now" on the Remote tile.
6. **Hero chrome** (design). The role-first fix landed. What remains is the "Stack trace · one request, six layers" eyebrow and two pill controls above the stack. One control (Pause) and no eyebrow would let the diagram start level with the avatar.
7. **Story phone chapter headers** (design). Show only the layers each chapter adds.
8. **Contact strip** (design). Use the home contact block on every page.
9. **Field notes** (content). Hide it from the nav until a post exists.
10. **Background / feature pillars** (design, owner choice). Drop the 2020 / 2026 pair. The pillars read better with one heading, but six plain lines would still be faster.
11. **Small design items.** Work index heading at about 60%. Phone nav to 5 tabs. Drop the nav progress hairline. Drop the 404 mini terminal. Put "Copy email" first in the palette. Tokenise the remaining literal durations (220/240/520 ms and the 400-900 ms reveal tier).
