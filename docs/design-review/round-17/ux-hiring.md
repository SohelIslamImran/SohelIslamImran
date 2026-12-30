# Round 17: UX + hiring manager review

## 1. Overall: 9.3 / 10 (R1 6.5, R3 7.5, R4 8.0, R5 8.1, R6 8.2, R7 8.4, R8 8.7, R9 8.8, R10 8.9, R11 8.9, R12 9.0, R13 9.1, R14 9.2, R15 9.2, R16 9.3)

Would I reach out? Yes, as in R16. All three claimed changes are real, but they are small, and one of them is only partly done. On phones the layer tabs now read down each column in stack order: Interface, API, Data on the left, then Security, Infrastructure, Release on the right. That matches the top-to-bottom order of the isometric stack above them, so the tour's order is now easy to follow at a glance. Both stack panels now use the same 0.3 s opacity transition, and the crossfade looks the same on desktop and phone (about 0.15–0.2 s of overlap on each change, no empty frame). Floating Wisp peeks from the edge more often. On /work at 390 px it now peeks at 600 px of scroll where R16 had it inset, and in the home "How it started" still it moved from inside the reading column to the edge. But it still sits inside cards at several stops. At 390 px, 4800 px down home, it sits on the Lead role card's trace panel over the "running…" label. At 320 px, 1200 px down, it sits inside the stack-trace card next to the RBAC chip, exactly as in R16. Nothing on my R16 top-five list moved. The home full stop is still lost at 390/414 and 1280/1366, Kuno's API and Release rows still say only "In 2 highlights" and "In 1 highlight", and the home page still shows October figures in late December. The score holds at 9.3: the changes are polish, and none of them changes what a recruiter takes away.

Verified live (127.0.0.1:4392, Playwright with swiftshader, `/tmp/critic-ux/r17.mjs`, `r17b.mjs`, `r17c.mjs`, `r17d.mjs`, `r17e.mjs`):

