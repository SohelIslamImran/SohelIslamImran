# Round 14: UX + hiring manager review

## 1. Overall: 9.2 / 10 (R1 6.5, R3 7.5, R4 8.0, R5 8.1, R6 8.2, R7 8.4, R8 8.7, R9 8.8, R10 8.9, R11 8.9, R12 9.0, R13 9.1)

Would I reach out? Yes, as in R13. This round closes one of my R13 items fully and two smaller ones in part. Posters now take turns: on /work and on home, at phone and desktop sizes, exactly one poster runs at any scroll position, even when two cards are both 100% in view. This was item 4 in R13, and the work index feels calmer. The résumé year slider is 44 px tall on touch (28 px on desktop) and the thumb is now easy to hit. The heading perches stay inside the window at every width I tried. On the phone /work page Wisp now sits right after "experimenting." (22 px gap, vertically centred on that line), and that is the full-stop idea working on a page other than home. The home hero has not changed, and that is still the gap that matters most. At 320 Wisp now stays beside "layer" (29 px gap, 16 px low). At 360 to 414 and at 1280/1366 it still lands on the full stop and then moves at about 4 s to the status line or the right margin. The content items (Kuno labels, October figures) have not changed. The score goes up a little for real polish. The signature moment on the main page is still only a moment.

Verified live (127.0.0.1:4392, Playwright with swiftshader, `/tmp/critic-ux/r14.mjs`, `r14b.mjs`, `r14c.mjs`):

- **Only the most visible poster animates: true.** /work at 390×844, scroll 0–2600 in 300 px steps: always 1 running. At 600 Kuno and Tilleli are both 100% in view; Kuno runs and Tilleli is paused. At 1200 Tilleli and Rizq are both 100%; only Rizq runs. At 1800 Rizq (84%) runs and expo (79%) is paused. /work at 1440×900: at 900 Kuno, Tilleli and Rizq are all 100% in view and only Tilleli runs. At 2200 two cards are 100% in view and only expo runs. Home at 390 and 1440: always exactly one. One small thing: when the shares are equal, which card wins looks arbitrary. That is fine.
- **Heading line-end perches fit the window: true for staying in view, and only partly about perching.** On 24 page × width combinations (/work, /story, /resume, /links, /work/kuno, 404 at 360, 390, 1280 and 1440), Wisp's body is always fully inside the viewport (right edge ≤ 1409 at 1440, ≤ 371 at 390). It perches at the line end on 390 /work (gap 22, dy 1) and 390 /story (gap 40, dy 35). Elsewhere it rests in the top-right margin, 378–1001 px from the heading end on desktop. On home, after scrolling, it stays in the right margin (x 1201 at 1280, x 319 at 390). It does not perch on section h2s.
- **Résumé year slider is 44 px on touch: true.** 390 touch: 304×44. 1440 pointer: 324×28. It has a real `<label>` ("By year") and a good `aria-valuetext`.
- **Home hero Wisp (2 s steps):** 320: 194,256 → 249,259 (gap 29 beside "layer", it stays; better than R13). 360: → 289,182 (dy −71). 375: → 304,146 (dy −103). 390: → 319,103 (dy −149, beside the status line). 414: → 343,113. 1024: gap 47, on the line. 1280: gap 101. 1366: gap 66. 1440/1920: gap 36. There is a regular ~30 px hop at 10 s at every width (an idle bob, which is fine).
- **Content unchanged:** Kuno still has 5 "Built with" and 2 "In the highlights". Home still shows "Oct 19–25, 2026" / "Oct 27, 2026" on Dec 27.

## 2. Ratings

