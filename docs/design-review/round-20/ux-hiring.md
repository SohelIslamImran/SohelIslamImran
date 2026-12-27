# Round 20: UX + hiring manager review

## 1. Overall: 9.5 / 10 (R1 6.5, R3 7.5, R4 8.0, R5 8.1, R6 8.2, R7 8.4, R8 8.7, R9 8.8, R10 8.9, R11 8.9, R12 9.0, R13 9.1, R14 9.2, R15 9.2, R16 9.3, R17 9.3, R18 9.4, R19 9.5)

Would I reach out? Yes, the same as last round. This was a small round and both claims hold. On a return visit the Glance numbers show their final value straight away. In R19 they counted up again on every visit, which makes a returning recruiter sit through the trick a second time. After the email is copied, "Press to copy the address." goes away on hover, on focus and on a phone, where it used to show all the time. Both are correct calls about a repeat visitor, and they show someone who thinks past the first impression. That is what I'd hire for. Neither fix changes the score, though. A visitor would only notice either one on a second look, and nothing from the R19 top five has moved. No Wisp code changed (`git diff HEAD~1 -- src/components/wisp src/lib/wisp` is empty), and the home hero numbers are identical to R19. On the phone home page Wisp still sits up on the status line, not at the headline's full stop. Field notes and the desktop Résumé still miss the perch, and the Kuno and October content items are still there.

Verified live (127.0.0.1:4392, Playwright with swiftshader, `/tmp/critic-ux/r20.mjs`, `/tmp/critic-ux/r19.mjs hero`):

- **Counters show their final value on a return visit: true.** On the first visit (1440) the Glance metrics count 74,746,285 → 79,185,302. After a reload in the same session they read 79,185,302 in every sample, with no count. A fresh context (new session) counts again, as intended. Small catch: on that first count, the first sample shows the final values, then **0,0**, then the count. The server-rendered final number flashes before dropping to zero. It is old behaviour, but it is now the only time the count runs, so it is worth smoothing. The session key is the value text (`count-up:<value>`), so two different counters with the same text share one "already counted" flag. That is harmless today. `/work/kuno` has no counters, so I checked the project page only on the home Glance metrics.
- **The copy hint is gone after a copy: true.** Desktop: hover before copying shows "Press to copy the address." (opacity 1). A click shows "Email address copied." and the clipboard holds the address. After 3.3 s, re-hovering or re-focusing shows nothing, so the line is empty. On a 390 phone the hint shows at rest (coarse pointer), and after a tap and 3 s it is gone. It comes back after a reload. That is reasonable, because the state lives in the component and not in storage.
- **Home hero: unchanged from R19.** 1024–1920: gap 21, dy −6 to 0. 320: gap 29, dy 16. 390: gap 58, dy −149. 414: gap 67, dy −146. 768: gap 132, dy 31. 900: gap 169, dy −59.
- **Stills, R19 against R20 (161 pairs):** diffs are small (under 3.3k px) except `phone-dark-home-02` (9.8k). There, Wisp sat after "Work I've shipped." in R19 but floats over the gap above the Kuno card in R20. With no Wisp code change, I read this as capture timing in the scroll peek, not a regression. It does show the phone peek is not settled at that scroll point. The other diffs are counter and Wisp-glow noise. There are no layout changes.

## 2. Ratings

