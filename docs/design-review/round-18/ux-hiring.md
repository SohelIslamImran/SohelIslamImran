# Round 18: UX + hiring manager review

## 1. Overall: 9.4 / 10 (R1 6.5, R3 7.5, R4 8.0, R5 8.1, R6 8.2, R7 8.4, R8 8.7, R9 8.8, R10 8.9, R11 8.9, R12 9.0, R13 9.1, R14 9.2, R15 9.2, R16 9.3, R17 9.3)

Would I reach out? Yes, and this round I'm a little more confident. For the first time since R14 my number-one item has moved, at least on desktop. At every desktop width from 1024 to 1920 Wisp now settles 19 px after "layer", centred on that line (dy −6 to 0). In R17 it sat 101 px past the word at 1280 and 66 px past at 1366. At 1280×800 the headline finally reads as one sentence ending in a living full stop, which is the brand idea, and it now holds on the laptop widths most recruiters use. The phone arrow-key change is real too. On the two-column tab grid, Up and Down move within a column, Left and Right move between columns, and Down at the foot of the left column carries on to the top of the right one. One small quirk: Right from Security, which is already in the right column, jumps to Release instead of doing nothing. Three things keep this at 9.4. On phones the full stop is still lost: at 390 and 414 Wisp still drifts about 150 px up to the status line by 4 s. Tablet-width windows still miss "layer": at 768 Wisp sits 132 px past it, and at 900 it perches after "end," on the first line. The content items from R15–R17 have not moved: Kuno's "In 2 highlights" and "In 1 highlight", and October figures on a late-December page.

Verified live (127.0.0.1:4392, Playwright with swiftshader, `/tmp/critic-ux/r18.mjs`, `r18b.mjs`):

- **Desktop Wisp settles beside "layer." at every width: true for 1024 px and up, false below.** Values are measured at 4/6/8 s, as the gap to the end of the last line and the vertical offset from that line's centre. 1024: gap 19, dy −6. 1180: 19, −5. 1280: 19, −3. 1366: 19, −2. 1440, 1600 and 1920: 19, 0. It is stable from 4 s onward. Stills: `r18-hero1280.jpg`, `r18-hero1440.jpg`, `r18-hero1920.jpg`, and `after/desktop-dark-home-00` against `r17/…-00` (Wisp moved in about 60 px). At 768 (non-touch): gap 132, dy 31, beside the line but far out in the gutter (`r18-hero768.jpg`). At 900: Wisp is after "end," on line 1, not at "layer" (`r18-hero900.jpg`). Phones are unchanged: 320 gap 29, dy 16 (fine). 390 gap 58, dy −149 and 414 gap 67, dy −146 (on the status line, `r18-hero390.jpg`).
- **Phone tab arrow keys follow the columns: true.** At 320 and 390 (Interface/API/Data on the left, Security/Infrastructure/Release on the right):
  - Down: Interface→API→Data→Security (continues into the next column).
  - Up: Release→Infrastructure.
  - Left: Infrastructure→API, and Release→Data.
  - Right: API→Infrastructure.
  - Down at Release stays on Release (no wrap). Home and End work.
  - Quirk: Right from Security (already in the right column) goes to Release.

  Desktop at 1440 is still a linear list (Right and Down both go to the next tab). Arrow keys select the tab as well as moving focus, so the panel follows.

- **Edge rests unchanged:** home 390 at 4800 is still inset 19 px over the Lead trace panel's "running…" (`r18-edge390_4800.jpg`). Home 320 at 1200 is still inset 19 px. Home 320 at 4800 peeks (−21).
- **Content unchanged:** home still shows "Oct 19–25, 2026" and "Oct 27, 2026". Kuno still shows "In 2 highlights" and "In 1 highlight".
- **Stills, R17 against R18 (161 pairs):** largest diffs are about 3.5k px, all Wisp or animation position (desktop home 00 is the hero move, work 03 is the floating Wisp). There are no layout changes.

## 2. Ratings

