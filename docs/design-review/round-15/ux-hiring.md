# Round 15: UX + hiring manager review

## 1. Overall: 9.2 / 10 (R1 6.5, R3 7.5, R4 8.0, R5 8.1, R6 8.2, R7 8.4, R8 8.7, R9 8.8, R10 8.9, R11 8.9, R12 9.0, R13 9.1, R14 9.2)

Would I reach out? Yes, as in R14. Two of the three claimed changes hold up and make the page clearer. On phones the six pillar controls are now one column of full-width rows (350×68 at 390, 280×68 at 320). Each name and its one-line promise read as a list. You can scan them. Before, they read as a tile puzzle. The automatic stack tour now ends back on Interface: the rail, the panel title, the progress bar and the trace line all agree, and the button reads "Replay request". The hero no longer rests on "Release" with a panel that contradicts the headline's reading order. The third claim, Wisp keeping 8 px from the window edge, is true for the spots the change covers (heading ends, card tops). But the place Wisp rests most often while a visitor scrolls a phone page is the right margin, and there its body still runs 8 to 9 px past the window edge. Its face is cut by the screen edge on home and /work at 320 and 390. This is not new: the R14 stills show the same clip, and my R14 "fully inside" figure was taken at moments when Wisp was elsewhere. I have corrected that below. The home hero still does not keep the full stop after arrival at 360–414 and 1280/1366, and that is still the item that matters most. The content items have not changed. The score stays the same. The pillars and tour gains are real, and they are balanced by a clipped mascot I should have caught last round.

Verified live (127.0.0.1:4392, Playwright with swiftshader, `/tmp/critic-ux/r15.mjs`, `r15b.mjs`, `r15c.mjs`, `r15d.mjs`):

- **Pillar controls are one column on phones: true.** The grid is one column below 640 px: 320 → `280px`, 390 → `350px`, 600 → `552px` (one column, since `sm` starts at 640). At 1440 there are six columns of 183×85. On a 390×844 screen the six rows plus gaps take about 460 px, so "Rollback" sits under the nav dock until you scroll. That is fine.
- **The automatic tour ends back on Interface: true** at 1440×900. Interface (0.7 s) → API 7.4 → Data 9.2 → Security 10.9 → Infrastructure 12.6 → Release 14.2 → Interface 15.8 s, and the button changes to "Replay request". The panel shows Interface with the first progress segment lit, so the end state is consistent. At 390 the tour does not start on its own (only "Send a request" is shown). That is reasonable on a phone.
- **Wisp keeps 8 px from the window edge: partly true.** At 1440 the right margin is at least 31 px on home and /work. On phones, sampling every 600 px of scroll: 320 home and /work have a right margin of −8 to −9 px, and so does 390 (body 346–398 in a 390 window, at /work 1200, home 2400 and home 3000). These are margin rests, not card-top or heading-end spots, so the new clamp does not apply to them. R14 stills (phone-dark-work-03, phone-dark-home-05) show the same clip, so this is pre-existing, not a regression. At 320, home 2400, Wisp also sits on top of the "Visit site" button.
- **Home hero Wisp (2 s steps):** this is the same as R14. 320 stays beside "layer" (gap 29). 360 → dy −71, 390 → dy −149, and 414 → dy −146: it moves up to the status line by 4 s. 1280 gap 101, 1366 gap 66, 1440 gap 36 on the line.
- **Correction:** the Lead role in Career path is open by default (`details[open]` on "Lead Full Stack Engineer" at 390). My R13/R14 notes said it was not. It is.
- **Content unchanged:** home still shows "Oct 19–25, 2026" / "Oct 27, 2026" npm and GitHub figures on Dec 27.

## 2. Ratings