| Item                        | R1  | R19 | R20 | Note                                                                                   |
| --------------------------- | --- | --- | --- | -------------------------------------------------------------------------------------- |
| Nav dock (desktop)          | 8   | 8   | 8   | Unchanged                                                                              |
| Nav dock (phone)            | 7   | 7   | 7   | Still 6 tabs                                                                           |
| Home hero copy              | 7   | 9.5 | 9.5 | Unchanged                                                                              |
| Hero stack + trace card     | 5   | 9.5 | 9.5 | Unchanged                                                                              |
| Hero CTAs                   | 7   | 9   | 9   | Unchanged. Short-window fold not re-measured                                           |
| Bento: Now card             | 7   | 8   | 8   | Bullets still repeat Path and Résumé                                                   |
| Bento: Remote map           | 6   | 7.5 | 7.5 | Lower third still sparse                                                               |
| Bento: expo-in-app-updates  | 8   | 8   | 8   | Counts once per session (+), but the figures are still October's on Dec 27 (CMS)       |
| Work cards (home)           | 7   | 9   | 9   | Unchanged                                                                              |
| Career path                 | 7   | 9   | 9   | Not re-checked                                                                         |
| Feature pillars             | 4   | 8   | 8   | Unchanged                                                                              |
| Testimonial                 | 8   | 9   | 9   | Unchanged                                                                              |
| Background                  | 6   | 6.5 | 6.5 | "2020 / 2026" pair still there                                                         |
| Contact (home)              | 8   | 8.5 | 8.5 | The hint now teaches once (+, small). The line stays empty after a copy, which is fine |
| Contact strip (other pages) | 6   | 6.5 | 6.5 | Still a different design, so the copy fix does not reach other pages                   |
| Footer                      | 6   | 7.5 | 7.5 | Unchanged                                                                              |
| Command palette             | 8   | 8   | 8   | Unchanged                                                                              |
| Buttons                     | 6   | 8.5 | 8.5 | Unchanged                                                                              |
| Work index                  | 6   | 9   | 9   | Unchanged                                                                              |
| Project detail (Kuno)       | 7   | 9   | 9   | Still "In 2 highlights" / "In 1 highlight"                                             |
| Story                       | 7   | 9   | 9   | Unchanged                                                                              |
| Résumé                      | 7   | 8.5 | 8.5 | Desktop still uses the margin rest. Sidebar still busy                                 |
| Links                       | 7   | 8   | 8   | Unchanged                                                                              |
| Field notes                 | 3   | 5   | 5   | Perch still 137 px past "the way." (from the stills, code unchanged)                   |
| 404                         | 7   | 7.5 | 7.5 | Unchanged                                                                              |
| Phone layouts               | 6   | 9   | 9   | Home full stop still lost at 390/414                                                   |
| Wisp                        | 7   | 9.5 | 9.5 | No change this round                                                                   |

## 3. Regressions

- None found in code. `phone-dark-home-02` shows Wisp floating above the Kuno card where R19 had it after "Work I've shipped.". No Wisp source changed, so this is timing, but it means the phone scroll perch on that heading is not reliable.
- Observation, not new: the first count-up flashes the final value, then 0, then counts. Start the count from 0 before the element is painted in view, or keep the final value and skip the count when it is already on screen.
- Not re-checked: reduced-motion, Field notes and Résumé perches live (stills only), edge peek, short-window CTA fold.

## 4. What still stands between this and a 10 (ranked)

1. **Wisp keeps the home full stop on phones and tablets** (design). 390/414 is still about 150 px up on the status line, and 768/900 is 130–170 px out in the gutter. This is the biggest visible gap on the most-visited page and device.
2. **Perch to the end of the last line, not the block's right edge** (design). Field notes is 137 px off. Then make the desktop Résumé perch after the name.
3. **Kuno API and Release rows** (content). Name the work instead of counting highlights, for example "API · Typed contracts, end-to-end tests".
4. **expo-in-app-updates figures** (content). The counter is now polite, but the number it lands on is from October. Use a rolling "last 7 days" figure or refresh it on a schedule.
5. **Finish the peek rule** (design). This covers home 390/4800 over "running…", 320/1200 inside the trace card, and now the `phone-dark-home-02` float over the Kuno card. When the rest point is over a card or in empty space, perch on the nearest heading or peek from the edge.
6. **Count-up first-run flash** (design, small). Final value, then 0, then the count. Hide the jump.
7. **Résumé sidebar** (design, owner choice). Collapse the slider and skill counts, and give "Shipping since 2021" a detail line.
8. **Now card overlap** (design + content). Cut it to one line plus the demo.
9. **Very short windows** (design). At 1440×700 and 1280×640 the CTAs fall at or below the fold.
10. **Hero chrome** (design). Drop the "Stack trace · one request, six layers" eyebrow.
11. **Small items** (design, except where marked):
    - Empty band under the pillars at 768.
    - Use the home contact block, now with the better copy hint, on every page.
    - Phone nav down to 5 tabs.
    - Drop the progress hairline.
    - Background "2020 / 2026" pair.
    - 404 mini terminal.
    - "Copy email" first in the palette.
    - Remote tile's lower third.
    - Field notes still thin (content).
