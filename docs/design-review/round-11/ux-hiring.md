# Round 11: UX + hiring manager review

## 1. Overall: 8.9 / 10 (R1 6.5, R3 7.5, R4 8.0, R5 8.1, R6 8.2, R7 8.4, R8 8.7, R9 8.8, R10 8.9)

Would I reach out? Yes, as in R10. On desktop the headline finally works the way the concept wants. "secure at every layer" is its own last line, and Wisp rests about 35 px after "layer", centred on the line, at 1440, 1536 and 1920. It reads as the sentence's full stop, not a drop floating near the headline. That fixes R10's main regression. The short-window change half works. At 1280×800 the trace log is gone and the whole card (title, copy, chips) fits above the fold. At 1440×700 and 1280×640 the card is still cut, and so are the CTAs. On a phone, the new nearest-heading rest is an improvement: the Remote card's heading line end beats R10's Now card corner. So the score stays at 8.9 and does not go up, because the same change that fixed desktop broke the phone hero. At 390 px the forced break gives four lines with "secure" alone on line 3 ("I build products / end to end, / secure / at every layer"). Wisp rests beside lines 1–2, not after "layer". That is the first thing a phone visitor sees, and the orphan is the kind of flaw R10 had just removed on desktop. The content list (Kuno fallbacks, October figures, résumé counts and slider, Now/Path overlap) is unchanged.

Verified live (127.0.0.1:4392, Playwright with swiftshader, `/tmp/critic-ux/r11.mjs`, `r11b.mjs`; 6–8 s settle at each stop):

- **Last line on its own, Wisp right after "layer" (desktop): true at most widths.** The gap from "layer" to Wisp's left edge is 1024: 48 px, 1280: 100 px, 1366: 66 px, 1440: 35 px, 1536: 35 px, 1920: 35 px. Wisp's centre lines up with the last line's centre. 1280 is the outlier: at 100 px it reads as a gap again (line ends 527, Wisp 627–685).
- **The same change on a phone (390×844): regression.** The headline is 4 lines with "secure" orphaned. Wisp's box is at y 172–285, but the last line is at y 302–356, so Wisp sits beside "products / end to end," and not after "layer" (which ends at x 280, leaving about 110 px free on that line).
- **Phone: Wisp rests at the nearest heading's line end when every float spot would cover something: true.** At 5200 it now sits at the right edge of the Remote card, level with "Teams in New Jersey, then Paris.", clear of text (R10: on the Now card's corner). At 6400 it is at "Bugfixers"' line end. At 4200 it is level with "Where things stand.". Because this is now the deliberate rule, I no longer count the heading line end as a fault. On a heading it reads as punctuation.
- **The trace log hides on short desktop windows so the card fits: partly true.** 1280×800: log hidden, card bottom at about 772, fits. 1440×700 and 1280×640: the log is hidden, but the card is still cut at the fold (the 1440×700 copy is cut mid-line). CTAs: the bottom is at 712 at 1280×720, 716 at 1366×768 and 780 at 1024×768. At 1024×768, "See the work" is clipped by the fold.
- **Desktop home rest spots: unchanged from R10.** 900 peeks onto the Kuno card's top edge. 1800 is in the gap between the Tilleli and expo cards. 2700, 3600, 5400 and 6300 are in the right gutter. 4500 is at "Bugfixers"' line end.
- **Unchanged:** Kuno still has 5 "Built with" and 2 "In the highlights". Figures still read "Oct 19–25, 2026" / "Oct 27, 2026" on Dec 27. The résumé still has chip counts and the year slider.

## 2. Ratings