| Item                        | R1  | R17 | R18 | Note                                                                                                       |
| --------------------------- | --- | --- | --- | ---------------------------------------------------------------------------------------------------------- |
| Nav dock (desktop)          | 8   | 8   | 8   | Unchanged                                                                                                  |
| Nav dock (phone)            | 7   | 7   | 7   | Still 6 tabs                                                                                               |
| Home hero copy              | 7   | 9.5 | 9.5 | Unchanged                                                                                                  |
| Hero stack + trace card     | 5   | 9.5 | 9.5 | Phone arrow keys now follow the 2-column grid (+, small). Right from Security jumps to Release             |
| Hero CTAs                   | 7   | 9   | 9   | Unchanged. Still 2 px under the fold at 1440×700                                                           |
| Bento: Now card             | 7   | 8   | 8   | Bullets still repeat Path and Résumé                                                                       |
| Bento: Remote map           | 6   | 7.5 | 7.5 | Lower third still sparse                                                                                   |
| Bento: expo-in-app-updates  | 8   | 8   | 8   | October figures on Dec 27 (CMS)                                                                            |
| Work cards (home)           | 7   | 9   | 9   | Unchanged                                                                                                  |
| Career path                 | 7   | 9   | 9   | At 390 Wisp still sits on the Lead trace panel's "running…"                                                |
| Feature pillars             | 4   | 8   | 8   | Unchanged                                                                                                  |
| Testimonial                 | 8   | 9   | 9   | Unchanged                                                                                                  |
| Background                  | 6   | 6.5 | 6.5 | "2020 / 2026" pair still there                                                                             |
| Contact (home)              | 8   | 8.5 | 8.5 | Unchanged                                                                                                  |
| Contact strip (other pages) | 6   | 6.5 | 6.5 | Still a different design                                                                                   |
| Footer                      | 6   | 7.5 | 7.5 | Unchanged                                                                                                  |
| Command palette             | 8   | 8   | 8   | Unchanged                                                                                                  |
| Buttons                     | 6   | 8.5 | 8.5 | Unchanged                                                                                                  |
| Work index                  | 6   | 8.5 | 8.5 | Unchanged                                                                                                  |
| Project detail (Kuno)       | 7   | 9   | 9   | "In 2 highlights" and "In 1 highlight" unchanged                                                           |
| Story                       | 7   | 8.5 | 8.5 | Unchanged                                                                                                  |
| Résumé                      | 7   | 8.5 | 8.5 | Sidebar still busy                                                                                         |
| Links                       | 7   | 8   | 8   | Clean                                                                                                      |
| Field notes                 | 3   | 5   | 5   | Unchanged                                                                                                  |
| 404                         | 7   | 7   | 7   | Unchanged                                                                                                  |
| Phone layouts               | 6   | 9   | 9   | Arrow keys fixed. Hero full stop still lost at 390/414                                                     |
| Wisp                        | 7   | 9   | 9.5 | Desktop full stop is now exact from 1024 to 1920 (+). Phones 390/414 and tablet widths 768–1000 still miss |

## 3. Regressions

- None found. Desktop hero layout is identical apart from Wisp's rest point. The phone tab grid's positions and timing are unchanged.
- New finding (not a regression, first measured this round): at 768–1000 px non-touch windows (single-column hero), Wisp does not use the "layer." rule. At 768 it sits 132 px past "layer", and at 900 it rests after "end," on line 1. The claim's "every width" holds only from 1024 up.
- Minor: on phones, Right from a right-column tab (Security) moves to Release. It should stay put, or wrap to a predictable place.
- Not re-checked: reduced-motion, light theme beyond the stills, tablet tab layout between 500 and 767 px.

## 4. What still stands between this and a 10 (ranked)

1. **Wisp keeps the home full stop on phones and tablets** (design). Desktop is done. At 390/414 it still drifts about 150 px up to the status line, and at 768–1000 it misses "layer" (gutter at 768, after "end," at 900). Apply the desktop rule (last line end + about 0.6 em, centred on that line) to the single-column hero as well. 320 shows it fits.
2. **Kuno API and Release rows** (content). Name the work instead of counting highlights, for example "API · Typed contracts, end-to-end tests" and "Release · CI checks, rollback path".
3. **expo-in-app-updates figures** (content). October figures on a late-December page. Use a rolling "last 7 days" figure or refresh on a schedule.
4. **Finish the peek rule** (design). Home 390 at 4800 still covers "running…". Home 320 at 1200 is still inside the stack-trace card. Peek from the edge when the rest point is over a card.
5. **Résumé sidebar** (design, owner choice). Collapse the slider and skill counts under the role list, and give "Shipping since 2021" a detail line.
6. **Now card overlap** (design + content). Cut the bullets to one line plus the demo.
7. **Very short windows** (design). 1440×700 puts the CTAs 2 px under the fold, and 1280×640 puts them below it.
8. **Hero chrome** (design). Drop the "Stack trace · one request, six layers" eyebrow and keep one control.
9. **Desktop perches on inner pages** (design). Perch at the heading line end, or accept the margin rest.
10. **Small items** (design, except where marked):
    - Phone tab Right-from-right-column quirk.
    - Empty band under the pillars at 768.
    - Use the home contact block on every page.
    - Phone nav down to 5 tabs.
    - Drop the progress hairline.
    - Background "2020 / 2026" pair.
    - 404 mini terminal.
    - "Copy email" first in the palette.
    - Remote tile's lower third.
    - Field notes still thin (content).