| Item                        | R1  | R14 | R15 | Note                                                                                                                                                                  |
| --------------------------- | --- | --- | --- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Nav dock (desktop)          | 8   | 8   | 8   | Unchanged; progress hairline remains                                                                                                                                  |
| Nav dock (phone)            | 7   | 7   | 7   | Still 6 tabs                                                                                                                                                          |
| Home hero copy              | 7   | 9.5 | 9.5 | Unchanged                                                                                                                                                             |
| Hero stack + trace card     | 5   | 9   | 9.5 | Tour comes home to Interface; rail, panel, progress and button agree (+)                                                                                              |
| Hero CTAs                   | 7   | 8.5 | 8.5 | Unchanged                                                                                                                                                             |
| Bento: Now card             | 7   | 8   | 8   | Bullets still repeat Path and Résumé                                                                                                                                  |
| Bento: Remote map           | 6   | 7.5 | 7.5 | Lower third still sparse                                                                                                                                              |
| Bento: expo-in-app-updates  | 8   | 8   | 8   | Oct figures on Dec 27 (CMS)                                                                                                                                           |
| Work cards (home)           | 7   | 9   | 9   | Unchanged                                                                                                                                                             |
| Career path                 | 7   | 8.5 | 9   | Lead role is open by default (my earlier note was wrong)                                                                                                              |
| Feature pillars             | 4   | 6.5 | 7.5 | One column of full-width rows on phones, so names and promises scan as a list (+)                                                                                     |
| Testimonial                 | 8   | 9   | 9   | Unchanged                                                                                                                                                             |
| Background                  | 6   | 6.5 | 6.5 | "2020 / 2026" pair still there                                                                                                                                        |
| Contact (home)              | 8   | 8.5 | 8.5 | Unchanged                                                                                                                                                             |
| Contact strip (other pages) | 6   | 6.5 | 6.5 | Still a different design                                                                                                                                              |
| Footer                      | 6   | 7.5 | 7.5 | Unchanged                                                                                                                                                             |
| Command palette             | 8   | 8   | 8   | Unchanged                                                                                                                                                             |
| Buttons                     | 6   | 8.5 | 8.5 | Unchanged                                                                                                                                                             |
| Work index                  | 6   | 8.5 | 8.5 | Unchanged; Wisp clipped at the right edge on phone scroll                                                                                                             |
| Project detail (Kuno)       | 7   | 9   | 9   | API and Release still "In the highlights"                                                                                                                             |
| Story                       | 7   | 8.5 | 8.5 | Unchanged                                                                                                                                                             |
| Résumé                      | 7   | 8.5 | 8.5 | Unchanged                                                                                                                                                             |
| Links                       | 7   | 8   | 8   | Clean                                                                                                                                                                 |
| Field notes                 | 3   | 5   | 5   | Unchanged                                                                                                                                                             |
| 404                         | 7   | 7   | 7   | Unchanged                                                                                                                                                             |
| Phone layouts               | 6   | 9   | 9   | Pillars better (+). Wisp's face cut by the right edge on scroll (−)                                                                                                   |
| Wisp                        | 7   | 9   | 8.5 | Heading-end and card-top spots clamp (+). Phone margin rest still 8–9 px off-screen (pre-existing, missed in R14). Hero full stop still lost at 360–414 and 1280/1366 |

## 3. Regressions

- None introduced this round. Pre-existing issue found: on phones (320, 390) Wisp's scroll-time rest in the right margin puts its body 8–9 px past the window edge, so the face is clipped. R14 stills show the same thing. At 320 it can also sit on top of the "Visit site" button on the Kuno card.
- Not re-checked: reduced-motion face changes (R13), Story and Résumé edge margins at phone sizes (time).

## 4. What still stands between this and a 10 (ranked)

1. **Wisp keeps the home full stop after arrival** (design). At 360–414 it moves 71–149 px up to the status line by 4 s. At 1280 it sits 101 px from "layer". The 320 hero (gap 29) and phone /work (gap 22) show that it fits. Use one rule at every width: last line end + about 0.6 em, centred on that line.
2. **Wisp's phone margin rest stays fully on screen** (design). Apply the same `bounds.right − radius·1.7 − 8` clamp to the scroll-time margin rest, not only to heading ends and card tops. Keep it clear of buttons (the 320 "Visit site" overlap). A clipped face on the mascot is the most visible polish flaw left on phones.
3. **Kuno API and Release labels** (content). Give them a tool or each layer's short highlight title in place of "In the highlights".
4. **expo-in-app-updates figures** (content). The figures are from October on a late-December page. Show a rolling "last 7 days" figure or refresh on a schedule.
5. **Short laptop windows** (design). Tighten the hero's vertical rhythm by 24–40 px below about 780 px tall so the card clears at 1366×768 and the CTAs clear at 1440×700 and 1024×768.
6. **Résumé sidebar** (design, owner choice). The slider and skill chip counts are still the busiest part of a page a recruiter scans in 30 s. Collapse them under the role list. Give "Shipping since 2021" a detail line.
7. **Now card overlap** (design + content). Path now opens the Lead role, so the Now bullets repeat it. Cut them to one line plus the demo.
8. **Hero chrome** (design). Drop the "Stack trace · one request, six layers" eyebrow and keep one control. This also helps item 5.
9. **Desktop perches on inner pages** (design). Wisp rests 378–1001 px from the page heading in the top-right margin. Perch it at the heading line end as phone /work does, or accept the margin as the desktop rest.
10. **Small items** (design). Story phone chapter headers should show only the layers each chapter adds. Use the home contact block on every page. Work index heading at about 60%. Phone nav down to 5 tabs. Drop the nav progress hairline. Background 2020 / 2026 pair. 404 mini terminal. "Copy email" first in the palette. Fill the Remote tile's lower third.