| Item                        | R1  | R10 | R11 | Note                                                                                                                                                         |
| --------------------------- | --- | --- | --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Nav dock (desktop)          | 8   | 8   | 8   | Unchanged; progress hairline remains                                                                                                                         |
| Nav dock (phone)            | 7   | 7   | 7   | Still 6 tabs                                                                                                                                                 |
| Home hero copy              | 7   | 9   | 9   | Desktop: three lines, last line on its own, reads well. Phone: orphan "secure" (−), see Phone layouts                                                        |
| Hero stack + trace card     | 5   | 8.5 | 8.5 | Log hides at 800 tall and the card fits (+). Still cut at 700 and below; eyebrow and two pills remain                                                        |
| Hero CTAs                   | 7   | 8.5 | 8.5 | Fine at 900 tall; below or at the fold at 1024×768 and 1440×700                                                                                              |
| Bento: Now card             | 7   | 8   | 8   | 4 bullets still repeat Path and Résumé                                                                                                                       |
| Bento: Remote map           | 6   | 7.5 | 7.5 | Lower third still sparse                                                                                                                                     |
| Bento: expo-in-app-updates  | 8   | 8   | 8   | Oct figures on Dec 27 (CMS). The live phone mock was blank at rest in one frame again                                                                        |
| Work cards (home)           | 7   | 9   | 9   | Unchanged                                                                                                                                                    |
| Career path                 | 7   | 8.5 | 8.5 | Lead role still not open by default                                                                                                                          |
| Feature pillars             | 4   | 6.5 | 6.5 | Unchanged (owner keeps the interaction)                                                                                                                      |
| Testimonial                 | 8   | 9   | 9   | Unchanged                                                                                                                                                    |
| Background                  | 6   | 6.5 | 6.5 | "2020 / 2026" pair still there                                                                                                                               |
| Contact (home)              | 8   | 8.5 | 8.5 | Unchanged                                                                                                                                                    |
| Contact strip (other pages) | 6   | 6.5 | 6.5 | Still a different design                                                                                                                                     |
| Footer                      | 6   | 7.5 | 7.5 | Unchanged                                                                                                                                                    |
| Command palette             | 8   | 8   | 8   | Unchanged                                                                                                                                                    |
| Buttons                     | 6   | 8.5 | 8.5 | Unchanged                                                                                                                                                    |
| Work index                  | 6   | 8   | 8   | Heading still display size                                                                                                                                   |
| Project detail (Kuno)       | 7   | 9   | 9   | API and Release still "In the highlights"                                                                                                                    |
| Story                       | 7   | 8.5 | 8.5 | Unchanged                                                                                                                                                    |
| Résumé                      | 7   | 8.5 | 8.5 | Wisp in the gutter. Slider, chip counts and the thin "Shipping since" tile remain                                                                            |
| Links                       | 7   | 8   | 8   | Clean                                                                                                                                                        |
| Field notes                 | 3   | 5   | 5   | Unchanged                                                                                                                                                    |
| 404                         | 7   | 7   | 7   | Unchanged                                                                                                                                                    |
| Phone layouts               | 6   | 8.5 | 8   | Hero is now 4 lines with "secure" orphaned on line 3 (−). Story chapter headers still list every layer                                                       |
| Wisp                        | 7   | 9   | 9   | Desktop full stop is back after "layer" (+). Phone rest at the heading line end, off tiles (+). Phone hero rest is not after "layer" (−). 100 px gap at 1280 |

## 3. Regressions

- **Phone headline orphans "secure"** (design). At 390 the forced break before "secure at every layer" wraps that line into "secure / at every layer", giving four lines with a one-word third line. R10 had three even lines on phone. Fix it one of two ways. (a) Below the desktop breakpoint, apply the break only where the whole last line fits; otherwise let it flow as in R10 ("end to end, secure / at every layer"). (b) Keep "secure at every layer" whole with `white-space: nowrap` and step the phone size down until it fits (about 37 px at 390, 34 px at 360). (b) keeps the concept, because the last line stays the slogan.
- **Phone Wisp rests beside line 1–2, not after "layer"** (design). The last line ends at x 280 of 390, which leaves room for the 58 px drop. Put the phone hero rest on the last line's end, as on desktop. If it cannot fit after (a) above, put it on the last line's end wherever that lands.
- None other. The desktop change is a clean win.

## 4. What still stands between this and a 10 (ranked)

1. **Phone hero: orphan and full stop** (design). See Regressions. This is the first screen on a phone and the only new flaw this round.
2. **Full-stop gap at 1280 and 1366, and short windows** (design). Make the rest gap one fixed size: about 0.4 em, the 35 px already used at 1440–1920, at every width. 1280 (100 px) and 1366 (66 px) are common laptop widths. On short windows (height under about 760), also tighten the hero's vertical rhythm (eyebrow-to-H1 and H1-to-lede spacing) so the CTAs and the card's copy clear the fold at 1366×768 and 1440×700, not only at 800 tall.
3. **Kuno API and Release labels** (content). Give them a tool ("Built with REST APIs" / "Built with GitHub Actions") or each layer's short highlight title. Two fallbacks remain on the strongest project page.
4. **Résumé sidebar** (design, owner choice). Drop the skill chip counts and the year slider. Give "Shipping since 2021" a detail line.
5. **expo-in-app-updates figures** (content). October figures on a late-December page. Refresh them on a schedule, or show a rolling "last 7 days" figure.
6. **Path / Now overlap** (design + content). Open the Lead role by default or drop the side stack. Cut the Now bullets to one line plus the demo.
7. **Hero chrome** (design). Drop the "Stack trace · one request, six layers" eyebrow and keep one control (Pause). This also helps item 2 on short windows.
8. **Story phone chapter headers** (design). Show only the layers each chapter adds.
9. **Contact strip** (design). Use the home contact block on every page.
10. **Small items** (design). Work index heading at about 60%. Phone nav down to 5 tabs. Drop the nav progress hairline. Background 2020 / 2026 pair. Drop the 404 mini terminal. Put "Copy email" first in the palette. Fill or shorten the Remote tile's lower third. Lift the desktop 900 peek 8–12 px off the Kuno card edge.
