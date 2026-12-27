# Round 13: UX + hiring manager review

## 1. Overall: 9.1 / 10 (R1 6.5, R3 7.5, R4 8.0, R5 8.1, R6 8.2, R7 8.4, R8 8.7, R9 8.8, R10 8.9, R11 8.9, R12 9.0)

Would I reach out? Yes, as in R12. This round fixes the phone headline, and that was my top item. From 320 to 430 px the H1 is now always three lines ("I build products / end to end, secure / at every layer"). The size scales from 32 px to 41.6 px and the line widths stay close (for example 266/317/241 at 390). The "secure" orphan at 360 and 375 is gone. The first thing a recruiter sees on a phone is clean at every common width, so the score goes up a little. The other two claims are only partly true. Posters pause when less than 60% is in view. On the home page that means one loops at a time, but on the phone /work index each poster is about 208 px tall, so two fit in the window together and both loop. Under reduced motion Wisp does stay in place until input, but its face still changes on its own (an eyes-open to smile/blink change within 3 s). The phone full stop is still only a moment. Wisp arrives after "layer" at about 2 s, then moves at about 4 s to a rest spot beside the status line or the first line, and it does this at every width from 340 to 414. Desktop does the same: it lands on the full stop, then moves to the rest gap, which is still 100 px at 1280. The content items (Kuno fallbacks, October figures, résumé slider) are unchanged.

Verified live (127.0.0.1:4392, Playwright with swiftshader, `/tmp/critic-ux/r13.mjs`, `r13b.mjs`, `r13c.mjs`, `r13d.mjs`):

- **Phone headline is three even lines from 320 to 430: true.** 320: 32 px, 221/263/200. 340: 33.7 px. 360: 35.6 px, 246/292/223. 375: 37.1 px, 256/304/232. 390: 38.6 px, 266/317/241. 414: 41.0 px, 283/336/256. 430: 41.6 px, 287/341/260. Never four lines and never an orphan. The middle line is always the longest by about 40–60 px. That reads as a deliberate shape, not a ragged edge.
- **Posters loop one at a time on a phone: true on home, false on /work.** The posters now render with `data-paused` and play at 60% in view. On the home page at 2400 Tilleli runs and expo (42% in view) is paused. On /work at 390×844: at 600 Kuno and Tilleli are both 100% in view and both running. At 1200 Tilleli (y 31–239) runs `wp-march/sway/pin-shadow/ping` and Rizq (y 568–776) runs `wp-stream`, all infinite. At 1800 Rizq (84%) and expo (79%) both run. So on the index the threshold is passed by two cards at once. Making only the most-visible poster play would make the claim true.
- **Wisp holds still under reduced motion until input: position true, face false.** With `reducedMotion: 'reduce'` at 1440×900, the `.wisp__body` stays at 703,444 for 10 s and `document.getAnimations()` finds no running animations. A pixel diff of the 400×300 area around Wisp from 4 s to 7 s shows 393 pixels changed, up to 86/255: the face goes from open eyes to closed, smiling eyes with no input. A mouse move then changes it again, as intended. It is calm, and much better than drifting, but it does not "hold still until input".
- **Wisp after arrival (time series, 2 s steps):** 375: 225,263 (at "layer") → 304,146 from 4 s, beside "end to end". 390: 235,267 → 319,103, beside the status line. 1280: 499,411 → 627,387 (100 px gap). In R12, 375 kept the full stop. With the new three-line headline it now leaves it like 390 does, so on a phone no width keeps the full stop after the first 2 s. 320 and 430 happened to show it in the 6 s frame.
- **Desktop unchanged:** same hero at 1440 (still `desktop-dark-home-00`). The rest gap is still 100 px at 1280, 66 at 1366 and 35 at 1440+.
- **Content unchanged:** Kuno still has 5 "Built with" and 2 "In the highlights". The home page still shows "Oct 19–25, 2026" / "Oct 27, 2026" on Dec 27. The résumé still has the year slider (one `input[type=range]`).

## 2. Ratings