| Item                        | R1  | R13 | R14 | Note                                                                                                                                                  |
| --------------------------- | --- | --- | --- | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| Nav dock (desktop)          | 8   | 8   | 8   | Unchanged; progress hairline remains                                                                                                                  |
| Nav dock (phone)            | 7   | 7   | 7   | Still 6 tabs                                                                                                                                          |
| Home hero copy              | 7   | 9.5 | 9.5 | Unchanged                                                                                                                                             |
| Hero stack + trace card     | 5   | 9   | 9   | Unchanged; short laptop windows still tight                                                                                                           |
| Hero CTAs                   | 7   | 8.5 | 8.5 | Unchanged                                                                                                                                             |
| Bento: Now card             | 7   | 8   | 8   | Bullets still repeat Path and Résumé                                                                                                                  |
| Bento: Remote map           | 6   | 7.5 | 7.5 | Lower third still sparse                                                                                                                              |
| Bento: expo-in-app-updates  | 8   | 8   | 8   | Oct figures on Dec 27 (CMS)                                                                                                                           |
| Work cards (home)           | 7   | 9   | 9   | One poster at a time, confirmed again                                                                                                                 |
| Career path                 | 7   | 8.5 | 8.5 | Lead role still not open by default                                                                                                                   |
| Feature pillars             | 4   | 6.5 | 6.5 | Unchanged (owner keeps the interaction)                                                                                                               |
| Testimonial                 | 8   | 9   | 9   | Unchanged                                                                                                                                             |
| Background                  | 6   | 6.5 | 6.5 | "2020 / 2026" pair still there                                                                                                                        |
| Contact (home)              | 8   | 8.5 | 8.5 | Unchanged                                                                                                                                             |
| Contact strip (other pages) | 6   | 6.5 | 6.5 | Still a different design                                                                                                                              |
| Footer                      | 6   | 7.5 | 7.5 | Unchanged                                                                                                                                             |
| Command palette             | 8   | 8   | 8   | Unchanged                                                                                                                                             |
| Buttons                     | 6   | 8.5 | 8.5 | Unchanged                                                                                                                                             |
| Work index                  | 6   | 8   | 8.5 | Only one poster runs, phone and desktop (+). Phone perch sits on "experimenting." (+). Heading still display size                                     |
| Project detail (Kuno)       | 7   | 9   | 9   | API and Release still "In the highlights"                                                                                                             |
| Story                       | 7   | 8.5 | 8.5 | Unchanged                                                                                                                                             |
| Résumé                      | 7   | 8.5 | 8.5 | 44 px slider on touch (+, small). Slider and chip counts still compete with the content                                                               |
| Links                       | 7   | 8   | 8   | Clean                                                                                                                                                 |
| Field notes                 | 3   | 5   | 5   | Unchanged                                                                                                                                             |
| 404                         | 7   | 7   | 7   | Unchanged                                                                                                                                             |
| Phone layouts               | 6   | 9   | 9   | Unchanged; Story chapter headers still list every layer                                                                                               |
| Wisp                        | 7   | 9   | 9   | Perches stay in view (+). 320 keeps the full stop (+). 360–414 and 1280/1366 still leave it at about 4 s. R13 reduced-motion face note not re-checked |

## 3. Regressions

- None found. Watch item: with equal visibility, the poster that plays is chosen arbitrarily (Kuno over Tilleli, Tilleli over Kuno/Rizq). Nobody will notice, but "prefer the earlier card" would be steadier.
- Not re-checked this round: reduced-motion face changes (R13), phone 5200.

## 4. What still stands between this and a 10 (ranked)

1. **Wisp keeps the home full stop after arrival** (design). The hero still loses the signature at 360–414 (it moves 71–149 px up to the status line) and at 1280 (101 px gap). The /work phone perch (22 px gap, on the line) and 320 (29 px) show that it fits. Use the same rule for the home hero: last line end + about 0.6 em, centred on that line, at every width.
2. **Kuno API and Release labels** (content). Give them a tool or each layer's short highlight title in place of "In the highlights".
3. **expo-in-app-updates figures** (content). October figures on a late-December page. Show a rolling "last 7 days" figure or refresh on a schedule.
4. **Short laptop windows** (design). Tighten the hero's vertical rhythm by 24–40 px below about 780 px tall so the card clears at 1366×768 and the CTAs clear at 1440×700 and 1024×768.
5. **Résumé sidebar** (design, owner choice). The slider is now easy to use, but it and the skill chip counts are still the busiest part of a page a recruiter scans in 30 s. Collapse them under the role list, or show them after the experience list. Give "Shipping since 2021" a detail line.
6. **Path / Now overlap** (design + content). Open the Lead role by default. Cut the Now bullets to one line plus the demo.
7. **Hero chrome** (design). Drop the "Stack trace · one request, six layers" eyebrow and keep one control (Pause). This also helps item 4.
8. **Desktop perches on inner pages** (design). On desktop, Wisp rests 378–1001 px from the page heading in the top-right margin. Perch it at the heading's line end as the phone /work page does, or accept the margin as the desktop rest spot and say so.
9. **Story phone chapter headers and contact strip** (design). Show only the layers each chapter adds. Use the home contact block on every page.
10. **Small items** (design). Work index heading at about 60%. Phone nav down to 5 tabs. Drop the nav progress hairline. Background 2020 / 2026 pair. Drop the 404 mini terminal. Put "Copy email" first in the palette. Fill the Remote tile's lower third. Reduced motion: hold Wisp's expression until input.