- **Phone tabs read down each column in stack order: true.** At 320: Interface (20,1066), API (20,1112), Data (20,1158), Security (163,1066), Infrastructure (163,1112), Release (163,1158). At 390 the order is the same in 172 px columns. At 768 and 1440 they are still a single vertical list beside the stack. Stills: `r17-tabs320.jpg`, `r17-tabs390.jpg`, `r17-ptour-mid.jpg`.
- **Panels crossfade over the same 300 ms: true.** Both panels report `opacity 0.3s cubic-bezier(0.22,1,0.36,1)`. Desktop changes at 7.9, 9.6, 11.3, 13.0, 14.7 and 16.2 s (back to Interface). Phone changes at 2.2, 3.9, 5.6, 7.4, 9.1 and 10.6 s after the tour is scrolled into view. On every change the outgoing and incoming panels overlap (for example 0.6/0.4, then 0.1/0.9), and no frame is empty.
- **Floating Wisp prefers peeking over sitting on a card: partly true.** Peek positions (right edge −17 to −22 px) at 320 and 390 are about where R16 had them: home 2400/3000/4800 at 320 and 2400/3000 at 390, and most of /work. /work 390 at 600 is new. It still rests inset (right edge 19 px) over cards at home 320 1200 (inside the stack-trace card, `r17-edge320_1200` is the same as `r16-edge320_1200`), home 390 4800 (over the Lead role trace card's "running…", `r17-home390_4800`), and résumé 390 3000 (inside the skills card, in blank space, `r17-res390_3000`). On /story at 390 it perches above each chapter card's top-right corner, which reads as intentional (`r17-story390_2400`, `_4800`).
- **Home hero Wisp (2 s steps):** unchanged. 320 gap 29. 390 dy −149 and 414 dy −146 (it moves to the status line by 4 s). 1280 gap 101, 1366 gap 66, 1440 gap 36 on the line.
- **Content unchanged:** home still shows "Oct 19–25, 2026" and "Oct 27, 2026". Kuno still says "In 2 highlights" and "In 1 highlight".
- **Stills, R16 against R17:** pixel diffs on all 160 pairs are animation and Wisp position only (the largest is phone home 11, where Wisp moved to the edge). There are no layout changes.

## 2. Ratings

| Item                        | R1  | R16 | R17 | Note                                                                                                                 |
| --------------------------- | --- | --- | --- | -------------------------------------------------------------------------------------------------------------------- |
| Nav dock (desktop)          | 8   | 8   | 8   | Unchanged                                                                                                            |
| Nav dock (phone)            | 7   | 7   | 7   | Still 6 tabs                                                                                                         |
| Home hero copy              | 7   | 9.5 | 9.5 | Unchanged                                                                                                            |
| Hero stack + trace card     | 5   | 9.5 | 9.5 | Phone tabs now match the stack's order, and both panels crossfade over the same 300 ms (+, small)                    |
| Hero CTAs                   | 7   | 9   | 9   | Unchanged. Still 2 px under the fold at 1440×700                                                                     |
| Bento: Now card             | 7   | 8   | 8   | Bullets still repeat Path and Résumé                                                                                 |
| Bento: Remote map           | 6   | 7.5 | 7.5 | Lower third still sparse                                                                                             |
| Bento: expo-in-app-updates  | 8   | 8   | 8   | October figures on Dec 27 (CMS)                                                                                      |
| Work cards (home)           | 7   | 9   | 9   | Unchanged                                                                                                            |
| Career path                 | 7   | 9   | 9   | At 390 Wisp sits on the Lead trace panel's "running…" label                                                          |
| Feature pillars             | 4   | 8   | 8   | Unchanged. Empty band under the grid at 768                                                                          |
| Testimonial                 | 8   | 9   | 9   | Unchanged                                                                                                            |
| Background                  | 6   | 6.5 | 6.5 | "2020 / 2026" pair still there                                                                                       |
| Contact (home)              | 8   | 8.5 | 8.5 | Unchanged                                                                                                            |
| Contact strip (other pages) | 6   | 6.5 | 6.5 | Still a different design                                                                                             |
| Footer                      | 6   | 7.5 | 7.5 | Unchanged                                                                                                            |
| Command palette             | 8   | 8   | 8   | Unchanged (still identical to R16)                                                                                   |
| Buttons                     | 6   | 8.5 | 8.5 | Unchanged                                                                                                            |
| Work index                  | 6   | 8.5 | 8.5 | Peek more consistent at 390                                                                                          |
| Project detail (Kuno)       | 7   | 9   | 9   | "In 2 highlights" and "In 1 highlight" unchanged                                                                     |
| Story                       | 7   | 8.5 | 8.5 | Phone Wisp perches on the chapter-card corners, which reads as intentional                                           |
| Résumé                      | 7   | 8.5 | 8.5 | Unchanged. Sidebar still busy                                                                                        |
| Links                       | 7   | 8   | 8   | Clean                                                                                                                |
| Field notes                 | 3   | 5   | 5   | Unchanged                                                                                                            |
| 404                         | 7   | 7   | 7   | Unchanged                                                                                                            |
| Phone layouts               | 6   | 9   | 9   | Stack tabs read in stack order (+, small). Hero full stop still lost at 390/414                                      |
| Wisp                        | 7   | 9   | 9   | More edge peeks, but it still sits inside cards at several stops. Hero full stop still lost at 390/414 and 1280/1366 |

## 3. Regressions

- None found. Tabs, crossfade and edge peeks behave as claimed or better than R16, and the sampled stills (desktop home 00, phone home 01/11, phone Kuno 04) match R16 apart from Wisp's position.
- Watch item: at 390, 4800 px down home, Wisp's body covers the end of the "running…" label on the Lead role's trace panel. It covers text, so it is the worst of its current rests. The 320 Kuno card border case from R16 now peeks clear of the button.
- Not re-checked: reduced-motion face changes, light theme beyond the stills, tablet tab layout between 500 and 767 px.

## 4. What still stands between this and a 10 (ranked)

1. **Wisp keeps the home full stop after arrival** (design). At 390/414 it moves about 150 px up to the status line by 4 s. At 1280 it sits 101 px past "layer" and at 1366 66 px past it. 320 (gap 29) and 1440 (gap 36) show it fits. Use one rule at every width: last line end + about 0.6 em, centred on that line.
2. **Kuno API and Release rows** (content). A count of highlights is not a reason to keep reading. Name the work: for example "API · Typed contracts, end-to-end tests" and "Release · CI checks, rollback path". The résumé already has that wording.
3. **expo-in-app-updates figures** (content). October figures on a late-December page. Show a rolling "last 7 days" figure or refresh on a schedule.
4. **Finish the peek rule** (design). When the right gutter at the rest point is inside a card, peek from the edge instead of resting 19 px in. Fix home 390 at 4800 first (it covers "running…"), then home 320 at 1200 (inside the stack-trace card).
5. **Résumé sidebar** (design, owner choice). The slider and skill chip counts are still the busiest part of a page a recruiter scans in 30 s. Collapse them under the role list. Give "Shipping since 2021" a detail line.
6. **Now card overlap** (design + content). Path opens the Lead role, so the Now bullets repeat it. Cut them to one line plus the demo.
7. **Very short windows** (design). 1440×700 puts the CTAs 2 px under the fold, and 1280×640 puts them below it. Add a step below about 720 px tall: drop the eyebrow, or tighten the avatar block.
8. **Hero chrome** (design). Drop the "Stack trace · one request, six layers" eyebrow and keep one control. This also helps item 7.
9. **Desktop perches on inner pages** (design). Wisp rests far from the page heading in the top-right margin. Perch it at the heading line end as phone /work does, or accept the margin as the desktop rest.
10. **Small items** (design). Close the empty band under the 3×2 pillars at 768. Use the home contact block on every page. Work index heading at about 60%. Phone nav down to 5 tabs. Drop the nav progress hairline. Background 2020 / 2026 pair. 404 mini terminal. "Copy email" first in the palette. Fill the Remote tile's lower third. Field notes still thin (content).