| Item                        | R1  | R12 | R13 | Note                                                                                                                                                          |
| --------------------------- | --- | --- | --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Nav dock (desktop)          | 8   | 8   | 8   | Unchanged; progress hairline remains                                                                                                                          |
| Nav dock (phone)            | 7   | 7   | 7   | Still 6 tabs                                                                                                                                                  |
| Home hero copy              | 7   | 9   | 9.5 | Three even lines at every phone width 320–430 (+)                                                                                                             |
| Hero stack + trace card     | 5   | 9   | 9   | Unchanged; 1366×768 5 px over, 700/720 tall cut                                                                                                               |
| Hero CTAs                   | 7   | 8.5 | 8.5 | Unchanged                                                                                                                                                     |
| Bento: Now card             | 7   | 8   | 8   | 4 bullets still repeat Path and Résumé                                                                                                                        |
| Bento: Remote map           | 6   | 7.5 | 7.5 | Lower third still sparse                                                                                                                                      |
| Bento: expo-in-app-updates  | 8   | 8   | 8   | Oct figures on Dec 27 (CMS)                                                                                                                                   |
| Work cards (home)           | 7   | 9   | 9   | One poster loops at a time on home (+, small)                                                                                                                 |
| Career path                 | 7   | 8.5 | 8.5 | Lead role still not open by default                                                                                                                           |
| Feature pillars             | 4   | 6.5 | 6.5 | Unchanged (owner keeps the interaction)                                                                                                                       |
| Testimonial                 | 8   | 9   | 9   | Unchanged                                                                                                                                                     |
| Background                  | 6   | 6.5 | 6.5 | "2020 / 2026" pair still there                                                                                                                                |
| Contact (home)              | 8   | 8.5 | 8.5 | Unchanged                                                                                                                                                     |
| Contact strip (other pages) | 6   | 6.5 | 6.5 | Still a different design                                                                                                                                      |
| Footer                      | 6   | 7.5 | 7.5 | Unchanged                                                                                                                                                     |
| Command palette             | 8   | 8   | 8   | Unchanged                                                                                                                                                     |
| Buttons                     | 6   | 8.5 | 8.5 | Unchanged                                                                                                                                                     |
| Work index                  | 6   | 8   | 8   | Phone: two posters still loop together. Heading still display size                                                                                            |
| Project detail (Kuno)       | 7   | 9   | 9   | API and Release still "In the highlights"                                                                                                                     |
| Story                       | 7   | 8.5 | 8.5 | Unchanged                                                                                                                                                     |
| Résumé                      | 7   | 8.5 | 8.5 | Slider, chip counts and the thin "Shipping since" tile remain                                                                                                 |
| Links                       | 7   | 8   | 8   | Clean                                                                                                                                                         |
| Field notes                 | 3   | 5   | 5   | Unchanged                                                                                                                                                     |
| 404                         | 7   | 7   | 7   | Unchanged                                                                                                                                                     |
| Phone layouts               | 6   | 8.5 | 9   | Orphan gone at 360/375 (+). Story chapter headers still list every layer                                                                                      |
| Wisp                        | 7   | 9   | 9   | Reduced motion: holds position (+) but its face changes unprompted. Phone full stop lasts about 2 s at every width, including 375 now (−). 100 px gap at 1280 |

## 3. Regressions

- **Phone 375: Wisp no longer stays at the full stop** (minor). In R12, with the four-line headline, it rested after "layer". Now it arrives there, then moves at about 4 s to beside "end to end" (304,146). It is a side effect of the three-line fix, but it means no phone width keeps the full stop.
- Phone 5200 watch item from R12: not re-checked this round.

## 4. What still stands between this and a 10 (ranked)

1. **Wisp keeps the full stop after arrival** (design). On every phone width and at 1280/1366, Wisp lands after "layer" and then moves to a rest spot. Make the hero rest spot the full stop itself: the last line's end plus 0.6 em, centred on that line. At 390 "layer" ends at x 261, leaving about 110 px for the 58 px body. At 320 it ends at 220, leaving 80 px, enough at a slightly smaller scale. Use the same 0.6 em gap on desktop (1280 is 100 px today). The headline's full stop is the site's signature idea, and right now a visitor who looks after 4 s doesn't see it.
2. **Kuno API and Release labels** (content). Give them a tool ("Built with REST APIs" / "Built with GitHub Actions") or each layer's short highlight title.
3. **expo-in-app-updates figures** (content). October figures on a late-December page. Refresh them on a schedule, or show a rolling "last 7 days" figure.
4. **One poster at a time on the /work index too** (design). Let only the poster with the largest visible share play (one shared IntersectionObserver that picks the top ratio), or raise the threshold so two 208 px cards can't both pass it in an 844 px window. Do the same for Wisp's face under reduced motion: hold its expression until input, or let it blink at most, not change mood.
5. **Short laptop windows** (design). Tighten the hero's vertical rhythm by 24–40 px below about 780 px tall so the card clears at 1366×768 (5 px over) and the CTAs clear at 1440×700 and 1024×768.
6. **Résumé sidebar** (design, owner choice). Drop the skill chip counts and the year slider. Give "Shipping since 2021" a detail line.
7. **Path / Now overlap** (design + content). Open the Lead role by default or drop the side stack. Cut the Now bullets to one line plus the demo.
8. **Hero chrome** (design). Drop the "Stack trace · one request, six layers" eyebrow and keep one control (Pause). This also buys height for item 5.
9. **Story phone chapter headers and contact strip** (design). Show only the layers each chapter adds. Use the home contact block on every page.
10. **Small items** (design). Work index heading at about 60%. Phone nav down to 5 tabs. Drop the nav progress hairline. Background 2020 / 2026 pair. Drop the 404 mini terminal. Put "Copy email" first in the palette. Fill or shorten the Remote tile's lower third. Lift the desktop 900 peek 8–12 px off the Kuno card edge.
